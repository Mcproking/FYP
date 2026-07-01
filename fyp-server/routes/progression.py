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


@router.get("/progression/{user_id}")
async def get_progression(user_id: str, uid: str = Depends(get_current_uid)):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot read another user's progression data")

    return {
        "userId": uid,
        "progression": progression_manager.get_user_progression(uid, BASE_TARGET_REPS),
    }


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
