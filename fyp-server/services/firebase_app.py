import os
from dotenv import load_dotenv

import firebase_admin
from firebase_admin import credentials, firestore

load_dotenv()
# _CREDENTIALS_PATH = os.environ.get("FIREBASE_CREDENTIALS_PATH")
_CREDENTIALS_PATH = os.getenv("FIREBASE_CREDENTIALS_PATH")


if not firebase_admin._apps:
    if _CREDENTIALS_PATH:
        firebase_admin.initialize_app(credentials.Certificate(_CREDENTIALS_PATH))
    else:
        firebase_admin.initialize_app()

db = firestore.client()
