# LeukoVision AI — Frontend Handoff Guide (v8)

This version keeps the existing v7 screens and behavior intact and adds the remaining frontend-only workspace functionality.

## Screens

1. Landing Page — `index.html`
2. Login / Sign Up — `login.html`
3. Analysis Workspace — `dashboard.html`
4. Analysis History + Reports — `history.html`
5. Printable / exportable report document — `report.html`

Settings, Statistics, Help & Support, Profile and Notifications are implemented as reusable dashboard panels instead of creating unnecessary extra application pages.

## New v8 frontend additions

- Rich Statistics panel
- Rich Settings panel
- Rich Help & Support panel
- Profile editor / frontend profile state
- Notification center with unread state
- Patient ID and patient name fields in New Analysis
- Optional age and gender fields
- Collection date, sample type, stain type and microscope magnification
- Patient name and sample metadata carried into dashboard, history and reports
- Local demo sample metadata persistence
- Local uploaded-image preview persistence for report generation
- Report-button interception so the report snapshot uses the same frontend sample/result dataset
- Clear frontend comments marking backend and AI/ML integration points

## Important integration locations

### 1. `js/mock-data.js`
Current demo analysis values live here.

### 2. `js/frontend-panels.js`
Look for the comments:

- `BACKEND/AI PLACEHOLDER`
- `AI/ML HANDOFF`
- `REPORT HANDOFF`
- `FRONTEND/AI HANDOFF`

Those are deliberately written as small configuration/data adapters so the backend and AI/ML teammates can replace the demo source without redesigning the UI.

### 3. Current report object
The frontend expects a simple result shape:

```js
{
  sample: {
    patientId,
    patientName,
    patientAge,
    patientGender,
    collectionDate,
    sampleType,
    stainType,
    magnification,
    source,
    reviewStatus,
    // Legacy aliases are also kept for existing report consumers.
    stain,
    collected
  },
  stats: {
    total,
    wbc,
    normal,
    abnormal,
    abnormalPct,
    confidence,
    time
  },
  distribution: [
    { name, value, cls }
  ],
  cells: [
    {
      n,
      type,
      status,
      confidence,
      tone,
      x,
      y,
      r,
      notes
    }
  ],
  imageSrc,
  sourceLabel
}
```

When the AI/ML teammate has real model output, map it into this shape first. The existing viewer/report UI can then continue to work with minimal changes.

## Backend handoff

The current New Analysis form exposes these IDs for the backend teammate:

- `patientId` (required)
- `patientName` (required)
- `patientAge` (optional)
- `patientGender` (optional)
- `collectionDate`
- `sampleType`
- `stainType`
- `magnification`

The existing New Analysis actions are unchanged: selecting an image continues through the upload handler, while `Use Demo Sample` loads the built-in sample. Both actions now use the patient/sample details entered in the form. The details are saved in the `lvSampleDraft` browser draft and copied into the dashboard/report sample object.

The existing `patients` upsert sends only `patient_id`, `name` and `created_by`; it does not assume that optional or sample columns already exist in the Supabase schema. Age, gender, collection date, sample type, stain type and magnification are available in the frontend draft for the backend teammate to map into the analysis/sample table. Age is currently kept as a string in the form draft, and blank optional values are empty strings; convert them to the appropriate numeric value or `null` when saving to the database. This frontend change does not create or modify database tables.

Replace browser-local demo storage with Supabase for:

- authentication/session
- user profile
- sample metadata
- uploaded image location
- analysis records
- history
- report records
- saved settings/preferences

Do not store passwords or secrets in localStorage/sessionStorage.

## AI/ML handoff

The frontend is prepared to consume:

- preprocessing status
- inference status
- detected-cell coordinates
- class labels
- confidence scores
- segmentation geometry/masks
- aggregate statistics

The current UI intentionally does not claim that these demo values are clinical results.

## Report handoff

`report.html` already supports:

- sample information
- core statistics
- original microscopy image
- classification/detection overlay
- segmentation visualization
- cell-type distribution
- cell-level details
- technical workflow information
- print / Save as PDF
- self-contained HTML export when image embedding succeeds

The backend/AI layer should populate the same report object using real data when integrated.

## Run

Use the same local server workflow as v7:

```bash
python -m http.server 5505
```

Then open:

`http://127.0.0.1:5505/index.html`
