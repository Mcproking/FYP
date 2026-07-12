import time

from services.firebase_app import db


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


progression_manager = ProgressionManager()
