from pydantic import BaseModel


class StretchSessionCreate(BaseModel):
    exercise: str
    sessionType: str
    stageIndex: int
    stageCount: int
    repsCompleted: int
    repsAttempted: int
    durationSeconds: float
    targetReps: int
