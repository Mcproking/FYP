import WarmupSession from "./WarmupSession";
import type { WarmupStage } from "@/lib/stages";

type HandTrackerClientProps = {
  stages?: WarmupStage[];
  returnTo?: string;
  sessionType?: "full" | "individual";
};

export default function HandTrackerClient({ stages, returnTo, sessionType }: HandTrackerClientProps) {
  return <WarmupSession stages={stages} returnTo={returnTo} sessionType={sessionType} />;
}
