export type WarmupStage = {
  title: string;
  instruction: string;
  endpoint: string;
  exercise: string;
  targetReps: number;
  demo: string;
  videoSrc: string;
  calibrationVideoSrc?: string;
  bilateral: boolean;
  calibration: string;
};

export const WARMUP_STAGES: WarmupStage[] = [
  {
    title: "Grip squeezing",
    instruction: "Close your hand in a squeeze.",
    calibration: "Squeeze your hand into a tight fist, then open it wide. Repeat a couple of times.",
    endpoint: "/api/grip-squeeze",
    exercise: "grip_squeeze",
    targetReps: 5,
    demo: "Grip squeeze demo placeholder",
    videoSrc: "/videos/grip-squeeze.webm",
    calibrationVideoSrc: "/videos/grip-squeeze-calibration.webm",
    bilateral: true,
  },
  {
    title: "Finger spread",
    instruction: "Open your finger and Spread wide.",
    calibration: "Open your finger and Spread wide.",
    endpoint: "/api/finger-spread",
    exercise: "finger_spread",
    targetReps: 5,
    demo: "Finger spread demo placeholder",
    videoSrc: "/videos/finger-spread.webm",
    calibrationVideoSrc: "/videos/finger-spread-calibration.webm",
    bilateral: true,
  },
  {
    title: "Flexing finger",
    instruction: "Bend and curl index finger through a gentle flex.",
    calibration: "Bend and curl index finger with a gentle flex.",
    endpoint: "/api/flexing-finger",
    exercise: "flexing_finger",
    targetReps: 5,
    demo: "Flexing finger demo placeholder",
    videoSrc: "/videos/flexing-finger.webm",
    calibrationVideoSrc: "/videos/flexing-finger-calibration.webm",
    bilateral: true,
  },
];

export function findStageByExercise(exercise: string | undefined | null): WarmupStage | undefined {
  return WARMUP_STAGES.find((stage) => stage.exercise === exercise);
}
