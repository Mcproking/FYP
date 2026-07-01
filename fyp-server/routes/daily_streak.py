from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from services.auth import get_current_uid
from services.daily_streak import daily_streak_manager

router = APIRouter()


class DailyStreakUpdate(BaseModel):
    timestamp: float | None = None


@router.get("/daily-streak/{user_id}")
async def get_daily_streak(user_id: str, uid: str = Depends(get_current_uid)):
    if user_id != uid:
        raise HTTPException(status_code=403, detail="Cannot read another user's streak data")

    return {"userId": uid, **daily_streak_manager.get_streak(uid)}


@router.post("/daily-streak/update")
async def update_daily_streak(payload: DailyStreakUpdate, uid: str = Depends(get_current_uid)):
    if payload.timestamp is None:
        event_day = datetime.now(timezone.utc).date()
    else:
        event_day = datetime.fromtimestamp(payload.timestamp, tz=timezone.utc).date()

    return {"userId": uid, **daily_streak_manager.update(uid, event_day)}


@router.post("/daily-streak/reset")
async def reset_daily_streak(uid: str = Depends(get_current_uid)):
    daily_streak_manager.reset(uid)
    return {"userId": uid, **daily_streak_manager.get_streak(uid)}
