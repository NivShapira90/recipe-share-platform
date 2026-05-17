import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env/supabase-public";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function MilestoneStatus() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm">
        <p className="text-sm font-medium">Milestone M1 — Supabase</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Environment variables are not set. Copy{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.example</code>{" "}
          to{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code>{" "}
          and add your Supabase project URL and anon (or publishable) key.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const authLine = error
    ? `Could not verify session: ${error.message}`
    : user
      ? `Authenticated as ${user.email ?? user.id}`
      : "No active session (signed out)";

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm">
      <div>
        <p className="text-sm font-medium">Milestones M1–M3</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Next.js, Tailwind, shadcn/ui, Supabase SSR (
          <code className="rounded bg-muted px-1 py-0.5 text-xs">proxy.ts</code>
          ), auth, profiles,{" "}
          <span className="font-medium text-foreground">
            recipes CRUD, Storage cover images, and RLS
          </span>{" "}
          on recipes, ingredients, and steps.
        </p>
      </div>
      <p className="text-sm">
        <span className="font-medium text-foreground">Auth: </span>
        <span className="text-muted-foreground">{authLine}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: "default", size: "default" }))}
        >
          Sign in
        </Link>
        <Link
          href="/recipes/new"
          className={cn(
            buttonVariants({ variant: "secondary", size: "default" }),
          )}
        >
          New recipe (protected)
        </Link>
      </div>
    </div>
  );
}
