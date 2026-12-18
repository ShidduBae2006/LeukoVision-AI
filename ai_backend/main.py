from __future__ import annotations

import os
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import torch
import torch.nn as nn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from torchvision import models, transforms
from ultralytics import YOLO, SAM

# Override these with environment variables if your model files are elsewhere.
YOLO_PATH = Path(os.getenv(
    "LEUKOVISION_YOLO",
    r"D:\LeukoVision_AI\cell_classification\results\yolo_finetune\pilot_20images\weights\best.pt",
))
SAM_PATH = Path(os.getenv(
    "LEUKOVISION_SAM",
    r"D:\LeukoVision_AI\classification\five_class\handoff\models\sam2\sam2_b.pt",
))
CLASSIFIER_PATH = Path(os.getenv(
    "LEUKOVISION_CLASSIFIER",
    r"D:\LeukoVision_AI\cell_classification\results\resnet18_classifier\best_resnet18_wbc.pth",
))
# line 31-32
CONFIDENCE = float(os.getenv("LEUKOVISION_DET_CONF", "0.5"))
IMAGE_SIZE = int(os.getenv("LEUKOVISION_IMAGE_SIZE", "1024"))
CLASSES = ["ALL", "AML", "CLL", "CML", "Normal"]
DEVICE = "cpu"  # Matches the available training/inference machine.

app = FastAPI(title="LeukoVision AI Inference API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5505", "http://localhost:5505",
        "http://127.0.0.1:8000", "http://localhost:8000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

_models: dict[str, Any] = {}


def load_models() -> None:
    missing = [str(p) for p in (YOLO_PATH, SAM_PATH, CLASSIFIER_PATH) if not p.is_file()]
    if missing:
        raise RuntimeError("Model checkpoint(s) not found: " + "; ".join(missing))

    _models["detector"] = YOLO(str(YOLO_PATH))
    _models["segmenter"] = SAM(str(SAM_PATH))

    classifier = models.resnet18(weights=None)
    classifier.fc = nn.Linear(classifier.fc.in_features, len(CLASSES))
    checkpoint = torch.load(CLASSIFIER_PATH, map_location="cpu", weights_only=False)
    if checkpoint.get("classes") != CLASSES:
        raise RuntimeError(f"Classifier class order mismatch: {checkpoint.get('classes')}")
    classifier.load_state_dict(checkpoint["model_state_dict"])
    classifier.eval()
    _models["classifier"] = classifier

    _models["preprocess"] = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])


@app.on_event("startup")
def startup() -> None:
    load_models()


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ready" if len(_models) == 4 else "not_ready",
        "detector": str(YOLO_PATH),
        "segmenter": str(SAM_PATH),
        "classifier": str(CLASSIFIER_PATH),
        "device": DEVICE,
    }


def classify_crop(crop: np.ndarray) -> tuple[str, float, list[float]]:
    rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
    tensor = _models["preprocess"](Image.fromarray(rgb)).unsqueeze(0)
    with torch.inference_mode():
        logits = _models["classifier"](tensor)
        probs = torch.softmax(logits, dim=1)[0].cpu().numpy()
    index = int(np.argmax(probs))
    return CLASSES[index], float(probs[index]), [float(x) for x in probs]


def polygon_for_mask(mask: np.ndarray | None, image_w: int, image_h: int) -> dict[str, Any] | None:
    if mask is None:
        return None
    resized = cv2.resize(mask.astype(np.uint8), (image_w, image_h), interpolation=cv2.INTER_NEAREST)
    contours, _ = cv2.findContours(resized, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    contour = max(contours, key=cv2.contourArea)
    perimeter = cv2.arcLength(contour, True)
    approx = cv2.approxPolyDP(contour, max(1.0, 0.002 * perimeter), True)
    points = [[round(float(p[0][0]) / image_w * 100, 3), round(float(p[0][1]) / image_h * 100, 3)] for p in approx]
    return {"type": "polygon", "points": points, "area_px": int(cv2.contourArea(contour))}


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=415, detail="Please upload a valid image file.")
    raw = await file.read()
    if not raw or len(raw) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image is empty or larger than 20 MB.")
    decoded = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if decoded is None:
        raise HTTPException(status_code=400, detail="The uploaded image could not be decoded.")

    started = time.perf_counter()
    h, w = decoded.shape[:2]
    try:
        # in analyze(), the predict call (line ~129)
        det = _models["detector"].predict(
            source=decoded, imgsz=IMAGE_SIZE, conf=CONFIDENCE, iou=0.45, max_det=100,
            device=DEVICE, verbose=False, save=False,
        )[0]
        boxes = det.boxes.xyxy.cpu().numpy() if det.boxes is not None else np.empty((0, 4))
        print("YOLO DETECTIONS:", len(boxes))
        det_scores = det.boxes.conf.cpu().numpy() if det.boxes is not None else np.empty((0,))

        masks = None
        segmentation_warning = None
        if len(boxes):
            try:
                seg = _models["segmenter"].predict(
                    source=decoded, bboxes=boxes.tolist(), verbose=False
                )[0]
                if seg.masks is not None:
                    masks = seg.masks.data.cpu().numpy()
            except Exception as exc:
                segmentation_warning = f"SAM2 segmentation unavailable for this image: {str(exc)[:240]}"

        detections = []
        for i, (box, det_conf) in enumerate(zip(boxes, det_scores), start=1):
            x1, y1, x2, y2 = [float(v) for v in box]
            left, top = max(0, int(x1)), max(0, int(y1))
            right, bottom = min(w, int(np.ceil(x2))), min(h, int(np.ceil(y2)))
            if right <= left or bottom <= top:
                continue
            crop = decoded[top:bottom, left:right]
            label, cls_conf, probs = classify_crop(crop)
            mask = masks[i - 1] if masks is not None and i - 1 < len(masks) else None
            mask_data = polygon_for_mask(mask, w, h)
            is_normal = label == "Normal"
            detections.append({
                "cell_id": len(detections) + 1,
                "classification": label,
                "confidence": round(cls_conf * 100, 2),
                "x": round(((x1 + x2) / 2) / w * 100, 4),
                "y": round(((y1 + y2) / 2) / h * 100, 4),
                "width": round((x2 - x1) / w * 100, 4),
                "height": round((y2 - y1) / h * 100, 4),
                "area": int((right - left) * (bottom - top)),
                "mask_data": mask_data,
                "metadata": {
                    "abnormal": not is_normal,
                    "detector_confidence": round(float(det_conf) * 100, 2),
                    "class_probabilities": {c: round(p, 5) for c, p in zip(CLASSES, probs)},
                    "segmented": mask_data is not None,
                    "label_scope": "provisional image-level inherited label; not verified cell-level ground truth",
                },
            })

        total = len(detections)
        normal = sum(d["classification"] == "Normal" for d in detections)
        abnormal = total - normal
        avg_conf = float(np.mean([d["confidence"] for d in detections])) if total else 0.0
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        return {
            "stats": {
                "total_cells": total,
                "normal_cells": normal,
                "abnormal_cells": abnormal,
                "abnormal_percentage": round(abnormal / total * 100, 2) if total else 0.0,
                "average_confidence": round(avg_conf, 2),
                "inference_time_ms": elapsed_ms,
            },
            "detections": detections,
            "image": {"width": w, "height": h},
            "warnings": [segmentation_warning] if segmentation_warning else [],
            "disclaimer": "Experimental research output. Not for clinical diagnosis. Cell labels are provisional and inherited from whole-image categories.",
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(exc)[:500]}") from exc
