from collections import defaultdict
import time


class HoldTracker:

    def __init__(self):
        self.hold_start = defaultdict(lambda: None)

    def update(self, user_id, is_correct):

        if is_correct:

            if self.hold_start[user_id] is None:
                self.hold_start[user_id] = time.time()

            duration = (
                time.time() -
                self.hold_start[user_id]
            )

            return round(duration, 2)

        self.hold_start[user_id] = None

        return 0


hold_tracker = HoldTracker()