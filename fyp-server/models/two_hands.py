from pydantic import BaseModel
from typing import List
from models.landmarks import Landmark


class TwoHandData(BaseModel):
    user_id: str
    hand1: List[Landmark]
    hand2: List[Landmark]
    timestamp: float