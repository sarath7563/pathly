import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import type { Types } from 'mongoose';
import { User } from './models.js';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    oauthState?: string;
  }
}

export type AuthenticatedRequest = Request & {
  userId: string;
  userRecord: {
    _id: Types.ObjectId;
    email: string;
    name: string;
    picture: string;
    preferences: Record<string, unknown>;
    createdAt: Date;
  };
};

const google = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_CALLBACK_URL
);

export const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL
);

export function startGoogleAuth(req: Request, res: Response) {
  if (!googleConfigured) {
    res.redirect(`${process.env.WEB_ORIGIN ?? 'http://localhost:5173'}/?auth=unavailable`);
    return;
  }
  const state = randomBytes(32).toString('hex');
  req.session.oauthState = state;
  const url = google.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    state,
    prompt: 'select_account'
  });
  res.redirect(url);
}

export async function finishGoogleAuth(req: Request, res: Response) {
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const expected = req.session.oauthState ?? '';
  delete req.session.oauthState;
  const validState = state.length === expected.length &&
    state.length > 0 &&
    timingSafeEqual(Buffer.from(state), Buffer.from(expected));
  if (!googleConfigured || !validState || !code) {
    console.warn('Google sign-in callback rejected', {
      googleConfigured,
      statePresent: Boolean(state),
      stateMatched: validState,
      codePresent: Boolean(code)
    });
    res.redirect(`${process.env.WEB_ORIGIN ?? 'http://localhost:5173'}/?auth=failed`);
    return;
  }
  try {
    const { tokens } = await google.getToken(code);
    if (!tokens.id_token) throw new Error('Google did not return an identity token.');
    const ticket = await google.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const identity = ticket.getPayload();
    if (!identity?.sub || !identity.email || identity.email_verified !== true) {
      throw new Error('Google identity is missing a verified email.');
    }
    const user = await User.findOneAndUpdate(
      { googleId: identity.sub },
      {
        $set: {
          email: identity.email.toLowerCase(),
          name: identity.name || identity.email,
          picture: identity.picture || '',
          lastLoginAt: new Date()
        },
        $setOnInsert: { googleId: identity.sub }
      },
      { new: true, upsert: true, runValidators: true }
    );
    req.session.userId = user.id;
    req.session.save((error) => {
      if (error) {
        console.error('Could not save Google sign-in session:', error.message);
        res.redirect(`${process.env.WEB_ORIGIN ?? 'http://localhost:5173'}/?auth=failed`);
        return;
      }
      res.redirect(`${process.env.WEB_ORIGIN ?? 'http://localhost:5173'}/app`);
    });
  } catch (error) {
    console.error('Google sign-in callback failed:', error instanceof Error ? error.message : 'unknown error');
    res.redirect(`${process.env.WEB_ORIGIN ?? 'http://localhost:5173'}/?auth=failed`);
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const id = req.session.userId;
  if (!id) {
    res.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  try {
    const user = await User.findById(id).lean();
    if (!user) {
      req.session.destroy(() => undefined);
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    const authenticated = req as AuthenticatedRequest;
    authenticated.userId = user._id.toString();
    authenticated.userRecord = user as unknown as AuthenticatedRequest['userRecord'];
    next();
  } catch (error) {
    next(error);
  }
}
