import time
from datetime import date

from services.firebase_app import db


class DailyStreakManager:
    def _streak_doc(self, user_id):
        return db.collection("users").document(user_id).collection("meta").document("daily_streak")

    def get_streak(self, user_id):
        snapshot = self._streak_doc(user_id).get()
        data = snapshot.to_dict() if snapshot.exists else {}
        return {"streak": data.get("streak", 0), "lastCompletedDate": data.get("lastCompletedDate")}

    def update(self, user_id, event_day: date):
        doc_ref = self._streak_doc(user_id)
        current = doc_ref.get().to_dict() or {}
        last_day = current.get("lastCompletedDate")

        if last_day == event_day.isoformat():
            return {"streak": current.get("streak", 0), "updated": False, "lastCompletedDate": last_day}

        if last_day is None:
            streak = 1
        else:
            gap_days = (event_day - date.fromisoformat(last_day)).days
            streak = current.get("streak", 0) + 1 if gap_days == 1 else 1

        doc_ref.set({"streak": streak, "lastCompletedDate": event_day.isoformat(), "lastUpdated": time.time()})
        return {"streak": streak, "updated": True, "lastCompletedDate": event_day.isoformat()}

    def reset(self, user_id):
        self._streak_doc(user_id).delete()


daily_streak_manager = DailyStreakManager()
