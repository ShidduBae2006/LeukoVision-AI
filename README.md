# LeukoVision AI — Complete Frontend Prototype v7

This is the complete frontend layer for the LeukoVision AI project. It covers the public landing experience, authentication experience, AI analysis workspace, analysis history/reports, detailed results and a patient/doctor handoff-ready structured report view.

## Screens

1. Landing Page — `index.html`
2. Login / Sign Up — `login.html`
3. Analysis Workspace — `dashboard.html`
4. Analysis History + Reports — `history.html`

`report.html` is the printable/exportable report view opened from the workspace or history screen. It is a report document view rather than a separate application module.

## Technology

HTML5, CSS3, JavaScript ES6+, CSS custom properties, SVG and Canvas. No React, Angular, Vue, TypeScript, Tailwind, Bootstrap or UI framework is required.

## Run locally

### Windows
Double-click `run.bat`.

### macOS / Linux
Run:

```bash
./run.sh
```

Or:

```bash
python -m http.server 5505
```

Then open:

`http://127.0.0.1:5505/index.html`

## Frontend functionality

### Landing
- Responsive navigation and mobile menu
- Smooth section navigation
- Get Started / Analyze Sample routing to authentication
- Features, workflow, about, contact and disclaimer sections
- Image-based medical visual presentation

### Authentication
- Login / Sign Up switching
- Required-field and email validation
- Password visibility toggle
- Remember email
- Forgot-password demo state
- Google / Microsoft demo placeholders
- Demo authentication routing to workspace
- User name stored in session for the dashboard
- Responsive authentication artwork and layout

### Analysis Workspace
- Responsive dashboard shell and sidebar
- New sample modal
- Local image upload and preview
- Demo analysis pipeline state transitions
- Workflow indicators
- Zoom in/out, fit and reset
- Pan mode
- Brush / erase manual mask tools with Canvas
- Independent Original Image / AI Detections / Cell Masks / Labels layers
- Overlay opacity
- Normal / soft / monochrome visual modes
- Mini-map
- Selectable detected cells and focus behavior
- Cell-level confidence and status
- Shared demo statistics
- Detailed Results tabs: Overview, Cells, Segmentation, Report
- History / Reports / Statistics / Settings / Help navigation
- Logout and profile menu

### History + Reports
- Search analysis records
- Status filter
- Sort by date or abnormal percentage
- Open individual reports
- Report cards with preview and metrics
- Local demo record persistence through localStorage

### Report
- Sample information
- Analysis statistics
- Original microscopy image
- Annotated microscopy image with detection/classification labels
- Segmentation/mask visualization
- Cell-type distribution table
- Cell-level classification/confidence table
- Representative segmentation review cards
- Technical/workflow information
- Clinical/research disclaimer
- Print / Save as PDF through the browser print dialog
- Self-contained HTML download with embedded visual image when possible

## Backend / AI handoff

The frontend uses `js/mock-data.js` only for demonstration analysis data. Replace that source with real application state/API/Supabase records and ONNX Runtime Web model output during integration.

The expected integration points include:
- authentication/session data
- uploaded sample metadata
- stored image location
- preprocessing status
- inference status
- detection coordinates
- cell classification
- confidence scores
- segmentation/mask geometry
- statistics
- analysis history
- report records

The frontend does not claim that real authentication, database storage, model inference or clinical diagnosis is connected.

## Report handoff use case

The structured report is designed so the user can print it or use the browser's **Print → Save as PDF** flow. The report includes the microscopic image, demo detection/classification overlay, segmentation visualization, statistics and cell-level results in one document. Once the backend/AI layer is connected, the same report template can consume the actual stored sample and model output.


## Local test patch — demo dashboard data disabled

This patched copy starts with zero statistics, no sample cell cards, no mock distribution, and a blank microscopy canvas. Uploading a real image replaces the blank canvas. Model checkpoints are unchanged. The current tested API response returns `detections: []`, so the UI correctly starts at zero until detector output is validated.


## Test build correction

All hardcoded dashboard placeholder values are zeroed, the initial demo microscopy/minimap image is removed, and Use Demo Sample is disabled. This does not fix the model's current empty detections response; it prevents mock values from being mistaken for real analysis.


## Empty-state correction

Removed the remaining hard-coded 1,248-cell donut label and replaced the broken minimap placeholder with a valid transparent image. This is a UI-only change; it does not improve or alter model inference.
