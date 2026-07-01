export type WarmupStage = {
  title: string;
  instruction: string;
  endpoint: string;
  exercise: string;
  targetReps: number;
  demo: string;
  videoSrc: string;
  bilateral: boolean;
  calibration: string;
};

export const WARMUP_STAGES: WarmupStage[] = [
  {
    title: "Grip squeezing",
    instruction: "Close and open your hand in a controlled squeeze.",
    calibration: "Close your hand in a squeeze.",
    endpoint: "/api/grip-squeeze",
    exercise: "grip_squeeze",
    targetReps: 5,
    demo: "Grip squeeze demo placeholder",
    videoSrc: "/videos/grip-squeeze.mp4",
    bilateral: true,
  },
  {
    title: "Finger spread",
    instruction: "Spread your fingers wide, then relax back to neutral.",
    calibration: "Open your finger and Spread wide.",
    endpoint: "/api/finger-spread",
    exercise: "finger_spread",
    targetReps: 5,
    demo: "Finger spread demo placeholder",
    videoSrc: "/videos/finger-spread.mp4",
    bilateral: true,
  },
  {
    title: "Flexing finger",
    instruction: "Bend and curl each finger through a gentle flex.",
    calibration: "Bend and curl index finger with a gentle flex.",
    endpoint: "/api/flexing-finger",
    exercise: "flexing_finger",
    targetReps: 5,
    demo: "Flexing finger demo placeholder",
    videoSrc: "/videos/flexing-finger.mp4",
    bilateral: true,
  },
];

export function findStageByExercise(exercise: string | undefined | null): WarmupStage | undefined {
  return WARMUP_STAGES.find((stage) => stage.exercise === exercise);
}
