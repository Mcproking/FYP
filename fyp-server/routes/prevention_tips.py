from fastapi import APIRouter, Depends

from services.auth import get_current_uid
from services.prevention_tips import prevention_tips_manager

router = APIRouter()


@router.get("/debug/prevention-tips")
async def debug_prevention_tips(uid: str = Depends(get_current_uid)):
    tips = prevention_tips_manager.list_raw()
    return {"count": len(tips), "tips": tips}


@router.get("/prevention-tips")
async def get_prevention_tips(uid: str = Depends(get_current_uid)):
    return {"tips": prevention_tips_manager.list_normalized()}
