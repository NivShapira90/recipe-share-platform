import Link from "next/link";
import { notFound } from "next/navigation";

import { DeleteRecipeForm } from "@/components/recipe/delete-recipe-form";
import { RecipeForm, type RecipeFormInitial } from "@/components/recipe/recipe-form";
import { SiteHeader } from "@/components/layout/site-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: recipe, error: recipeErr }, { data: tagOptions }, { data: recipeTags }] =
    await Promise.all([
      supabase
        .from("recipes")
        .select(
          "id, title, description, prep_minutes, cook_minutes, servings, status, cover_image_path, author_id",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("tags")
        .select("id, slug, label")
        .order("label", { ascending: true }),
      supabase
        .from("recipe_tags")
        .select("tags(slug)")
        .eq("recipe_id", id),
    ]);

  if (recipeErr || !recipe) notFound();
  if (!user || recipe.author_id !== user.id) notFound();

  const [{ data: ingredientsRows }, { data: stepsRows }] = await Promise.all([
    supabase
      .from("recipe_ingredients")
      .select("raw_text, sort_order")
      .eq("recipe_id", id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("recipe_steps")
      .select("instruction, step_number")
      .eq("recipe_id", id)
      .order("step_number", { ascending: true }),
  ]);

  const initial: RecipeFormInitial = {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description,
    prep_minutes: recipe.prep_minutes,
    cook_minutes: recipe.cook_minutes,
    servings: recipe.servings,
    status: recipe.status as "draft" | "published",
    cover_image_path: recipe.cover_image_path,
    ingredients:
      ingredientsRows?.map((r) => r.raw_text) ??
      ([] as string[]),
    steps: stepsRows?.map((r) => r.instruction) ?? ([] as string[]),
    tags: recipeTags?.map((row: any) => row.tags?.slug) ?? [],
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Edit recipe</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Update ingredients, steps, or photos anytime.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/recipes/${id}`}
              className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              View recipe
            </Link>
            <Link
              href="/"
              className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Home
            </Link>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{recipe.title}</CardTitle>
            <CardDescription>Changes save to Supabase with RLS enforced.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            <RecipeForm mode="edit" initial={initial} tagOptions={tagOptions ?? []} />
            <div className="border-t border-border pt-6">
              <p className="mb-3 text-sm font-medium text-destructive">
                Danger zone
              </p>
              <DeleteRecipeForm recipeId={recipe.id} />
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
