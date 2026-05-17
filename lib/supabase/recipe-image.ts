import { getSupabasePublicConfig } from "@/lib/env/supabase-public";

const BUCKET = "recipe-images";

/** Public URL for an object path inside `recipe-images` (public bucket). */
export function publicRecipeImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const { url } = getSupabasePublicConfig();
  if (!url) return null;
  const base = url.replace(/\/$/, "");
  const encoded = path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${base}/storage/v1/object/public/${BUCKET}/${encoded}`;
}

export function coverImageMimeToExt(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "bin";
}

export { BUCKET as RECIPE_IMAGES_BUCKET };
