import math


def distance(a, b):
    return math.sqrt(
        (a.x - b.x) ** 2 +
        (a.y - b.y) ** 2
    )


def angle(a, b, c):

    radians = math.atan2(
        c.y - b.y,
        c.x - b.x
    ) - math.atan2(
        a.y - b.y,
        a.x - b.x
    )

    ang = abs(radians * 180.0 / math.pi)

    if ang > 180:
        ang = 360 - ang

    return ang


def palm_width(landmarks):
    return distance(landmarks[5], landmarks[17])


def normalize(value, reference):
    if reference == 0:
        return 0

    return value / reference