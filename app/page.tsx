import Link from "next/link";

import { MilestoneStatus } from "@/components/home/milestone-status";
import { SiteHeader } from "@/components/layout/site-header";
import {
  RecipeCard,
  type RecipeCardRecipe,
} from "@/components/recipe/recipe-card";
import { isSupabaseConfigured } from "@/lib/env/supabase-public";
import { createClient } from "@/lib/supabase/server";

type TagOption = {
  id: string;
  slug: string;
  label: string;
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; maxTime?: string; servings?: string }>;
}) {
  const params = await searchParams;
  const query = typeof params?.q === "string" ? params.q.trim() : "";
  const selectedCategorySlug =
    typeof params?.category === "string" ? params.category : "";
  const maxTimeParam = typeof params?.maxTime === "string" ? params.maxTime : "";
  const minServingsParam = typeof params?.servings === "string" ? params.servings : "";
  const maxTime = maxTimeParam ? Number(maxTimeParam) : undefined;
  const minServings = minServingsParam ? Number(minServingsParam) : undefined;

  let published: RecipeCardRecipe[] = [];
  let availableTags: TagOption[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: tags } = await supabase
      .from("tags")
      .select("id, slug, label")
      .order("label", { ascending: true });

    availableTags = tags ?? [];

    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;

    // Resolve category slug -> tag id, fallback to label match (case-insensitive)
    let selectedCategoryId: string | undefined = undefined;
    if (selectedCategorySlug) {
      const slugMatch = availableTags.find((tag) =>
        (tag.slug ?? "").toLowerCase() === selectedCategorySlug.toLowerCase(),
      );
      if (slugMatch) {
        selectedCategoryId = slugMatch.id;
      } else {
        const labelMatch = availableTags.find((tag) =>
          (tag.label ?? "").toLowerCase() === selectedCategorySlug.toLowerCase(),
        );
        if (labelMatch) selectedCategoryId = labelMatch.id;
      }
    }

    const selectedTagIds = selectedCategoryId ? [selectedCategoryId] : [];

    // If no category was selected or we resolved it successfully, proceed
    if (!selectedCategorySlug || selectedTagIds.length > 0) {
      let recipeQuery = supabase
        .from("recipes")
        .select(
          "id, title, description, cover_image_path, prep_minutes, cook_minutes, servings, author_id, recipe_tags(tags(slug,label))"
          + (user ? ", recipe_saves(user_id)" : ""),
        )
        .eq("status", "published");

      // Apply text search (title OR description)
      if (query) {
        recipeQuery = recipeQuery.or(
          `title.ilike.%${query}%,description.ilike.%${query}%`,
        );
      }

      let shouldRunRecipeQuery = true;

      // Collect candidate recipe ids from category and time filters, then apply intersection
      let candidateIds: string[] | null = null;

      if (selectedTagIds.length > 0) {
        const { data: matchingTags, error: tagFilterError } = await supabase
          .from("recipe_tags")
          .select("recipe_id")
          .in("tag_id", selectedTagIds);

        if (tagFilterError) {
          throw new Error(tagFilterError.message);
        }

        // Debug log
        console.log("DEBUG: selectedTagIds =", selectedTagIds);
        console.log("DEBUG: matchingTags =", matchingTags);
        console.log("DEBUG: availableTags =", availableTags);
        console.log("DEBUG: selectedCategorySlug =", selectedCategorySlug);

        const tagRecipeIds = [...new Set(matchingTags?.map((row) => row.recipe_id) ?? [])];
        if (tagRecipeIds.length === 0) {
          shouldRunRecipeQuery = false;
          published = [];
        } else {
          candidateIds = tagRecipeIds;
        }
      }

      // Max time: either prep_minutes or cook_minutes <= maxTime
      if (shouldRunRecipeQuery && typeof maxTime === "number" && !Number.isNaN(maxTime)) {
        const { data: timeMatches, error: timeError } = await supabase
          .from("recipes")
          .select("id")
          .or(`prep_minutes.lte.${maxTime},cook_minutes.lte.${maxTime}`);

        if (timeError) {
          throw new Error(timeError.message);
        }

        const timeIds = [...new Set(timeMatches?.map((r: any) => r.id) ?? [])];
        if (timeIds.length === 0) {
          shouldRunRecipeQuery = false;
          published = [];
        } else if (candidateIds) {
          candidateIds = candidateIds.filter((id) => timeIds.includes(id));
          if (candidateIds.length === 0) {
            shouldRunRecipeQuery = false;
            published = [];
          }
        } else {
          candidateIds = timeIds;
        }
      }

      // If candidateIds assembled from filters, apply as .in('id', candidateIds)
      if (candidateIds && candidateIds.length > 0) {
        recipeQuery = recipeQuery.in("id", candidateIds);
      }

      // Minimum servings (AND)
      if (typeof minServings === "number" && !Number.isNaN(minServings)) {
        recipeQuery = recipeQuery.gte("servings", minServings);
      }

      if (shouldRunRecipeQuery) {
        const { data, error } = await recipeQuery
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(24);

        const recipeRows = data as Array<any> | null;

        if (!error && recipeRows?.length) {
          const authorIds = [...new Set(recipeRows.map((r) => r.author_id))];
          const { data: authors } = await supabase
            .from("profiles")
            .select("id, display_name")
            .in("id", authorIds);

          const nameById = new Map(
            authors?.map((a) => [a.id, a.display_name as string | null]) ?? [],
          );

          published = recipeRows.map((row) => ({
            id: row.id,
            title: row.title,
            description: row.description,
            cover_image_path: row.cover_image_path,
            prep_minutes: row.prep_minutes,
            cook_minutes: row.cook_minutes,
            servings: row.servings,
            author_display_name: nameById.get(row.author_id) ?? null,
            tags:
              row.recipe_tags?.map((relation: any) => ({
                slug: relation.tags?.slug,
                label: relation.tags?.label,
              })) ?? [],
            is_saved: user ? (row.recipe_saves?.length ?? 0) > 0 : false,
          }));
        }
      }
    }
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-12 px-4 py-12 sm:px-6">
        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Explore recipes
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Browse published recipes with search and tag filters. Pick a few
            categories to narrow the feed and jump into something delicious.
          </p>
        </div>

        <section className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <form id="browse-search" method="get" className="space-y-4">
            {/* search field that preserves current filters */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <label htmlFor="q" className="mb-2 block text-sm font-medium text-foreground">
                  Search recipes
                </label>
                <input
                  id="q"
                  name="q"
                  defaultValue={query}
                  placeholder="Find a recipe by title or description"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/50"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
              >
                Search
              </button>
            </div>

            {/* advanced filters grid */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="category" className="mb-1 block text-sm font-medium text-foreground">Category</label>
                <select
                  id="category"
                  name="category"
                  defaultValue={selectedCategorySlug}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">All</option>
                  {availableTags.map((tag) => (
                    <option key={tag.id} value={tag.slug}>
                      {tag.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="maxTime" className="mb-1 block text-sm font-medium text-foreground">Max prep time (min)</label>
                <input
                  id="maxTime"
                  name="maxTime"
                  type="number"
                  defaultValue={maxTimeParam}
                  min={0}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor="servings" className="mb-1 block text-sm font-medium text-foreground">Min servings</label>
                <input
                  id="servings"
                  name="servings"
                  type="number"
                  defaultValue={minServingsParam}
                  min={1}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-amber-600 px-4 text-sm font-medium text-white transition hover:bg-amber-700"
                >
                  אישור
                </button>
                <Link
                  href={{ pathname: "/", query: { q: query || undefined } }}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-amber-200 bg-white px-4 text-sm font-medium text-amber-700 transition hover:bg-amber-50"
                >
                  איפוס
                </Link>
              </div>
            </div>

            {(query || selectedCategorySlug || maxTimeParam || minServingsParam) && (
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>
                  Showing results for{query ? ` "${query}"` : ""}
                  {selectedCategorySlug ? ` filtered by ${selectedCategorySlug}` : ""}
                  {maxTimeParam ? `, max ${maxTimeParam} min prep/cook` : ""}
                  {minServingsParam ? `, at least ${minServingsParam} servings` : ""}
                </span>
                <Link
                  href="/"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Clear filters
                </Link>
              </div>
            )}
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">Recipes</h2>
            <p className="text-sm text-muted-foreground">Showing up to 24 latest matches.</p>
          </div>

          {published.length > 0 ? (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {published.map((recipe) => (
                <li key={recipe.id}>
                  <RecipeCard recipe={recipe} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {selectedCategorySlug || maxTimeParam || minServingsParam
                ? `No recipes found for those filters.`
                : "No recipes match those filters yet. Try another search term or tag."}
            </p>
          )}
        </section>

        <MilestoneStatus />
      </main>
    </div>
  );
}
