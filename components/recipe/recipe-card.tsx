import Image from "next/image";
import Link from "next/link";

import { publicRecipeImageUrl } from "@/lib/supabase/recipe-image";
export interface RecipeCardRecipe {
  id: string;
  title: string;
  description: string | null;
  cover_image_path: string | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  servings: number | null;
  author_display_name: string | null;
  tags?: { slug: string; label: string }[];
  status?: string;
  is_saved?: boolean;
}

export function RecipeCard({ recipe }: { recipe: RecipeCardRecipe }) {
  const img = publicRecipeImageUrl(recipe.cover_image_path);
  const meta: string[] = [];
  if (recipe.prep_minutes != null) meta.push(`${recipe.prep_minutes}m prep`);
  if (recipe.cook_minutes != null) meta.push(`${recipe.cook_minutes}m cook`);
  if (recipe.servings != null) meta.push(`${recipe.servings} servings`);

  return (
    <div className="group overflow-hidden rounded-[28px] border border-amber-100/80 bg-white shadow-[0_18px_40px_-22px_rgba(245,158,11,0.35)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_-20px_rgba(245,158,11,0.35)]">
      <Link href={`/recipes/${recipe.id}`} className="flex flex-col">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-amber-50 to-amber-100 transition">
          {img ? (
            <Image
              src={img}
              alt={recipe.title}
              fill
              className="object-cover transition duration-500 group-hover:scale-105"
              sizes="(max-width: 768px) 100vw, 33vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-amber-700">
              No photo
            </div>
          )}
          {recipe.status === "draft" ? (
            <span className="absolute left-4 top-4 inline-flex rounded-full bg-amber-600/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white shadow-sm">
              Draft
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div>
            <h2 className="font-heading text-lg font-semibold leading-snug text-slate-900 transition group-hover:text-amber-700">
              {recipe.title}
            </h2>
            {recipe.description ? (
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                {recipe.description}
              </p>
            ) : null}
          </div>
          {recipe.tags?.length ? (
            <div className="flex flex-wrap gap-2">
              {recipe.tags.map((tag) => (
                <span
                  key={tag.slug}
                  className="rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-amber-700"
                >
                  {tag.label}
                </span>
              ))}
            </div>
          ) : null}
          <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {recipe.author_display_name ? <span>By {recipe.author_display_name}</span> : null}
            {meta.length > 0 ? <span>{meta.join(" · ")}</span> : null}
          </div>
        </div>
      </Link>
    </div>
  );
}

