from fastapi import APIRouter, Depends, HTTPException, Query

from models.stretch_session import StretchSessionCreate
from services.auth import get_current_uid
from services.stretch_analytics import stretch_analytics_manager

router = APIRouter()


@router.post("/stretch-sessions")
async def record_stretch_session(payload: StretchSessionCreate, uid: str = Depends(get_current_uid)):
    result = stretch_analytics_manager.record_completion(uid, payload.model_dump())
    return {"userId": uid, **result}


@router.get("/stretch-sessions/{user_id}")
async def get_stretch_sessions(
    user_id: str,
    exercise: str | None = Query(default=None),
    sessionType: str | None = Query(default=None),
    limit: int = Query(default=200, le=500),
    uid: str = Depends(get_current_uid),
):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot read another user's stretch history")

    sessions = stretch_analytics_manager.get_history(
        uid, exercise=exercise, session_type=sessionType, limit=limit
    )
    return {"userId": uid, "sessions": sessions}
