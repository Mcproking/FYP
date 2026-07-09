import time

from services.firebase_app import db

CLEAN_CLEAR_RATIO = 0.8
REPS_STEP = 1
MAX_BONUS_REPS = 10


class ProgressionManager:

    def _exercise_doc(self, user_id, exercise):
        return db.collection("users").document(user_id).collection("progression").document(exercise)

    def get_user_progression(self, user_id, base_reps_by_exercise):
        docs = {
            doc.id: doc.to_dict()
            for doc in db.collection("users").document(user_id).collection("progression").stream()
        }

        return {
            exercise: docs.get(exercise, {}).get("targetReps", base_reps)
            for exercise, base_reps in base_reps_by_exercise.items()
        }

    def set_target_reps(self, user_id, exercise, target_reps):
        self._exercise_doc(user_id, exercise).set({"targetReps": target_reps, "lastUpdated": time.time()}, merge=True)
        return target_reps

    def complete_stage(self, user_id, exercise, base_reps, reps_completed, reps_attempted):
        doc_ref = self._exercise_doc(user_id, exercise)
        snapshot = doc_ref.get()
        current = snapshot.to_dict() if snapshot.exists else {}
        target_reps = current.get("targetReps", base_reps)

        success_rate = reps_completed / reps_attempted if reps_attempted else 0
        leveled_up = False

        if success_rate >= CLEAN_CLEAR_RATIO and target_reps < base_reps + MAX_BONUS_REPS:
            target_reps += REPS_STEP
            leveled_up = True

        doc_ref.set({
            "targetReps": target_reps,
            "lastUpdated": time.time(),
        })

        return {"targetReps": target_reps, "leveledUp": leveled_up}


progression_manager = ProgressionManager()
