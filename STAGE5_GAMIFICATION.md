# PATHLY Stage 5 — Learning Rewards

This update adds a lightweight gamification layer to the existing Progress page.

## What's included
- XP calculated from persisted learning activity: 50 XP per completed topic, 15 XP per saved assessment attempt, and 5 XP per five minutes of completed focus time.
- Levels with a 250 XP progression bar.
- A daily challenge based on whether a topic was completed today.
- Six milestone badges calculated from real saved completions, streaks, and assessment results.
- Responsive reward cards that fit the existing PATHLY visual system.

## Data and integrity
No new database collection or client-controlled reward endpoint was added. XP, level, challenge status, and badge unlocks are derived server-side from the user's existing records and returned by the authenticated `/api/progress` endpoint. This prevents users from awarding themselves XP through a client request. Existing authentication and OAuth logic are unchanged.

## Install
Merge the contents of `Pathly-main` into the existing project, replacing matching files. Keep the existing `.env` file. Then run:

```powershell
npm run typecheck
npm test
npm run build
npm run dev
```
