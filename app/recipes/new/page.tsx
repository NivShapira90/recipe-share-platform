import Link from "next/link";

import { RecipeForm } from "@/components/recipe/recipe-form";
import { SiteHeader } from "@/components/layout/site-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function NewRecipePage() {
  const supabase = await createClient();
  const { data: tagOptions } = await supabase
    .from("tags")
    .select("id, slug, label")
    .order("label", { ascending: true });

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">New recipe</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Drafts stay private. Publishing needs a cover photo.
            </p>
          </div>
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            ← Home
          </Link>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Recipe details</CardTitle>
            <CardDescription>
              Add ingredients and steps. You can save as a draft first.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RecipeForm mode="create" tagOptions={tagOptions ?? []} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
