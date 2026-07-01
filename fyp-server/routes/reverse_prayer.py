from fastapi import APIRouter
from models.two_hands import TwoHandData

from services.geometry import distance
from services.smoothing import smoother
from services.hold_tracker import hold_tracker

router = APIRouter()


@router.post("/reverse-prayer")
async def reverse_prayer(data: TwoHandData):

    wrist1 = data.hand1[0]
    wrist2 = data.hand2[0]

    palm_distance = distance(
        wrist1,
        wrist2
    )

    palm_distance = smoother.smooth(
        data.user_id,
        "reverse_prayer_distance",
        palm_distance
    )

    correct = palm_distance < 0.12

    hold_time = hold_tracker.update(
        data.user_id + "_reverse_prayer",
        correct
    )

    score = 1 - min(
        palm_distance / 0.25,
        1
    )

    feedback = (
        "Good reverse prayer stretch"
        if correct
        else "Bring palms closer together"
    )

    return {
        "exercise": "reverse_prayer",
        "correct": correct,
        "score": round(score, 2),
        "distance": round(palm_distance, 3),
        "holdTime": hold_time,
        "feedback": feedback
    }