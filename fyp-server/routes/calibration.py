from fastapi import APIRouter, Depends, HTTPException

from models.calibration import CalibrationCapture
from services.auth import get_current_uid
from services.calibaration import calibration_manager
from services.geometry import angle, distance, normalize, palm_width
from services.stretch_metrics import (
    finger_curl_angle,
    finger_spread_ratio,
    grip_ratio,
)

router = APIRouter()

MIN_WINDOW_FRAMES = 10

# Margins applied to the personal-best value observed across a calibration
# capture window, to turn a one-off peak into a repeatable live threshold.
SPREAD_MARGIN = 0.85
GRIP_MARGIN = 1.15
CURL_MARGIN = 1.15
OPEN_MARGIN = 0.85

# Safety floor so a degenerate calibration capture can never produce an open
# threshold at or below the closed threshold, which would make the grip
# state machine unable to ever transition back to OPEN.
OPEN_THRESHOLD_FLOOR_RATIO = 1.1


def _require_landmarks(payload, exercise_name):
    if payload.landmarks is None:
        raise HTTPException(status_code=400, detail=f"{exercise_name} calibration requires landmarks")

    return payload.landmarks


def _aggregate_metric(metric_fn, payload, exercise_name, pick, margin):
    if payload.landmarksWindow is not None:
        if len(payload.landmarksWindow) < MIN_WINDOW_FRAMES:
            raise HTTPException(
                status_code=400,
                detail="Not enough hand data captured — try again",
            )

        values = [metric_fn(frame) for frame in payload.landmarksWindow]
        measurement = pick(values)
        threshold = measurement * margin
        return measurement, threshold

    landmarks = _require_landmarks(payload, exercise_name)
    measurement = metric_fn(landmarks)
    return measurement, measurement


@router.post("/calibration/{exercise_name}")
async def save_calibration(exercise_name: str, payload: CalibrationCapture, uid: str = Depends(get_current_uid)):
    extra = None

    if exercise_name == "finger_spread":
        measurement, threshold = _aggregate_metric(finger_spread_ratio, payload, exercise_name, max, SPREAD_MARGIN)
    elif exercise_name == "grip_squeeze":
        if payload.landmarksWindow is not None:
            if len(payload.landmarksWindow) < MIN_WINDOW_FRAMES:
                raise HTTPException(
                    status_code=400,
                    detail="Not enough hand data captured — try again",
                )

            values = [grip_ratio(frame) for frame in payload.landmarksWindow]
            measurement = min(values)
            threshold = measurement * GRIP_MARGIN

            open_measurement = max(values)
            open_threshold = max(open_measurement * OPEN_MARGIN, threshold * OPEN_THRESHOLD_FLOOR_RATIO)
            extra = {"openThreshold": round(open_threshold, 4)}
        else:
            landmarks = _require_landmarks(payload, exercise_name)
            measurement = grip_ratio(landmarks)
            threshold = measurement
    elif exercise_name == "flexing_finger":
        measurement, threshold = _aggregate_metric(finger_curl_angle, payload, exercise_name, min, CURL_MARGIN)
    elif exercise_name == "wrist_flexor":
        landmarks = _require_landmarks(payload, exercise_name)
        measurement = angle(landmarks[5], landmarks[0], landmarks[9])
        threshold = measurement
    elif exercise_name == "wrist_extensor":
        landmarks = _require_landmarks(payload, exercise_name)
        measurement = angle(landmarks[5], landmarks[0], landmarks[9])
        threshold = measurement
    elif exercise_name == "reverse_prayer":
        if payload.hand1 is None or payload.hand2 is None:
            raise HTTPException(status_code=400, detail="reverse_prayer calibration requires hand1 and hand2")

        measurement = distance(payload.hand1[0], payload.hand2[0])
        threshold = measurement
    else:
        raise HTTPException(status_code=404, detail="Unknown exercise")

    record = calibration_manager.set_exercise_calibration(
        uid,
        exercise_name,
        round(measurement, 4),
        threshold=round(threshold, 4),
        metric=exercise_name,
        metadata={"timestamp": payload.timestamp},
        extra=extra,
    )

    return {
        "exercise": exercise_name,
        "userId": uid,
        "measurement": record["measurement"],
        "threshold": record["threshold"],
    }


@router.get("/calibration/{user_id}")
async def get_calibration(user_id: str, uid: str = Depends(get_current_uid)):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot read another user's calibration data")

    return {
        "userId": uid,
        "calibrations": calibration_manager.get_user_calibrations(uid)
    }


@router.delete("/calibration/{user_id}/{exercise_name}")
async def reset_calibration(user_id: str, exercise_name: str, uid: str = Depends(get_current_uid)):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot modify another user's calibration data")

    calibration_manager.reset_exercise_calibration(uid, exercise_name)

    return {
        "userId": uid,
        "exercise": exercise_name,
        "reset": True
    }
