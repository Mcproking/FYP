from fastapi import APIRouter
from collections import defaultdict
from models.landmarks import HandData

from services.calibaration import calibration_manager
from services.geometry import (
    distance,
    palm_width,
    normalize
)

from services.smoothing import smoother

router = APIRouter()

DEFAULT_CLOSED_GRIP_RATIO = 0.45
DEFAULT_OPEN_GRIP_RATIO = 0.75

class GripStateMachine:

    def __init__(self):
        self.state = defaultdict(lambda: "OPEN")
        self.rep_count = defaultdict(int)

    def update(self, user_id, grip_ratio, closed_threshold, open_threshold):

        current_state = self.state[user_id]

        if current_state == "OPEN":

            if grip_ratio < closed_threshold:
                self.state[user_id] = "CLOSED"

        elif current_state == "CLOSED":

            if grip_ratio > open_threshold:
                self.rep_count[user_id] += 1
                self.state[user_id] = "OPEN"

        return {
            "state": self.state[user_id],
            "reps": self.rep_count[user_id]
        }

grip_machine = GripStateMachine()

@router.post("/grip-squeeze")
async def grip_squeeze(data: HandData):

    key = f"{data.user_id}:{data.hand or 'single'}"

    wrist = data.landmarks[0]

    fingertips = [
        data.landmarks[8],
        data.landmarks[12],
        data.landmarks[16],
        data.landmarks[20]
    ]

    avg_distance = sum(
        distance(wrist, tip)
        for tip in fingertips
    ) / len(fingertips)

    palm = palm_width(data.landmarks)

    grip_ratio = normalize(
        avg_distance,
        palm
    )

    grip_ratio = smoother.smooth(
        key,
        "grip_ratio",
        grip_ratio
    )

    calibration = calibration_manager.get_exercise_calibration(data.user_id, "grip_squeeze")

    closed_threshold = (calibration or {}).get("threshold", DEFAULT_CLOSED_GRIP_RATIO)
    open_threshold = (calibration or {}).get("openThreshold", DEFAULT_OPEN_GRIP_RATIO)

    # Safety floor: never let a calibrated (or default) open threshold sit at
    # or below the closed threshold, or the state machine could never
    # transition back to OPEN.
    open_threshold = max(open_threshold, closed_threshold * 1.1)

    state_data = grip_machine.update(
        key,
        grip_ratio,
        closed_threshold,
        open_threshold
    )

    closed_score = 1 - min(grip_ratio / max(closed_threshold, 0.01), 1)

    correct = grip_ratio < closed_threshold

    feedback = (
        "Good squeeze"
        if correct
        else "Close hand tighter"
    )

    return {
        "exercise": "grip_squeeze",
        "correct": correct,
        "score": round(closed_score, 2),
        "gripRatio": round(grip_ratio, 2),
        "phase": state_data["state"],
        "repCount": state_data["reps"],
        "feedback": feedback
    }