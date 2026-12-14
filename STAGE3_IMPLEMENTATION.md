# PATHLY — Stage 3: AI Roadmap and Course Quality

This update improves the existing Gemini-powered roadmap and lesson generation. It does not replace the frontend, authentication, database models, or existing learning workflows.

## Changes included

### 1. Stronger career-specific roadmap generation
- Requires the model to identify role competencies and learner skill gaps before building the curriculum.
- Enforces a progressive learning sequence: foundations, core skills, applied workflows, and career-relevant projects where appropriate.
- Makes the model adapt to the learner's level, existing skills, experience, learning preferences, timeline, and weekly study capacity.
- Requires measurable objectives, realistic practice, examples, and completion criteria for every topic.
- Explicitly discourages filler topics, repeated content, unrelated technologies, invented resource URLs, and unrealistic workload estimates.

### 2. Deterministic curriculum quality checks
- Validates the minimum of 4 modules and 12 topics.
- Rejects duplicate phase names, duplicate module names, and duplicate topic titles within a module.
- Confirms every topic has practice, an example, and completion criteria.
- Uses the existing retry-and-repair flow to ask Gemini to regenerate an outline that fails these checks before it can be saved.

### 3. Better topic lesson generation
- Uses the saved roadmap interview answers to personalize lesson content with the learner's experience, skills, learning style, and additional requirements.
- Uses the user's preferred language setting.
- Requires accurate, step-by-step explanations and practical examples relevant to the career goal.
- Requires code and calculations only when they are relevant, and discourages invented APIs, URLs, statistics, certificates, or citations.
- Continues to validate generated lesson JSON with the existing Zod schema and saves it to the roadmap.

### 4. Regression test
- Adds a domain test for a valid curriculum and for duplicate topic detection.

## Files changed
- `api/src/domain.ts`
- `api/src/routes.ts`
- `api/src/domain.test.ts`

No database migration is required. Existing saved roadmaps and courses remain compatible.

## Apply this update

1. Back up your current PATHLY project folder.
2. Extract this ZIP into a separate folder.
3. Copy the three changed files above into the matching locations in your current project, replacing those files.
4. Keep your existing `.env` file and secrets. Do not replace it with `.env.example`.
5. From the project root, run:

```bash
npm install
npm run typecheck
npm test
npm run build
```

6. Start the application:

```bash
npm run dev
```

7. Sign in, create a new roadmap, review its preview, confirm it, open a topic, and verify that lesson content is generated and saved.

## Important testing note

The source files were syntax-checked during preparation. A full TypeScript check, automated test run, production build, and live Gemini request could not be completed in this environment because dependency installation timed out and no live application credentials are available here. Run the commands above locally before deploying.
