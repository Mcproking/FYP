from services.geometry import angle, distance, normalize, palm_width


FINGER_SEGMENTS = [
    (5, 6, 8),
    (9, 10, 12),
    (13, 14, 16),
    (17, 18, 20)
]


def finger_curl_angles(landmarks):
    return [
        angle(landmarks[start], landmarks[middle], landmarks[end])
        for start, middle, end in FINGER_SEGMENTS
    ]


def finger_curl_angle(landmarks):
    angles = finger_curl_angles(landmarks)
    return sum(angles) / len(angles)


def finger_spread_ratio(landmarks):
    return normalize(
        distance(landmarks[4], landmarks[20]),
        palm_width(landmarks)
    )


def grip_ratio(landmarks):
    wrist = landmarks[0]
    fingertips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]]
    avg_distance = sum(distance(wrist, tip) for tip in fingertips) / len(fingertips)
    return normalize(avg_distance, palm_width(landmarks))