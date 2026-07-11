from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.auth import router as auth_router
from routes.finger_spread import router as finger_spread_router
from routes.grip_squeeze import router as grip_squeeze_router
from routes.flexing_finger import router as flexing_finger_router
from routes.daily_streak import router as daily_streak_router
from routes.calibration import router as calibration_router
from routes.progression import router as progression_router
from routes.prevention_tips import router as prevention_tips_router
from routes.stretch_analytics import router as stretch_analytics_router
from routes.schema_debug import router as schema_debug_router

app = FastAPI()

@app.get('/')
def read_root():
    return {"Hello":"world"}

# Enable CORS for frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api")

app.include_router(finger_spread_router,
                   prefix="/api")

app.include_router(grip_squeeze_router,
                   prefix="/api")

app.include_router(flexing_finger_router,
                   prefix="/api")

app.include_router(calibration_router,
                   prefix="/api")

app.include_router(progression_router,
                   prefix="/api")

app.include_router(daily_streak_router,
                   prefix="/api")

app.include_router(prevention_tips_router,
                   prefix="/api")

app.include_router(stretch_analytics_router,
                   prefix="/api")

app.include_router(schema_debug_router,
                   prefix="/api")