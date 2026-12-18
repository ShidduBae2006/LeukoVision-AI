
from ultralytics import YOLO
import cv2

MODEL_PATH = r"D:\LeukoVision_AI\cell_classification\results\yolo_finetune\pilot_20images\weights\best.pt"
IMAGE_PATH = r"D:\LeukoVision_AI\cell_classification\datasets\wbc_yolo_pilot\images\train\ALL_442022319551_30.jpg"
model = YOLO(MODEL_PATH)

image = cv2.imread(IMAGE_PATH)

if image is None:
    print("ERROR: Image could not be loaded. Check IMAGE_PATH.")
    raise SystemExit

print("Image shape:", image.shape)

results = model.predict(
    source=IMAGE_PATH,
    conf=0.001,
    imgsz=512,
    verbose=True
)
result = results[0]

print("\nNumber of detections:", len(result.boxes))

if result.boxes is not None:
    for i, box in enumerate(result.boxes, start=1):
        print(
            f"Cell {i}: "
            f"class={int(box.cls[0])}, "
            f"confidence={float(box.conf[0]):.4f}, "
            f"coordinates={box.xyxy[0].tolist()}"
        )

annotated = result.plot()
cv2.imwrite("test_result.jpg", annotated)

print("\nSaved output as test_result.jpg")
