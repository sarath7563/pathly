import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import cors from 'cors';
import mongoose from 'mongoose';
import helmet from 'helmet';
import type { HelmetOptions } from 'helmet';
import { rateLimit } from 'express-rate-limit';

// Explicitly type Helmet middleware for TypeScript compatibility.
const helmetMiddleware = helmet as unknown as (
  options?: HelmetOptions
) => express.RequestHandler;

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env')
});

const port = Number(process.env.PORT || 4000);
const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
const sessionSecret = process.env.SESSION_SECRET || '';

if (process.env.NODE_ENV === 'production' && sessionSecret.length < 32) {
  throw new Error(
    'SESSION_SECRET must be at least 32 characters in production.'
  );
}

if (!process.env.MONGODB_URI) {
  throw new Error(
    'MONGODB_URI is required. Configure a local MongoDB or MongoDB Atlas connection.'
  );
}

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmetMiddleware({
    crossOriginOpenerPolicy: {
      policy: 'same-origin-allow-popups'
    },
    contentSecurityPolicy:
      process.env.NODE_ENV === 'production' ? undefined : false
  })
);

app.use(
  cors({
    origin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  })
);

app.use(express.json({ limit: '8mb' }));

app.use('/api', (req, res, next) => {
  if (
    ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method) &&
    req.get('origin') &&
    req.get('origin') !== origin
  ) {
    res.status(403).json({
      error: 'Request origin is not allowed.'
    });
    return;
  }

  next();
});

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 180,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please try again shortly.'
    }
  })
);

async function start() {
  // Connect MongoDB
  await mongoose.connect(process.env.MONGODB_URI!);

  // Schedule migration
  const { ScheduleItem } = await import('./models.js');

  const allSchedules = await ScheduleItem.collection
    .find({ duplicateOf: { $exists: false } })
    .toArray();

  const occurrenceGroups = new Map<string, typeof allSchedules>();

  for (const item of allSchedules) {
    const key = `${String(item.owner)}:${String(item.course)}:${item.topicId}:${new Date(
      item.startsAt
    )
      .toISOString()
      .slice(0, 10)}`;

    occurrenceGroups.set(key, [
      ...(occurrenceGroups.get(key) ?? []),
      item
    ]);
  }

  const duplicateRanks: Record<string, number> = {
    completed: 4,
    scheduled: 3,
    missed: 2,
    skipped: 1
  };

  const migration = [];
  let duplicateCount = 0;

  for (const [key, items] of occurrenceGroups) {
    const [, courseId, topicId, date] = key.split(':');
    const occurrenceKey = `${courseId}:${topicId}:${date}`;

    const canonical = [...items].sort(
      (a, b) =>
        (duplicateRanks[b.status] ?? 0) -
          (duplicateRanks[a.status] ?? 0) ||
        new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
    )[0]!;

    migration.push({
      updateOne: {
        filter: { _id: canonical._id },
        update: {
          $set: { occurrenceKey },
          $unset: { duplicateOf: '' }
        }
      }
    });

    for (const duplicate of items) {
      if (String(duplicate._id) === String(canonical._id)) {
        continue;
      }

      migration.push({
        updateOne: {
          filter: { _id: duplicate._id },
          update: {
            $set: { duplicateOf: canonical._id },
            $unset: { occurrenceKey: '' }
          }
        }
      });

      duplicateCount += 1;
    }
  }

  if (migration.length) {
    await ScheduleItem.collection.bulkWrite(migration, {
      ordered: true
    });
  }

  await ScheduleItem.init();

  if (duplicateCount) {
    console.info(
      `Linked ${duplicateCount} duplicate schedule records to their retained occurrences.`
    );
  }

  // Load API routes
  const { default: router, errorHandler } = await import('./routes.js');

  // Session configuration
  app.use(
    session({
      name: 'pathly.sid',
      secret:
        sessionSecret ||
        'local-development-secret-change-before-deploying',

      store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: 'sessions',
        touchAfter: 24 * 60 * 60
      }),

      resave: false,
      rolling: true,
      saveUninitialized: false,

      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 30 * 24 * 60 * 60 * 1000
      }
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'degraded',
      database: connected ? 'connected' : 'disconnected',

      integrations: {
        googleOAuth: Boolean(
          process.env.GOOGLE_CLIENT_ID &&
            process.env.GOOGLE_CLIENT_SECRET &&
            process.env.GOOGLE_CALLBACK_URL
        ),

        gemini: Boolean(process.env.GEMINI_API_KEY)
      }
    });
  });

  // Register API routes
  app.use('/api', router);

  // Serve frontend
  const webDist = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../web/dist'
  );

  if (existsSync(webDist)) {
    app.use(express.static(webDist));

    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(resolve(webDist, 'index.html'));
    });
  }

  // Error handler
  app.use(errorHandler);

  // Start server
  const server = app.listen(port, () => {
    console.log(`PATHLY API listening on port ${port}`);
  });

  // Graceful shutdown
  const shutdown = () =>
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

// Start application
start().catch((error: unknown) => {
  console.error('PATHLY API failed to start:');
  console.error(error);
  process.exitCode = 1;
});