# PATHLY Stage 4 — Learning Analytics

## What's new
- Adds a Learning Insights section to the existing Progress page.
- Shows topics completed over the last seven days using the existing 30-day activity feed.
- Highlights the learner's most advanced course and links directly to its course report.
- Flags recent assessment attempts below 70% as review opportunities.
- Includes clear empty states for new learners with no activity or assessments.
- Uses the existing authenticated `/progress` response; no new API routes, database fields, or migrations are required.
- Adds responsive styling for desktop and mobile.

## Apply
1. Back up your current PATHLY folder.
2. Extract this archive.
3. Copy the contents of `Pathly-main` into your existing project folder and replace matching files.
4. Keep your existing `.env` file.
5. Run `npm install`, then `npm run typecheck`, `npm test`, `npm run build`, and `npm run dev`.

## Notes
Analytics are derived from saved course completions and assessment attempts. The app does not fabricate study time or activity. The review threshold is currently 70% and is a guidance signal, not a pass/fail rule.
