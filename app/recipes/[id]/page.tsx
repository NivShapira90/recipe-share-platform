import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import { SaveRecipeForm } from "@/components/recipe/save-recipe-form";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { publicRecipeImageUrl } from "@/lib/supabase/recipe-image";
import { cn } from "@/lib/utils";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: recipe, error: recipeErr } = await supabase
    .from("recipes")
    .select(
      "id, title, description, prep_minutes, cook_minutes, servings, status, cover_image_path, published_at, author_id, recipe_tags(tags(slug,label)), recipe_saves(user_id)",
    )
    .eq("id", id)
    .maybeSingle();

  if (recipeErr || !recipe) notFound();

  const [{ data: ingredientsRows }, { data: stepsRows }, { data: author }] =
    await Promise.all([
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
      supabase
        .from("profiles")
        .select("display_name")
        .eq("id", recipe.author_id)
        .maybeSingle(),
    ]);

  const isOwner = user?.id === recipe.author_id;
  const coverUrl = publicRecipeImageUrl(recipe.cover_image_path);
  const meta: string[] = [];
  if (recipe.prep_minutes != null) meta.push(`${recipe.prep_minutes} min prep`);
  if (recipe.cook_minutes != null) meta.push(`${recipe.cook_minutes} min cook`);
  if (recipe.servings != null) meta.push(`${recipe.servings} servings`);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <article className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            {recipe.status === "draft" ? (
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                Draft — only visible to you
              </p>
            ) : null}
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {recipe.title}
            </h1>
            {recipe.recipe_tags?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {recipe.recipe_tags.map((relation: any) => (
                  <span
                    key={relation.tags?.slug}
                    className="rounded-full border border-border bg-muted px-2 py-1 text-xs uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    {relation.tags?.label}
                  </span>
                ))}
              </div>
            ) : null}
            <p className="mt-2 text-sm text-muted-foreground">
              By {author?.display_name ?? "Chef"}{" "}
              {meta.length > 0 ? ` · ${meta.join(" · ")}` : null}
            </p>
          </div>
          {isOwner ? (
            <Link
              href={`/recipes/${id}/edit`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Edit
            </Link>
          ) : null}
          {!isOwner ? (
            <SaveRecipeForm
              recipeId={id}
              isSaved={(recipe.recipe_saves?.length ?? 0) > 0}
            />
          ) : null}
        </div>

        {coverUrl ? (
          <div className="relative mb-10 aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted">
            <Image
              src={coverUrl}
              alt={recipe.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 48rem"
              priority
            />
          </div>
        ) : null}

        {recipe.description ? (
          <p className="mb-10 text-base leading-relaxed text-muted-foreground">
            {recipe.description}
          </p>
        ) : null}

        <section className="mb-10">
          <h2 className="mb-4 font-heading text-lg font-medium">Ingredients</h2>
          <ul className="list-inside list-disc space-y-2 text-sm text-foreground">
            {ingredientsRows?.map((row) => (
              <li key={row.sort_order}>{row.raw_text}</li>
            ))}
          </ul>
        </section>

        <section className="mb-10">
          <h2 className="mb-4 font-heading text-lg font-medium">Steps</h2>
          <ol className="space-y-4">
            {stepsRows?.map((row) => (
              <li key={row.step_number} className="flex gap-3 text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                  {row.step_number}
                </span>
                <p className="pt-0.5 leading-relaxed text-foreground">
                  {row.instruction}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-wrap gap-3 border-t border-border pt-8">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
            )}
          >
            ← All recipes
          </Link>
        </div>
      </article>
    </div>
  );
}
