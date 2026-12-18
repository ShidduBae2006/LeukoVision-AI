# Frontend v5 QA Report

## Scope
Three screens only: Landing, Login/Sign Up, Dashboard / Analysis Workspace.

## Confirmed in static checks
- All three HTML documents exist.
- All referenced local CSS and JavaScript files exist.
- All referenced local logo/image/SVG assets exist.
- JavaScript syntax checks pass for every JS file.
- No framework dependency is used.
- Dashboard base microscopy scene is an independent SVG asset, so detection, mask and label layers are not baked into it.
- Dashboard statistics, detailed results and report are generated from the same `D` demo result object.
- Login and dashboard pages set `overflow:hidden` at the document/body level.
- Landing page retains normal page scrolling.

## Functional frontend coverage
### Landing
- Navigation, smooth links, CTA routing, mobile navigation.

### Authentication
- Login / Sign Up tabs.
- Email/password validation.
- Show/hide password.
- Frontend demo login/signup.
- Session name hydration on dashboard.
- Logout.

### Dashboard
- Upload image preview.
- Demo analysis workflow state simulation.
- Original Image / AI Detection / Cell Mask / Labels toggles.
- Opacity control.
- Zoom / Fit / Reset / Pan.
- Normal / Soft / Monochrome view modes.
- Brush / Erase manual mask drawing on Canvas.
- Clear last manual mask state / Delete all manual mask.
- Cell card selection and viewer focus.
- Detailed Results tabs.
- History / Reports / Statistics / Settings / Help / Profile drawers.
- Structured report generation from the same demo results displayed in the dashboard.

## Not implemented by design
- Real Supabase authentication/database/storage.
- Real ONNX Runtime Web model inference.
- Real backend API calls.
- Clinical diagnostic claims.

Those are integration responsibilities for the backend/AI stage, consistent with the project synopsis.

## Browser note
The local Chromium binary available in this environment did not complete a headless render in a bounded run, so visual browser screenshot QA was not used as evidence. Static asset/reference checks and JavaScript syntax checks were completed.
