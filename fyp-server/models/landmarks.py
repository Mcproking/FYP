from pydantic import BaseModel
from typing import List, Optional

class Landmark(BaseModel):
    x: float
    y: float
    z: float

class HandData(BaseModel):
    user_id: str
    landmarks: List[Landmark]
    timestamp: float
    hand: Optional[str] = None