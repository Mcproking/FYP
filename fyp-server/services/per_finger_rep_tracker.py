from collections import defaultdict
import time

FINGER_COUNT = 4
COOLDOWN_SECONDS_DEFAULT = 1.0


class PerFingerRepTracker:

    def __init__(self, cooldown_seconds=COOLDOWN_SECONDS_DEFAULT):
        self.cooldown_seconds = cooldown_seconds
        self.confirmed = defaultdict(lambda: [False] * FINGER_COUNT)
        self.rep_count = defaultdict(int)
        self.cooldown_until = defaultdict(float)

    def update(self, key, finger_corrects):
        now = time.time()

        if now < self.cooldown_until[key]:
            return {
                "fingerStatus": [False] * FINGER_COUNT,
                "reps": self.rep_count[key],
                "cooldown": True,
            }

        confirmed = self.confirmed[key]

        for i, is_correct in enumerate(finger_corrects):
            if is_correct:
                confirmed[i] = True

        if all(confirmed):
            self.rep_count[key] += 1
            self.cooldown_until[key] = now + self.cooldown_seconds
            # Reset for the *next* call, but this response still reports the
            # all-confirmed snapshot that just completed the rep.
            self.confirmed[key] = [False] * FINGER_COUNT

        return {
            "fingerStatus": list(confirmed),
            "reps": self.rep_count[key],
            "cooldown": False,
        }
