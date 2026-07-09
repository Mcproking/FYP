import Link from "next/link";
import IndividualStretchClient from "./IndividualStretchClient";
import { RequireAuth } from "@/lib/require-auth";
import { findStageByExercise } from "@/lib/stages";
import { EXERCISE_INFO } from "@/lib/exercise-info";
import { PageHeader } from "@/app/components/PageHeader";
import { BackToDashboardLink } from "@/app/components/BackToDashboardLink";
import { UserEmailBadge } from "../components/UserEmailBadge";
import { ExerciseInfoCard } from "@/app/components/ExerciseInfoCard";
import DashboardPage from "../dashboard/page";

type PoseGesturePageProps = {
  searchParams?: Promise<{
    pose?: string;
  }>;
};

export default async function PoseGesturePage({ searchParams }: PoseGesturePageProps) {
  const resolvedSearchParams = await searchParams;
  const stage = findStageByExercise(resolvedSearchParams?.pose);

  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
          <PageHeader
            eyebrow="Individual stretch"
            title={stage ? stage.title : "Unknown stretch"}
            description={
              stage ? stage.instruction : "We couldn't match that stretch. Pick one from the dashboard."
            }
            actions={[<UserEmailBadge />, <BackToDashboardLink/>]}
          />

          {stage ? (
            <IndividualStretchClient
              stage={stage}
              preSessionContent={
                EXERCISE_INFO[stage.exercise] ? (
                  <ExerciseInfoCard info={EXERCISE_INFO[stage.exercise]} stage={stage} />
                ) : null
              }
            />
          ) : (
            <div className="rounded-[2rem] border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
              <Link href="/dashboard" className="font-semibold text-slate-950 underline decoration-sky-400 decoration-2 underline-offset-4">
                Back to dashboard
              </Link>
            </div>
          )}
        </div>
      </main>
    </RequireAuth>
  );
}
