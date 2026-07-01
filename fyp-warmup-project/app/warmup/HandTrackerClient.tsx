import WarmupSession from "./WarmupSession";
import type { WarmupStage } from "@/lib/stages";

type HandTrackerClientProps = {
  stages?: WarmupStage[];
  returnTo?: string;
};

export default function HandTrackerClient({ stages, returnTo }: HandTrackerClientProps) {
  return <WarmupSession stages={stages} returnTo={returnTo} />;
}
