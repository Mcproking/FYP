from collections import defaultdict
import time

HOLD_SECONDS_DEFAULT = 1.5
GRACE_SECONDS_DEFAULT = 0.5


class HoldRepTracker:

    def __init__(self, hold_seconds=HOLD_SECONDS_DEFAULT, grace_seconds=GRACE_SECONDS_DEFAULT):
        self.hold_seconds = hold_seconds
        self.grace_seconds = grace_seconds
        self.hold_start = defaultdict(lambda: None)
        self.last_correct_time = defaultdict(lambda: None)
        self.confirmed = defaultdict(bool)
        self.rep_count = defaultdict(int)

    def update(self, user_id, is_correct):
        now = time.time()

        if is_correct:
            if self.hold_start[user_id] is None:
                self.hold_start[user_id] = now
                self.confirmed[user_id] = False

            self.last_correct_time[user_id] = now
            duration = now - self.hold_start[user_id]

            if duration >= self.hold_seconds and not self.confirmed[user_id]:
                self.rep_count[user_id] += 1
                self.confirmed[user_id] = True

            return {
                "holdTime": round(duration, 2),
                "reps": self.rep_count[user_id],
            }

        # Tolerate brief frame-to-frame drop-outs (tracking jitter / a single noisy
        # reading) instead of resetting the whole hold the moment one frame dips
        # back to "incorrect" — only a sustained release beyond grace_seconds counts.
        last_correct = self.last_correct_time[user_id]
        hold_start = self.hold_start[user_id]
        if hold_start is not None and last_correct is not None and (now - last_correct) <= self.grace_seconds:
            duration = last_correct - hold_start
            return {
                "holdTime": round(duration, 2),
                "reps": self.rep_count[user_id],
            }

        self.hold_start[user_id] = None
        self.last_correct_time[user_id] = None
        self.confirmed[user_id] = False

        return {
            "holdTime": 0,
            "reps": self.rep_count[user_id],
        }
