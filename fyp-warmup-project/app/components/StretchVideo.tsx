"use client";

import { useState } from "react";
import type { WarmupStage } from "@/lib/stages";

type StretchVideoProps = {
  stage: WarmupStage;
  className?: string;
  videoSrc?: string;
};

export default function StretchVideo({ stage, className = "aspect-video w-full rounded-[1.1rem] bg-black object-cover", videoSrc }: StretchVideoProps) {
  const src = videoSrc ?? stage.videoSrc;
  const [erroredVideoSrc, setErroredVideoSrc] = useState<string | null>(null);

  if (erroredVideoSrc === src) {
    return (
      <div className={`flex items-center justify-center rounded-[1.1rem] border border-dashed border-white/20 bg-white/5 text-center text-sm text-slate-200 ${className}`}>
        <div>
          <p className="font-semibold">{stage.demo}</p>
          <p className="mt-1 text-xs text-slate-300">Demo video coming soon.</p>
        </div>
      </div>
    );
  }

  return (
    <video
      key={src}
      src={src}
      controls
      autoPlay
      loop
      muted
      playsInline
      className={className}
      onError={() => setErroredVideoSrc(src)}
    />
  );
}
