# LeukoVision AI — local model integration (v8 frontend)

This patch keeps the existing HTML/CSS/JS + Supabase frontend and connects its `LVAnalysis.run()` hook to a local FastAPI inference service.

## Model paths expected on the AI computer

- YOLO: `D:\LeukoVision_AI\cell_classification\results\yolo_finetune\pilot_20images\weights\best.pt`
- SAM2: `D:\LeukoVision_AI\classification\five_class\handoff\models\sam2\sam2_b.pt`
- ResNet18: `D:\LeukoVision_AI\cell_classification\results\resnet18_classifier\best_resnet18_wbc.pth`

The `.pth` checkpoint is the saved best checkpoint from an interrupted CPU training run. It is loadable, but not a validated classifier. The five labels are inherited from whole-image labels, not verified cell-level labels.

## Windows setup

Open PowerShell in the project root (`leukovision-ai-v8`). Use the same Python environment in which Ultralytics, PyTorch and torchvision are installed. Install only the API dependencies if missing:

```powershell
python -m pip install -r ai_backend/requirements.txt
```

Start the model API in PowerShell window 1:

```powershell
python -m uvicorn ai_backend.main:app --host 127.0.0.1 --port 8000
```

Check `http://127.0.0.1:8000/health`. The response should show `status: ready` and all three checkpoint paths.

Start the frontend in PowerShell window 2:

```powershell
python -m http.server 5505
```

Open `http://127.0.0.1:5505/index.html`, sign in using the already-configured Supabase project, then upload a PNG/JPG/WebP blood smear. The existing scan flow uploads to Supabase, then sends the selected file to the local inference API. Results are saved through the existing `scans_statistics` and `detection_results` tables.

## If your models are in different locations

Set environment variables before starting uvicorn. Example:

```powershell
$env:LEUKOVISION_YOLO='D:\path\to\best.pt'
$env:LEUKOVISION_SAM='D:\path\to\sam2_b.pt'
$env:LEUKOVISION_CLASSIFIER='D:\path\to\best_resnet18_wbc.pth'
python -m uvicorn ai_backend.main:app --host 127.0.0.1 --port 8000
```

## Important limitations

- The AI service runs on the computer hosting it. `127.0.0.1` works only when the browser and API are on the same computer. For teammates on other computers, deploy the API to a reachable secured host and update `window.LEUKOVISION_AI_API` in `js/analysis.js`; do not expose an unauthenticated medical-image endpoint publicly.
- SAM2 segmentation is attempted for each YOLO box. If SAM2 errors on a particular image, detection/classification results are still returned with a warning and missing masks.
- `confidence` is the ResNet softmax score, not a calibrated probability. Detector confidence is separately retained in `metadata.detector_confidence`.
- The WBC detector pilot had low recall and was trained on only 20 annotated images. It may miss cells.
- The classifier's labels are inherited from whole-smear categories, so individual-cell predictions may be wrong. CLL training support was particularly small. This is a research prototype only, not a clinical diagnostic system.
- The current frontend's graphical segmentation overlay still uses its existing display abstraction. Exact SAM polygon geometry is stored in `mask_data` for later UI rendering; do not interpret the existing ellipse visual as the SAM mask.
