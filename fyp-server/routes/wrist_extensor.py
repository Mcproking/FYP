from fastapi import APIRouter
from models.landmarks import HandData

from services.geometry import angle
from services.smoothing import smoother
from services.hold_tracker import hold_tracker

router = APIRouter()


@router.post("/wrist-extensor")
async def wrist_extensor(data: HandData):

    landmarks = data.landmarks

    elbow_proxy = landmarks[5]
    wrist = landmarks[0]
    middle_mcp = landmarks[9]

    wrist_angle = angle(
        elbow_proxy,
        wrist,
        middle_mcp
    )

    wrist_angle = smoother.smooth(
        data.user_id,
        "wrist_extensor_angle",
        wrist_angle
    )

    correct = wrist_angle > 140

    hold_time = hold_tracker.update(
        data.user_id + "_extensor",
        correct
    )

    score = min(
        wrist_angle / 180,
        1
    )

    feedback = (
        "Good wrist extension"
        if correct
        else "Extend wrist upward more"
    )

    return {
        "exercise": "wrist_extensor",
        "correct": correct,
        "score": round(score, 2),
        "angle": round(wrist_angle, 2),
        "holdTime": hold_time,
        "feedback": feedback
    }