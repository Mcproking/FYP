from fastapi import APIRouter
from models.landmarks import HandData

from services.geometry import angle
from services.smoothing import smoother
from services.hold_tracker import hold_tracker

router = APIRouter()


@router.post("/wrist-flexor")
async def wrist_flexor(data: HandData):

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
        "wrist_flexor_angle",
        wrist_angle
    )

    correct = wrist_angle < 11.5

    hold_time = hold_tracker.update(
        data.user_id + "_flexor",
        correct
    )

    score = max(
        0,
        min((90 - wrist_angle) / 40, 1)
    )

    feedback = (
        "Good wrist flexor stretch"
        if correct
        else "Flex wrist further downward"
    )

    return {
        "exercise": "wrist_flexor",
        "correct": correct,
        "score": round(score, 2),
        "angle": round(wrist_angle, 2),
        "holdTime": hold_time,
        "feedback": feedback
    }