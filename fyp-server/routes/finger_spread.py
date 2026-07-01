from collections import defaultdict

from fastapi import APIRouter
from models.landmarks import HandData

from services.calibaration import calibration_manager
from services.geometry import (
    distance,
    palm_width,
    normalize
)

from services.smoothing import smoother

router = APIRouter()
DEFAULT_TARGET = 2.2
RELAX_RATIO = 0.8


class SpreadStateMachine:

    def __init__(self):
        self.state = defaultdict(lambda: "NEUTRAL")
        self.rep_count = defaultdict(int)

    def update(self, user_id, spread_ratio, spread_threshold, relax_threshold):

        current_state = self.state[user_id]

        if current_state == "NEUTRAL":
            if spread_ratio >= spread_threshold:
                self.state[user_id] = "SPREAD"

        elif current_state == "SPREAD":
            if spread_ratio <= relax_threshold:
                self.rep_count[user_id] += 1
                self.state[user_id] = "NEUTRAL"

        return {
            "state": self.state[user_id],
            "reps": self.rep_count[user_id]
        }


spread_machine = SpreadStateMachine()


@router.post("/finger-spread")
async def finger_spread(data: HandData):

    key = f"{data.user_id}:{data.hand or 'single'}"

    thumb_tip = data.landmarks[4]
    pinky_tip = data.landmarks[20]

    raw_spread = distance(
        thumb_tip,
        pinky_tip
    )

    palm = palm_width(data.landmarks)

    spread_ratio = normalize(
        raw_spread,
        palm
    )

    spread_ratio = smoother.smooth(
        key,
        "finger_spread",
        spread_ratio
    )

    target = calibration_manager.get_exercise_threshold(
        data.user_id,
        "finger_spread",
        DEFAULT_TARGET
    )

    relax_threshold = target * RELAX_RATIO

    state_data = spread_machine.update(
        key,
        spread_ratio,
        target,
        relax_threshold
    )

    score = min(
        spread_ratio / target,
        1.0
    )

    correct = spread_ratio >= target

    feedback = (
        "Good finger spread"
        if correct
        else "Spread fingers wider"
    )

    return {
        "exercise": "finger_spread",
        "correct": correct,
        "score": round(score, 2),
        "spreadRatio": round(spread_ratio, 2),
        "target": round(target, 2),
        "phase": state_data["state"],
        "repCount": state_data["reps"],
        "feedback": feedback
    }
