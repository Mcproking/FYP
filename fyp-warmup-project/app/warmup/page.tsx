import HandTrackerClient from './HandTrackerClient';
import { RequireAuth } from '@/lib/require-auth';
import { RequireCalibration } from '@/lib/require-calibration';
import { WARMUP_STAGES } from '@/lib/stages';
import { PageHeader } from '@/app/components/PageHeader';
import { BackToDashboardLink } from '@/app/components/BackToDashboardLink';

const GUIDED_EXERCISES = WARMUP_STAGES.map((stage) => stage.exercise);

export default function Page() {
  return (
    <RequireAuth>
    <RequireCalibration requiredExercises={GUIDED_EXERCISES}>
    <main className="bento-shell min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader
          eyebrow="Warmup session"
          title="Rep-count guided stretch flow"
          description="Follow the on-screen cues while the camera stays active for each stretch. The warmup advances when the backend confirms correct repetitions, and you can stop at any time."
          actions={<BackToDashboardLink />}
        />

        <HandTrackerClient />
      </div>
    </main>
    </RequireCalibration>
    </RequireAuth>
  );
}
