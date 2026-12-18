# LeukoVision AI — Frontend v8 QA Report

## Scope

v8 adds only frontend extensions on top of v7. Existing v7 source files were not rewritten.

## Existing code preservation

Compared with v7:
- `dashboard.html`: only one CSS link and one script tag were added.
- `history.html`: only one CSS link and one script tag were added.
- All existing CSS, JavaScript, image, SVG and other project files are byte-for-byte unchanged.
- New files: `css/frontend-panels.css`, `js/frontend-panels.js`, `FRONTEND_HANDOFF.md`, and this report.

## Static checks

- All JavaScript files pass `node --check`.
- All local HTML `src` and `href` references resolve to existing files.
- Landing, login, dashboard, history and report pages return successfully from a local HTTP server.
- ZIP/package structure is intact.

## New frontend functionality

- Statistics overview panel
- Statistics: distribution, normal/abnormal comparison and recent history trend
- Settings panel with persisted viewer/display preferences
- Settings: opacity, layer defaults, viewing mode, notifications and display preset
- Reset settings
- Clear local demo data
- Help & Support panel with workflow guide and FAQ
- Profile panel with local demo profile editing
- Notification center with unread state and mark-as-read controls
- Sample information fields inside New Analysis
- Uploaded image preview persistence for report handoff
- Report-button integration uses the current frontend sample/result snapshot

## Backend / AI handoff

All real authentication, Supabase storage/database, ONNX Runtime Web inference, preprocessing, detection, classification and model-specific segmentation remain integration points. The frontend deliberately keeps demo data separate.

## Browser runtime note

A bounded Chromium headless run in this environment did not complete reliably, so no claim of full interactive Chrome screenshot QA is made. Static JavaScript, file-reference and HTTP serving checks were completed successfully.
