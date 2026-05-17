import { randomBytes } from "node:crypto";

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "recipe";
}

/** URL-safe unique slug for `recipes.slug` (DB unique constraint). */
export function makeRecipeSlug(title: string): string {
  const suffix = randomBytes(4).toString("hex");
  return `${slugifyTitle(title)}-${suffix}`;
}
