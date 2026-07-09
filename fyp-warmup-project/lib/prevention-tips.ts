export interface WristPreventionTip {
  id: string;
  quick: string;
  desc: string;
  tip: string;
}

export interface WristPreventionTipsData {
  count: number;
  tips: WristPreventionTip[];
}

export const wristPreventionTips: WristPreventionTipsData = {
  count: 20,
  tips: [
    {
      id: "1",
      quick: "If your fingers feel stiff, stop and reset before starting the next rep.",
      desc: "Take a short break every 30 to 45 minutes, shake out your hands, and avoid holding a strong grip for too long.",
      tip: "Keep wrists neutral during long sessions."
    },
    {
      id: "10",
      quick: "Back is straight and shoulders relaxed.",
      desc: "Sit or stand with proper posture to reduce wrist strain.",
      tip: "Maintain Good Posture"
    },
    {
      id: "11",
      quick: "Fingers are relaxed while holding objects.",
      desc: "Hold tools and devices lightly instead of squeezing tightly.",
      tip: "Relax Your Grip"
    },
    {
      id: "12",
      quick: "Wrist stays straight while lifting.",
      desc: "Lift using your arms and shoulders instead of bending your wrists.",
      tip: "Lift Objects Correctly"
    },
    {
      id: "13",
      quick: "Hands and wrists feel warm.",
      desc: "Warm muscles and joints are less prone to stiffness.",
      tip: "Keep Wrists Warm"
    },
    {
      id: "14",
      quick: "Drank water regularly today.",
      desc: "Drink enough water to support muscle and joint function.",
      tip: "Stay Hydrated"
    },
    {
      id: "15",
      quick: "Took a pause after repetitive work.",
      desc: "Reduce continuous repetitive movements with short pauses.",
      tip: "Avoid Prolonged Repetitive Motion"
    },
    {
      id: "16",
      quick: "No pain or tingling present.",
      desc: "Stop and rest if you notice pain, numbness, or tingling.",
      tip: "Listen to Early Warning Signs"
    },
    {
      id: "17",
      quick: "Brace used only when necessary.",
      desc: "Wear a wrist brace only when recommended or during strenuous activities.",
      tip: "Use Wrist Support When Needed"
    },
    {
      id: "18",
      quick: "Wrists stayed in a natural position overnight.",
      desc: "Avoid bending your wrists excessively while sleeping.",
      tip: "Sleep with Proper Wrist Position"
    },
    {
      id: "19",
      quick: "Completed today's mobility routine.",
      desc: "Gentle mobility exercises help maintain wrist flexibility.",
      tip: "Perform Daily Mobility Exercises"
    },
    {
      id: "2",
      quick: "Elbows are at about 90°.",
      desc: "Set your desk and chair to support a comfortable wrist position.",
      tip: "Adjust Your Workstation"
    },
    {
      id: "20",
      quick: "Slept well and avoided overuse today.",
      desc: "Allow your wrists time to recover after strenuous activities.",
      tip: "Get Adequate Rest and Recovery"
    },
    {
      id: "3",
      quick: "Equipment feels comfortable to use.",
      desc: "Use ergonomic keyboards, mice, or tools to reduce wrist stress.",
      tip: "Use Ergonomic Equipment"
    },
    {
      id: "4",
      quick: "Took a short break recently.",
      desc: "Rest your hands every 30–60 minutes to prevent overuse.",
      tip: "Take Regular Breaks"
    },
    {
      id: "5",
      quick: "Completed wrist stretches today.",
      desc: "Perform gentle stretches before and after repetitive tasks.",
      tip: "Stretch Your Wrists"
    },
    {
      id: "6",
      quick: "Exercised wrists this week.",
      desc: "Do simple exercises to improve wrist strength and stability.",
      tip: "Strengthen Wrist Muscles"
    },
    {
      id: "7",
      quick: "Grip feels relaxed, not tight.",
      desc: "Apply only the necessary force when gripping or lifting.",
      tip: "Avoid Excessive Force"
    },
    {
      id: "8",
      quick: "Changed activities within the last hour.",
      desc: "Switch tasks regularly to reduce repetitive strain.",
      tip: "Alternate Repetitive Tasks"
    },
    {
      id: "9",
      quick: "No excessive reaching required.",
      desc: "Place frequently used objects close to avoid awkward movements.",
      tip: "Keep Items Within Reach"
    }
  ]
};

export default wristPreventionTips;