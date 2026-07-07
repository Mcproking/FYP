import os
import requests
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from firebase_admin import auth as firebase_auth

router = APIRouter()

FIREBASE_WEB_API_KEY = os.environ.get("FIREBASE_WEB_API_KEY", "")
SIGN_IN_URL = (
    f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
    f"?key={FIREBASE_WEB_API_KEY}"
)


class AuthRequest(BaseModel):
    email: str
    password: str


@router.post("/auth/login")
def login(body: AuthRequest):
    resp = requests.post(SIGN_IN_URL, json={
        "email": body.email,
        "password": body.password,
        "returnSecureToken": True,
    })
    if not resp.ok:
        detail = resp.json().get("error", {}).get("message", "Invalid credentials")
        raise HTTPException(status_code=401, detail=detail)
    uid = resp.json()["localId"]
    custom_token = firebase_auth.create_custom_token(uid)
    return {"custom_token": custom_token.decode("utf-8")}


@router.post("/auth/register")
def register(body: AuthRequest):
    try:
        user = firebase_auth.create_user(email=body.email, password=body.password)
    except firebase_auth.EmailAlreadyExistsError:
        raise HTTPException(status_code=409, detail="EMAIL_EXISTS")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    custom_token = firebase_auth.create_custom_token(user.uid)
    return {"custom_token": custom_token.decode("utf-8")}
