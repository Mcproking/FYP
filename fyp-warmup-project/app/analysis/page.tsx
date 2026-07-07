import AnalysisClient from "./AnalysisClient";
import { RequireAuth } from "@/lib/require-auth";
import { PageHeader } from "@/app/components/PageHeader";
import { UserEmailBadge } from "@/app/components/UserEmailBadge";
import { BackToDashboardLink } from "@/app/components/BackToDashboardLink";

export default function AnalysisPage() {
  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          <PageHeader
            eyebrow="Analysis"
            title="Your stretch history"
            description="Track how long each stretch takes and how that changes over time."
            actions={[<UserEmailBadge />, <BackToDashboardLink />]}
          />

          <AnalysisClient />
        </div>
      </main>
    </RequireAuth>
  );
}
