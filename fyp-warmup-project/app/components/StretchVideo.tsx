"use client";

import { useState } from "react";
import type { WarmupStage } from "@/lib/stages";

type StretchVideoProps = {
  stage: WarmupStage;
};

export default function StretchVideo({ stage }: StretchVideoProps) {
  const [erroredVideoSrc, setErroredVideoSrc] = useState<string | null>(null);

  if (erroredVideoSrc === stage.videoSrc) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-[1.1rem] border border-dashed border-white/20 bg-white/5 text-center text-sm text-slate-200">
        <div>
          <p className="font-semibold">{stage.demo}</p>
          <p className="mt-1 text-xs text-slate-300">Demo video coming soon.</p>
        </div>
      </div>
    );
  }

  return (
    <video
      key={stage.videoSrc}
      src={stage.videoSrc}
      controls
      muted
      className="aspect-video w-full rounded-[1.1rem] bg-black object-cover"
      onError={() => setErroredVideoSrc(stage.videoSrc)}
    />
  );
}
