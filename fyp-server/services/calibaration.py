import time

from services.firebase_app import db


class CalibrationManager:

    def _exercise_doc(self, user_id, exercise):
        return db.collection("users").document(user_id).collection("calibrations").document(exercise)

    def set_value(self, user_id, key, value):
        db.collection("users").document(user_id).set({"values": {key: value}}, merge=True)

    def get_value(self, user_id, key, default=None):
        snapshot = db.collection("users").document(user_id).get()
        if not snapshot.exists:
            return default
        return snapshot.to_dict().get("values", {}).get(key, default)

    def set_exercise_calibration(self, user_id, exercise, measurement, threshold=None, metric=None, metadata=None, extra=None):
        record = {
            "measurement": measurement,
            "threshold": measurement if threshold is None else threshold,
            "metric": metric or exercise,
            "metadata": metadata or {},
            "capturedAt": time.time(),
        }
        if extra:
            record.update(extra)
        self._exercise_doc(user_id, exercise).set(record)
        return record

    def get_exercise_calibration(self, user_id, exercise, default=None):
        snapshot = self._exercise_doc(user_id, exercise).get()
        if not snapshot.exists:
            return default
        return snapshot.to_dict()

    def get_exercise_threshold(self, user_id, exercise, default=None):
        calibration = self.get_exercise_calibration(user_id, exercise)

        if calibration is None:
            return default

        return calibration.get("threshold", default)

    def get_user_calibrations(self, user_id):
        docs = db.collection("users").document(user_id).collection("calibrations").stream()
        return {doc.id: doc.to_dict() for doc in docs}

    def reset_exercise_calibration(self, user_id, exercise):
        self._exercise_doc(user_id, exercise).delete()


calibration_manager = CalibrationManager()
