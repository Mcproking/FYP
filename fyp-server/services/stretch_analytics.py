import time

from firebase_admin import firestore

from services.firebase_app import db


class StretchAnalyticsManager:

    def _sessions_collection(self, user_id):
        return db.collection("users").document(user_id).collection("stretchSessions")

    def record_completion(self, user_id, payload: dict):
        doc_ref = self._sessions_collection(user_id).document()
        record = {
            "uid": user_id,
            "completedAt": time.time(),
            **payload,
        }
        doc_ref.set(record)
        return {"id": doc_ref.id, **record}

    def get_history(self, user_id, exercise=None, session_type=None, limit=200):
        query = self._sessions_collection(user_id)

        if exercise:
            query = query.where("exercise", "==", exercise)
        if session_type:
            query = query.where("sessionType", "==", session_type)

        # Avoid .order_by() on a different field than .where() — that requires composite
        # Firestore indexes which don't exist. Sort in Python instead.
        docs = [{"id": doc.id, **doc.to_dict()} for doc in query.stream()]
        docs.sort(key=lambda d: d.get("completedAt", 0), reverse=True)
        return docs[:limit]


stretch_analytics_manager = StretchAnalyticsManager()
