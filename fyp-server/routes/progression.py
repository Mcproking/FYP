from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from services.auth import get_current_uid
from services.progression import progression_manager

router = APIRouter()

BASE_TARGET_REPS = {
    "grip_squeeze": 5,
    "finger_spread": 5,
    "flexing_finger": 5,
}


class StageCompletion(BaseModel):
    exercise: str
    repsCompleted: int
    repsAttempted: int


class ProgressionOverride(BaseModel):
    targets: dict[str, int]


@router.get("/progression/{user_id}")
async def get_progression(user_id: str, uid: str = Depends(get_current_uid)):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot read another user's progression data")

    return {
        "userId": uid,
        "progression": progression_manager.get_user_progression(uid, BASE_TARGET_REPS),
    }


@router.post("/progression/set")
async def set_progression(payload: ProgressionOverride, uid: str = Depends(get_current_uid)):
    updated = {}
    for exercise, target_reps in payload.targets.items():
        if exercise not in BASE_TARGET_REPS:
            raise HTTPException(status_code=404, detail=f"Unknown exercise: {exercise}")
        if target_reps < 1:
            raise HTTPException(status_code=422, detail="targetReps must be at least 1")
        updated[exercise] = progression_manager.set_target_reps(uid, exercise, target_reps)

    return {"userId": uid, "progression": updated}


@router.post("/progression/complete-stage")
async def complete_stage(payload: StageCompletion, uid: str = Depends(get_current_uid)):
    base_reps = BASE_TARGET_REPS.get(payload.exercise)
    if base_reps is None:
        raise HTTPException(status_code=404, detail="Unknown exercise")

    result = progression_manager.complete_stage(
        uid,
        payload.exercise,
        base_reps,
        payload.repsCompleted,
        payload.repsAttempted,
    )

    return {
        "userId": uid,
        "exercise": payload.exercise,
        **result,
    }
