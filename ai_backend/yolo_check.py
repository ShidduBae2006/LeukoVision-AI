import sys
from ultralytics import YOLO
from PIL import Image

MODEL = r"D:\LeukoVision_AI\cell_classification\results\yolo_finetune\pilot_20images\weights\best.pt"
model = YOLO(MODEL)
print("classes:", model.names)

img = Image.open(sys.argv[1]).convert("RGB")
print("image size:", img.size)

for imgsz in (512, 640, 1024):
    for conf in (0.092, 0.01):
        r = model.predict(img, imgsz=imgsz, conf=conf, iou=0.45, device="cpu", verbose=False)[0]
        confs = [round(float(c), 2) for c in r.boxes.conf]
        print(f"imgsz={imgsz} conf={conf}: {len(r.boxes)} boxes, confs={confs[:8]}")