# PATHLY Stage 4 — UI Upgrade

This update refreshes the authenticated learning workspace with a clean white and indigo visual system while preserving the dark marketing landing page and the existing dark theme option.

## Files changed
- `web/src/styles.css` — refined workspace colors, navigation, cards, forms, chat, roadmap panels, spacing, shadows and responsive behavior.
- `web/index.html` — light initial theme and matching browser theme color.
- `api/src/models.ts` — light theme becomes the default for newly created settings records.
- `web/src/pages.tsx` — light theme fallback and clearer appearance label.

## Apply
1. Back up your current project folder.
2. Extract this ZIP.
3. Copy the contents of `Pathly-main` over your existing project, replacing matching files. Do not replace your `.env` file.
4. In your project terminal run:
   ```bash
   npm install
   npm run typecheck
   npm test
   npm run build
   ```
5. Restart the app with `npm run dev`.
6. If your account already has a saved dark theme, open Settings → Appearance and select **PATHLY clean light**. Existing saved preferences are intentionally respected.

## Scope
No API routes, authentication logic, MongoDB data, Gemini integration, roadmap generation logic, or course-generation logic are changed by this UI update. Stage 3 backend changes are retained in this package.
