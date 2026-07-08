export type ExerciseInfo = {
  description: string;
  benefits: string[];
  steps: string[];
  tips: string[];
};

export const EXERCISE_INFO: Record<string, ExerciseInfo> = {
  grip_squeeze: {
    description:
      "Grip Squeeze strengthens the muscles in your hands and forearms. It helps improve grip strength and supports rehabilitation.",
    benefits: [
      "Improves grip strength",
      "Strengthens hand and forearm muscles",
      "Helps reduce hand fatigue",
      "Supports rehabilitation after hand injuries",
    ],
    steps: [
      "Squeeze as hard as comfortable.",
      "Hold for 5 seconds.",
      "Slowly release.",
      "Repeat 5–10 repetitions.",
    ],
    tips: [
      "Avoid squeezing if it causes sharp pain.",
      "Keep your wrist neutral.",
      "Breathe normally.",
    ],
  },
  finger_spread: {
    description:
      "Finger Spread improves flexibility and mobility by strengthening the muscles that open the fingers.",
    benefits: [
      "Improves finger flexibility",
      "Increases range of motion",
      "Strengthens finger muscles",
      "Helps reduce stiffness",
    ],
    steps: [
      "Raise your hand flat.",
      "Spread your fingers apart.",
      "Hold for 5 seconds.",
      "Bring them together.",
      "Repeat 5–10 times.",
    ],
    tips: [
      "Keep your palm flat.",
      "Move slowly.",
      "Repeat with both hands.",
    ],
  },
  flexing_finger: {
    description:
      "Finger Flexing alternates between making a fist and opening the hand to improve flexibility and tendon mobility.",
    benefits: [
      "Improves finger flexibility",
      "Promotes tendon movement",
      "Reduces stiffness",
      "Improves coordination",
    ],
    steps: [
      "Stretch fingers straight.",
      "Curl each finger.",
      "Hold for 5 seconds.",
      "Open curled finger.",
      "Repeat 5–10 times.",
    ],
    tips: [
      "Do not clench too tightly.",
      "Use a comfortable range of motion.",
      "Move slowly.",
    ],
  },
};
