from collections import defaultdict, deque


class TemporalSmoother:

    def __init__(self, window_size=5):
        self.window_size = window_size
        self.history = defaultdict(
            lambda: deque(maxlen=window_size)
        )

    def smooth(self, user_id, metric_name, value):

        key = f"{user_id}:{metric_name}"

        self.history[key].append(value)

        values = self.history[key]

        return sum(values) / len(values)


smoother = TemporalSmoother()