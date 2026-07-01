from fastapi import APIRouter

from models.landmarks import HandData
from services.calibaration import calibration_manager
from services.per_finger_rep_tracker import PerFingerRepTracker
from services.smoothing import smoother
from services.stretch_metrics import finger_curl_angles

router = APIRouter()
DEFAULT_TARGET_ANGLE = 118.0
flexing_finger_tracker = PerFingerRepTracker()


@router.post("/flexing-finger")
async def flexing_finger(data: HandData):
    key = f"{data.user_id}:{data.hand or 'single'}"

    curl_angles = finger_curl_angles(data.landmarks)

    curl_angles = [
        smoother.smooth(key, f"flexing_finger_angle_{i}", curl_angle)
        for i, curl_angle in enumerate(curl_angles)
    ]

    target_angle = calibration_manager.get_exercise_threshold(
        data.user_id,
        "flexing_finger",
        DEFAULT_TARGET_ANGLE,
    )

    finger_corrects = [curl_angle <= target_angle for curl_angle in curl_angles]

    tracker_result = flexing_finger_tracker.update(key, finger_corrects)
    correct = all(tracker_result["fingerStatus"])

    avg_curl_angle = sum(curl_angles) / len(curl_angles)
    score = max(0.0, min((180 - avg_curl_angle) / max(180 - target_angle, 1), 1.0))

    confirmed_count = sum(tracker_result["fingerStatus"])
    feedback = (
        "Good finger flexion"
        if correct
        else f"{confirmed_count}/4 fingers confirmed — curl the rest further"
    )

    return {
        "exercise": "flexing_finger",
        "correct": correct,
        "score": round(score, 2),
        "curlAngle": round(avg_curl_angle, 2),
        "target": round(target_angle, 2),
        "fingerStatus": tracker_result["fingerStatus"],
        "repCount": tracker_result["reps"],
        "feedback": feedback,
    }
