import { getEnvStatus } from "@/app/actions/env";
import { SetupForm } from "@/components/setup-form";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const status = await getEnvStatus();
  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <div className="mx-auto max-w-2xl px-6 py-16">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-50)] text-[var(--brand-600)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">AI Equity Storytelling — setup</h1>
            <p className="text-sm text-muted-foreground">
              One-time local configuration. Keys are written to <code className="rounded bg-muted px-1.5 py-0.5 text-xs">.env.local</code> and never leave this machine.
            </p>
          </div>
        </div>
        <SetupForm status={status} />
      </div>
    </div>
  );
}
