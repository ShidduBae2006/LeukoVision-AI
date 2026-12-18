# LeukoVision AI

AI-assisted analysis of peripheral blood smear images. LeukoVision AI detects white blood cells (WBCs), outlines each one, and assigns a provisional leukemia-related category, then presents the results in a web workspace with a printable report.

> **Research prototype. Not a medical device and not for clinical diagnosis.**
<img width="947" height="438" alt="image" src="https://github.com/user-attachments/assets/53cb27c5-f1d0-4062-8f8a-1b4906892d11" />
<img width="959" height="439" alt="image" src="https://github.com/user-attachments/assets/794a9c50-321b-4244-aeda-8aafcdbafea2" />
<img width="947" height="441" alt="image" src="https://github.com/user-attachments/assets/ee751274-ef57-4131-b422-83019fce2513" />
<img width="947" height="440" alt="image" src="https://github.com/user-attachments/assets/ca0fa744-aa42-4558-bd6e-19cd41b4da4d" />

## How it works

```
Blood smear image
      │
      ▼
 YOLO11n detector ──► bounding box for each WBC
      │
      ▼
 SAM2 segmenter  ──► pixel-level outline (mask) for each box
      │
      ▼
 ResNet18 classifier ──► ALL / AML / CLL / CML / Normal (per cell crop)
      │
      ▼
 FastAPI /analyze ──► web workspace + printable report
```

| Stage | Model | Notes |
|---|---|---|
| Detection | YOLO11n, fine-tuned | Single class (`WBC`). Pilot set of 20 images (about 99 boxes) annotated in CVAT. |
| Segmentation | SAM2 (`sam2_b`) | Pretrained, prompted with the YOLO boxes. Not retrained. |
| Classification | ResNet18, fine-tuned | 224×224 input, ImageNet normalization. |

## Features

- Upload a blood smear image and get detected WBCs with outlines and labels.
- Per-cell classification with confidence, plus summary statistics.
- Interactive workspace (zoom, pan, layers, manual markup).
- Printable / exportable report that includes the analyzed image.
- Sign-in, scan history and storage through Supabase.

## Tech stack

- **Frontend:** HTML, CSS and vanilla JavaScript (no framework)
- **Backend:** Python, FastAPI, Ultralytics (YOLO and SAM2), PyTorch / torchvision, OpenCV
- **Data and auth:** Supabase

## Project structure

```
ai_backend/     FastAPI inference service (main.py, requirements.txt)
js/, css/       Frontend scripts and styles
*.html          Landing, login, dashboard (workspace), history and report pages
supabase/       Database setup SQL
assets/         Images and logo
```

## Setup

### 1. Model files (not included in this repository)

Place the following on your machine and point the backend to them:

- `best.pt` — the fine-tuned YOLO11n WBC detector
- `sam2_b.pt` — SAM2 base weights
- `best_resnet18_wbc.pth` — ResNet18 checkpoint containing `model_state_dict` and a `classes` list in this exact order: `["ALL", "AML", "CLL", "CML", "Normal"]`

Set the paths with environment variables (PowerShell example):

```powershell
$env:LEUKOVISION_YOLO="D:\path\to\best.pt"
$env:LEUKOVISION_SAM="D:\path\to\sam2_b.pt"
$env:LEUKOVISION_CLASSIFIER="D:\path\to\best_resnet18_wbc.pth"
```

Optional detector settings:

| Variable | Default in code | Meaning |
|---|---|---|
| `LEUKOVISION_IMAGE_SIZE` | `512` | Inference image size. In our tests, 1024 worked on 1600×1200 smears where 512 returned no detections. |
| `LEUKOVISION_DET_CONF` | `0.092` | Detector confidence threshold. In our tests, 0.5 removed a duplicate box that lower values kept. |

Set these two to suit your images. Use the same image size the detector was trained with where possible.

### 2. Backend

```bash
cd ai_backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Check `http://127.0.0.1:8000/health`. It should report `"status": "ready"`.

### 3. Supabase

1. Create a Supabase project and run `supabase/setup.sql`.
2. Copy `js/supabase.example.js` to `js/supabase.js` and fill in your project URL and publishable key. This file is git-ignored.

### 4. Frontend

From the project root:

```bash
python -m http.server 5505
```

Open `http://127.0.0.1:5505/index.html`. Use port 5505, since the backend's CORS settings allow only that origin by default.

## Limitations

- **Small detector dataset.** The detector was fine-tuned on a 20-image pilot set. Validation results were weak and unstable, and it will not generalize reliably to different stains or imaging conditions yet.
- **Provisional labels.** The classifier learned from whole-image categories, so each cell inherits its image's label. These are not verified cell-level annotations, and the app labels its output as provisional.
- **Auto-generated boxes are unverified.** Candidate boxes produced by the detector for annotation have not been manually reviewed.
- **Speed.** Inference runs on CPU and takes several seconds per image.
- **No clinical validation.** Results must not be used to diagnose or treat.

## Roadmap

- Annotate more images, including abnormal and irregular cells, and review auto-generated boxes.
- Report precision, recall and mAP on a held-out validation set split by slide.
- Add cell-level labels for the classifier.
- Filter out large boxes that swallow a more confident detection.
- Add Grad-CAM explanations.

## Dataset

Developed with a public HPF blood-smear dataset (ALL, AML, CLL, CML and Normal & Reactive categories). Images are not included in this repository. Check the dataset's license before reusing or redistributing any images.
