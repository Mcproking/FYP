from fastapi import APIRouter, Depends

from services.auth import get_current_uid
from services.schema_debug import DEFAULT_SAMPLE_LIMIT, schema_debug_manager

router = APIRouter()


@router.get("/debug/firestore-schema")
async def debug_firestore_schema(sample_limit: int = DEFAULT_SAMPLE_LIMIT, uid: str = Depends(get_current_uid)):
    collections = schema_debug_manager.list_schema(sample_limit, current_uid=uid)
    return {"collectionCount": len(collections), "collections": collections}
