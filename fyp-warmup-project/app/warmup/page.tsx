import HandTrackerClient from './HandTrackerClient';
import { RequireAuth } from '@/lib/require-auth';
import { RequireCalibration } from '@/lib/require-calibration';
import { WARMUP_STAGES } from '@/lib/stages';
import { PageHeader } from '@/app/components/PageHeader';
import { UserEmailBadge } from '@/app/components/UserEmailBadge';
import { BackToDashboardLink } from '../components/BackToDashboardLink';

const GUIDED_EXERCISES = WARMUP_STAGES.map((stage) => stage.exercise);

export default function Page() {
  return (
    <RequireAuth>
    <RequireCalibration requiredExercises={GUIDED_EXERCISES}>
    <main className="bento-shell min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader
          eyebrow="Warmup session"
          title="Full Blown Warmup"
          description="Follow the demo video. Once you heard a sound cue, then you can release the stretch."
          actions={[<UserEmailBadge />, <BackToDashboardLink/>]}
        />

        <HandTrackerClient sessionType="full" />
      </div>
    </main>
    </RequireCalibration>
    </RequireAuth>
  );
}
