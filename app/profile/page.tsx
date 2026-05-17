import Link from "next/link";
import { redirect } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DeleteRecipeForm } from "@/components/recipe/delete-recipe-form";
import { RecipeCard } from "@/components/recipe/recipe-card";
import { SiteHeader } from "@/components/layout/site-header";
import { ensureProfileRow } from "@/lib/data/profile";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams?: { tab?: string };
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  await ensureProfileRow(user);

  const [{ data: profile, error: profileError }, { data: recipes, error: recipesError }, { data: savedRows, error: savedError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, bio, avatar_url, created_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("recipes")
        .select(
          "id, title, description, cover_image_path, prep_minutes, cook_minutes, servings, status",
        )
        .eq("author_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("recipe_saves")
        .select(
          "recipe_id, recipes(id, title, description, cover_image_path, prep_minutes, cook_minutes, servings, author_id, recipe_tags(tags(slug,label)))",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const savedItems = savedRows as Array<any> | null;

  const savedRecipes =
    savedItems?.length && savedItems.every((row) => row.recipes)
      ? await (async () => {
          const authorIds = [
            ...new Set(
              savedItems
                .map((row) => row.recipes?.author_id)
                .filter((id): id is string => typeof id === "string"),
            ),
          ];
          const { data: authors } = await supabase
            .from("profiles")
            .select("id, display_name")
            .in("id", authorIds);

          const nameById = new Map(
            authors?.map((a) => [a.id, a.display_name as string | null]) ?? [],
          );

          return savedItems.map((row) => ({
            id: row.recipes.id,
            title: row.recipes.title,
            description: row.recipes.description,
            cover_image_path: row.recipes.cover_image_path,
            prep_minutes: row.recipes.prep_minutes,
            cook_minutes: row.recipes.cook_minutes,
            servings: row.recipes.servings,
            author_display_name: nameById.get(row.recipes.author_id) ?? null,
            tags:
              row.recipes.recipe_tags?.map((relation: any) => ({
                slug: relation.tags?.slug,
                label: relation.tags?.label,
              })) ?? [],
            is_saved: true,
          }));
        })()
      : [];

  if (profileError) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
          <p className="text-sm text-destructive" role="alert">
            Could not load profile: {profileError.message}. If you have not run the
            database migration, apply{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              supabase/migrations/20250509120000_profiles.sql
            </code>{" "}
            in the Supabase SQL editor.
          </p>
        </main>
      </div>
    );
  }

  const myRecipes =
    recipes?.map((recipe: any) => ({
      ...recipe,
      author_display_name: profile?.display_name ?? null,
      tags: recipe.tags ?? [],
    })) ?? [];

  const activeTab = searchParams?.tab === "saved" ? "saved" : "my-recipes";
  const stats = {
    created: myRecipes.length,
    saved: savedRecipes.length,
    memberSince: profile?.created_at
      ? new Date(profile.created_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "—",
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-amber-600">
            Dashboard
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Hello, {profile?.display_name ?? "Chef"}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-600">
            This is your personal recipe dashboard. Track your creations, manage drafts, and browse saved favorites.
          </p>
        </div>

        <section className="overflow-hidden rounded-[32px] border border-amber-100/80 bg-gradient-to-br from-amber-50/70 via-white to-amber-100/70 p-6 shadow-[0_24px_60px_-32px_rgba(245,158,11,0.35)]">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="grid h-20 w-20 place-items-center rounded-3xl bg-amber-200 text-3xl font-semibold text-amber-950 shadow-inner">
                  {profile?.display_name
                    ? profile.display_name.charAt(0).toUpperCase()
                    : user.email
                    ? user.email.charAt(0).toUpperCase()
                    : "C"}
                </div>
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-amber-600">
                    Welcome back
                  </p>
                  <p className="text-2xl font-semibold tracking-tight text-slate-900">
                    {profile?.display_name ?? user.email}
                  </p>
                  <p className="text-sm text-slate-600">{user.email}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-3xl bg-white/90 p-4 shadow-sm ring-1 ring-amber-100">
                  <p className="text-xs uppercase tracking-[0.24em] text-amber-600">Recipes created</p>
                  <p className="mt-3 text-2xl font-semibold text-slate-900">{stats.created}</p>
                </div>
                <div className="rounded-3xl bg-white/90 p-4 shadow-sm ring-1 ring-amber-100">
                  <p className="text-xs uppercase tracking-[0.24em] text-amber-600">Recipes saved</p>
                  <p className="mt-3 text-2xl font-semibold text-slate-900">{stats.saved}</p>
                </div>
                <div className="rounded-3xl bg-white/90 p-4 shadow-sm ring-1 ring-amber-100">
                  <p className="text-xs uppercase tracking-[0.24em] text-amber-600">Member since</p>
                  <p className="mt-3 text-2xl font-semibold text-slate-900">{stats.memberSince}</p>
                </div>
              </div>
            </div>
            <div className="rounded-[26px] border border-amber-200/80 bg-slate-950/5 p-5 shadow-sm">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-700">
                Quick actions
              </p>
              <div className="mt-4 space-y-3">
                <Link
                  href="/recipes/new"
                  className="block rounded-2xl bg-amber-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-amber-700"
                >
                  Create a new recipe
                </Link>
                <Link
                  href="/"
                  className="block rounded-2xl border border-amber-200 bg-white px-4 py-3 text-sm font-medium text-amber-700 transition hover:bg-amber-50"
                >
                  Browse recipes
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3 rounded-full bg-amber-50/80 p-2 shadow-sm ring-1 ring-amber-100">
          <Link
            href="/profile?tab=my-recipes"
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === "my-recipes"
                ? "bg-amber-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            My Recipes
          </Link>
          <Link
            href="/profile?tab=saved"
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === "saved"
                ? "bg-amber-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            Saved Recipes
          </Link>
        </div>

        {activeTab === "my-recipes" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">My recipes</h2>
                <p className="text-sm text-slate-600">
                  Recipes you created, including drafts and published items.
                </p>
              </div>
            </div>

            {recipesError ? (
              <p className="text-sm text-rose-600">Could not load your recipes: {recipesError.message}</p>
            ) : null}

            {myRecipes.length ? (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {myRecipes.map((recipe) => (
                  <li key={recipe.id} className="space-y-3">
                    <RecipeCard recipe={recipe} />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-amber-100 bg-amber-50 px-2 py-1 text-xs uppercase tracking-[0.16em] text-amber-700">
                        {recipe.status}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/recipes/${recipe.id}/edit`}
                          className="inline-flex h-9 items-center justify-center rounded-lg border border-amber-100 bg-white px-3 text-sm font-medium text-slate-900 transition hover:bg-amber-50"
                        >
                          Edit
                        </Link>
                        <DeleteRecipeForm recipeId={recipe.id} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-[28px] border border-amber-100 bg-white p-8 text-sm text-slate-600 shadow-sm">
                <p className="mb-3 text-slate-900">You have not created any recipes yet.</p>
                <Link
                  href="/recipes/new"
                  className="font-medium text-amber-700 underline-offset-4 hover:underline"
                >
                  Create your first recipe
                </Link>
                .
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Saved recipes</h2>
              <p className="text-sm text-slate-600">
                Recipes you have favorited for easy access later.
              </p>
            </div>

            {savedError ? (
              <p className="text-sm text-rose-600">Could not load your saved recipes: {savedError.message}</p>
            ) : null}

            {savedRecipes.length ? (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {savedRecipes.map((recipe) => (
                  <li key={recipe.id}>
                    <RecipeCard recipe={recipe} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-[28px] border border-amber-100 bg-white p-8 text-sm text-slate-600 shadow-sm">
                <p className="mb-3 text-slate-900">You have not saved any recipes yet.</p>
                <p>Visit a recipe and tap "Add to Favorites" to save it here.</p>
              </div>
            )}
          </section>
        )}

        <p className="text-sm text-slate-600">
          <Link href="/" className="font-medium text-amber-700 underline-offset-4 hover:underline">
            ← Back to home
          </Link>
        </p>
      </main>
    </div>
  );
}


