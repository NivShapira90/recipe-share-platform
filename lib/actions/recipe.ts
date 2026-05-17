"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  RECIPE_IMAGES_BUCKET,
  coverImageMimeToExt,
} from "@/lib/supabase/recipe-image";
import { makeRecipeSlug, slugifyTitle } from "@/lib/utils/recipe-slug";
import { recipeFormSchema } from "@/lib/validations/recipe";

export type RecipeActionState = { error?: string } | null;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function validateCoverFile(
  file: File | undefined | null,
  { required }: { required: boolean },
): string | null {
  if (!file || file.size === 0) {
    return required ? "A cover image is required to publish." : null;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Cover image must be 5 MB or smaller.";
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Cover image must be JPEG, PNG, or WebP.";
  }
  return null;
}

function parseJsonLines(raw: unknown): string[] | null {
  if (typeof raw !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map((x) => String(x));
  } catch {
    return null;
  }
}

function normalizeTagSlugs(rawTags: unknown): string[] {
  const values = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === "string"
    ? [rawTags]
    : [];
  const slugs = values
    .map((value) => String(value).trim())
    .filter((value) => value.length > 0)
    .map((value) => slugifyTitle(value))
    .filter((slug) => slug.length > 0);
  return [...new Set(slugs)];
}

async function resolveRecipeTagIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  slugs: string[],
): Promise<{ tagIds?: string[]; error?: string }> {
  if (slugs.length === 0) return { tagIds: [] };

  const { data: existingTags, error: existingError } = await supabase
    .from("tags")
    .select("id, slug")
    .in("slug", slugs);

  if (existingError) {
    return { error: existingError.message };
  }

  const slugToId = new Map<string, string>(
    (existingTags ?? []).map((tag) => [tag.slug, tag.id]),
  );
  const missingSlugs = slugs.filter((slug) => !slugToId.has(slug));

  if (missingSlugs.length > 0) {
    const insertRows = missingSlugs.map((slug) => ({
      slug,
      label: slug
        .split("-")
        .map((segment) =>
          segment.length > 0
            ? `${segment[0].toUpperCase()}${segment.slice(1)}`
            : "",
        )
        .join(" "),
    }));

    const { error: insertError } = await supabase
      .from("tags")
      .insert(insertRows);

    if (insertError) {
      return { error: insertError.message };
    }

    const { data: newTags, error: newTagsError } = await supabase
      .from("tags")
      .select("id, slug")
      .in("slug", missingSlugs);

    if (newTagsError || !newTags) {
      return { error: newTagsError?.message ?? "Could not resolve tags." };
    }

    newTags.forEach((tag) => slugToId.set(tag.slug, tag.id));
  }

  return {
    tagIds: slugs.map((slug) => slugToId.get(slug)!).filter(Boolean),
  };
}

async function uploadCoverImage(
  userId: string,
  recipeId: string,
  file: File,
): Promise<{ path: string } | { error: string }> {
  const supabase = await createClient();
  const ext = coverImageMimeToExt(file.type);
  const path = `${userId}/${recipeId}/cover-${Date.now()}.${ext}`;
  const buffer = await file.arrayBuffer();
  const { error } = await supabase.storage
    .from(RECIPE_IMAGES_BUCKET)
    .upload(path, buffer, {
    contentType: file.type,
    cacheControl: "3600",
  });
  if (error) return { error: error.message };
  return { path };
}

async function removeStorageObjects(paths: string[]) {
  if (paths.length === 0) return;
  const supabase = await createClient();
  await supabase.storage.from(RECIPE_IMAGES_BUCKET).remove(paths);
}

export async function createRecipeAction(
  _prev: RecipeActionState,
  formData: FormData,
): Promise<RecipeActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const ingredients = parseJsonLines(formData.get("ingredients"));
  const steps = parseJsonLines(formData.get("steps"));
  const tags = normalizeTagSlugs(formData.getAll("tags"));
  if (!ingredients || !steps) {
    return { error: "Invalid ingredients or steps." };
  }

  const parsed = recipeFormSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    prep_minutes: formData.get("prep_minutes"),
    cook_minutes: formData.get("cook_minutes"),
    servings: formData.get("servings"),
    status: formData.get("status"),
    tags,
    ingredients,
    steps,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid recipe." };
  }

  const file = formData.get("cover") as File | null;
  const coverErr = validateCoverFile(file, {
    required: parsed.data.status === "published",
  });
  if (coverErr) return { error: coverErr };

  let recipeId: string | null = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    const slug = makeRecipeSlug(parsed.data.title);
    const { data: row, error: insertErr } = await supabase
      .from("recipes")
      .insert({
        author_id: user.id,
        title: parsed.data.title,
        slug,
        description: parsed.data.description ?? null,
        prep_minutes: parsed.data.prep_minutes,
        cook_minutes: parsed.data.cook_minutes,
        servings: parsed.data.servings,
        status: parsed.data.status,
      })
      .select("id")
      .single();

    if (!insertErr && row) {
      recipeId = row.id;
      break;
    }
    if (insertErr?.code !== "23505") {
      return { error: insertErr?.message ?? "Could not create recipe." };
    }
  }

  if (!recipeId) {
    return { error: "Could not allocate a unique URL slug. Try another title." };
  }

  const ingRows = parsed.data.ingredients.map((raw_text, i) => ({
    recipe_id: recipeId,
    sort_order: i,
    raw_text,
  }));
  const { error: ingErr } = await supabase
    .from("recipe_ingredients")
    .insert(ingRows);
  if (ingErr) {
    await supabase.from("recipes").delete().eq("id", recipeId);
    return { error: ingErr.message };
  }

  const stepRows = parsed.data.steps.map((instruction, i) => ({
    recipe_id: recipeId,
    step_number: i + 1,
    instruction,
  }));
  const { error: stepErr } = await supabase.from("recipe_steps").insert(stepRows);
  if (stepErr) {
    await supabase.from("recipes").delete().eq("id", recipeId);
    return { error: stepErr.message };
  }

  const { tagIds, error: tagResolveError } = await resolveRecipeTagIds(
    supabase,
    parsed.data.tags ?? [],
  );
  if (tagResolveError) {
    await supabase.from("recipes").delete().eq("id", recipeId);
    return { error: tagResolveError };
  }

  if (tagIds?.length) {
    const { error: tagInsertError } = await supabase
      .from("recipe_tags")
      .insert(tagIds.map((tag_id) => ({ recipe_id: recipeId, tag_id })));
    if (tagInsertError) {
      await supabase.from("recipes").delete().eq("id", recipeId);
      return { error: tagInsertError.message };
    }
  }

  if (file && file.size > 0) {
    const up = await uploadCoverImage(user.id, recipeId, file);
    if ("error" in up) {
      await supabase.from("recipes").delete().eq("id", recipeId);
      return { error: up.error };
    }
    const { error: upMetaErr } = await supabase
      .from("recipes")
      .update({ cover_image_path: up.path })
      .eq("id", recipeId);
    if (upMetaErr) {
      await removeStorageObjects([up.path]);
      await supabase.from("recipes").delete().eq("id", recipeId);
      return { error: upMetaErr.message };
    }
  }

  revalidatePath("/");
  revalidatePath(`/recipes/${recipeId}`);
  redirect(`/recipes/${recipeId}`);
}

export async function updateRecipeAction(
  _prev: RecipeActionState,
  formData: FormData,
): Promise<RecipeActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const recipeId = formData.get("recipeId");
  if (typeof recipeId !== "string" || !recipeId) {
    return { error: "Missing recipe id." };
  }

  const { data: existing, error: loadErr } = await supabase
    .from("recipes")
    .select("id, author_id, cover_image_path")
    .eq("id", recipeId)
    .maybeSingle();

  if (loadErr || !existing || existing.author_id !== user.id) {
    return { error: "Recipe not found." };
  }

  const ingredients = parseJsonLines(formData.get("ingredients"));
  const steps = parseJsonLines(formData.get("steps"));
  const tags = normalizeTagSlugs(formData.getAll("tags"));
  if (!ingredients || !steps) {
    return { error: "Invalid ingredients or steps." };
  }

  const parsed = recipeFormSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    prep_minutes: formData.get("prep_minutes"),
    cook_minutes: formData.get("cook_minutes"),
    servings: formData.get("servings"),
    status: formData.get("status"),
    tags,
    ingredients,
    steps,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid recipe." };
  }

  const file = formData.get("cover") as File | null;
  const hasNewCover = Boolean(file && file.size > 0);
  const coverErr = validateCoverFile(hasNewCover ? file : null, {
    required:
      parsed.data.status === "published" && !existing.cover_image_path,
  });
  if (coverErr) return { error: coverErr };

  const { error: updErr } = await supabase
    .from("recipes")
    .update({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      prep_minutes: parsed.data.prep_minutes,
      cook_minutes: parsed.data.cook_minutes,
      servings: parsed.data.servings,
      status: parsed.data.status,
    })
    .eq("id", recipeId);

  if (updErr) return { error: updErr.message };

  const { error: delStepsErr } = await supabase
    .from("recipe_steps")
    .delete()
    .eq("recipe_id", recipeId);
  if (delStepsErr) return { error: delStepsErr.message };

  const { error: delIngErr } = await supabase
    .from("recipe_ingredients")
    .delete()
    .eq("recipe_id", recipeId);
  if (delIngErr) return { error: delIngErr.message };

  const ingRows = parsed.data.ingredients.map((raw_text, i) => ({
    recipe_id: recipeId,
    sort_order: i,
    raw_text,
  }));
  const { error: ingErr } = await supabase
    .from("recipe_ingredients")
    .insert(ingRows);
  if (ingErr) return { error: ingErr.message };

  const stepRows = parsed.data.steps.map((instruction, i) => ({
    recipe_id: recipeId,
    step_number: i + 1,
    instruction,
  }));
  const { error: stepErr } = await supabase.from("recipe_steps").insert(stepRows);
  if (stepErr) return { error: stepErr.message };

  const { tagIds, error: tagResolveError } = await resolveRecipeTagIds(
    supabase,
    parsed.data.tags ?? [],
  );
  if (tagResolveError) return { error: tagResolveError };

  const { error: deleteTagError } = await supabase
    .from("recipe_tags")
    .delete()
    .eq("recipe_id", recipeId);
  if (deleteTagError) return { error: deleteTagError.message };

  if (tagIds?.length) {
    const { error: tagInsertError } = await supabase
      .from("recipe_tags")
      .insert(tagIds.map((tag_id) => ({ recipe_id: recipeId, tag_id })));
    if (tagInsertError) return { error: tagInsertError.message };
  }

  let coverPath = existing.cover_image_path as string | null;

  if (hasNewCover && file) {
    const up = await uploadCoverImage(user.id, recipeId, file);
    if ("error" in up) return { error: up.error };
    const { error: pathErr } = await supabase
      .from("recipes")
      .update({ cover_image_path: up.path })
      .eq("id", recipeId);
    if (pathErr) {
      await removeStorageObjects([up.path]);
      return { error: pathErr.message };
    }
    if (coverPath && coverPath !== up.path) {
      await removeStorageObjects([coverPath]);
    }
    coverPath = up.path;
  }

  revalidatePath("/");
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath(`/recipes/${recipeId}/edit`);
  redirect(`/recipes/${recipeId}`);
}

export async function deleteRecipeAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const recipeId = formData.get("recipeId");
  if (typeof recipeId !== "string" || !recipeId) {
    redirect("/");
  }

  const { data: existing, error: loadErr } = await supabase
    .from("recipes")
    .select("id, author_id, cover_image_path")
    .eq("id", recipeId)
    .maybeSingle();

  if (loadErr || !existing || existing.author_id !== user.id) {
    redirect("/");
  }

  if (existing.cover_image_path) {
    await removeStorageObjects([existing.cover_image_path]);
  }

  const { error: delErr } = await supabase
    .from("recipes")
    .delete()
    .eq("id", recipeId);
  if (delErr) {
    redirect(`/recipes/${recipeId}/edit`);
  }

  revalidatePath("/");
  revalidatePath(`/recipes/${recipeId}`);
  redirect("/");
}

export async function toggleRecipeSaveAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recipeId = formData.get("recipeId");
  if (typeof recipeId !== "string" || !recipeId) {
    redirect("/");
  }

  const { data: existingSave, error: existingError } = await supabase
    .from("recipe_saves")
    .select("recipe_id")
    .eq("user_id", user.id)
    .eq("recipe_id", recipeId)
    .maybeSingle();

  if (existingError) {
    redirect("/");
  }

  if (existingSave) {
    const { error: deleteErr } = await supabase
      .from("recipe_saves")
      .delete()
      .eq("user_id", user.id)
      .eq("recipe_id", recipeId);
    if (deleteErr) {
      throw new Error(deleteErr.message);
    }
  } else {
    const { error: insertErr } = await supabase.from("recipe_saves").insert({
      user_id: user.id,
      recipe_id: recipeId,
    });
    if (insertErr) {
      throw new Error(insertErr.message);
    }
  }

  revalidatePath("/");
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/profile");
}
