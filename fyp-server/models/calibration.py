from typing import List, Optional

from pydantic import BaseModel

from models.landmarks import Landmark


class CalibrationCapture(BaseModel):
    user_id: str
    timestamp: float
    landmarks: Optional[List[Landmark]] = None
    landmarksWindow: Optional[List[List[Landmark]]] = None
    hand1: Optional[List[Landmark]] = None
    hand2: Optional[List[Landmark]] = None