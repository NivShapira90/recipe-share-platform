"use client";

import Image from "next/image";
import { useActionState, useMemo, useState } from "react";

import {
  createRecipeAction,
  updateRecipeAction,
  type RecipeActionState,
} from "@/lib/actions/recipe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { publicRecipeImageUrl } from "@/lib/supabase/recipe-image";

export interface RecipeFormTagOption {
  id: string;
  slug: string;
  label: string;
}

export interface RecipeFormInitial {
  id: string;
  title: string;
  description: string | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  servings: number | null;
  status: "draft" | "published";
  cover_image_path: string | null;
  ingredients: string[];
  steps: string[];
  tags?: string[];
}

const initialActionState: RecipeActionState = null;

export function RecipeForm({
  mode,
  initial,
  tagOptions = [],
}: {
  mode: "create" | "edit";
  initial?: RecipeFormInitial;
  tagOptions?: RecipeFormTagOption[];
}) {
  const action = mode === "create" ? createRecipeAction : updateRecipeAction;
  const [state, formAction, pending] = useActionState(action, initialActionState);

  const [ingredients, setIngredients] = useState<string[]>(() =>
    initial?.ingredients?.length ? initial.ingredients : [""],
  );
  const [steps, setSteps] = useState<string[]>(() =>
    initial?.steps?.length ? initial.steps : [""],
  );

  // סטייט מקומי להודעת השגיאה של הטאגים
  const [tagError, setTagError] = useState<string | null>(null);

  const ingredientsJson = useMemo(
    () =>
      JSON.stringify(
        ingredients.map((s) => s.trim()).filter((s) => s.length > 0),
      ),
    [ingredients],
  );
  const stepsJson = useMemo(
    () => JSON.stringify(steps.map((s) => s.trim()).filter((s) => s.length > 0)),
    [steps],
  );

  const [selectedTags, setSelectedTags] = useState<string[]>(() =>
    initial?.tags?.length ? initial.tags : [],
  );

  const coverPreviewUrl = publicRecipeImageUrl(initial?.cover_image_path ?? null);

  // פונקציית מעטפת לטופס שמבצעת ולידציה ב-Client ומפעילה את ה-Server Action רק אם הכל תקין
  const handleFormSubmit = (formData: FormData) => {
    if (selectedTags.length === 0) {
      setTagError("You must select at least one tag from the list");
      return;
    }
    setTagError(null);
    
    // מפעיל את ה-Server Action המקורי באופן ידני ותקין
    formAction(formData);
  };

  return (
    <form
      action={handleFormSubmit}
      encType="multipart/form-data"
      className="space-y-8"
    >
      {mode === "edit" && initial ? (
        <input type="hidden" name="recipeId" value={initial.id} />
      ) : null}
      <input type="hidden" name="ingredients" value={ingredientsJson} />
      <input type="hidden" name="steps" value={stepsJson} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            required
            maxLength={120}
            defaultValue={initial?.title ?? ""}
            disabled={pending}
            aria-invalid={state?.error ? true : undefined}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            maxLength={2000}
            rows={3}
            defaultValue={initial?.description ?? ""}
            disabled={pending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="prep_minutes">Prep (minutes)</Label>
          <Input
            id="prep_minutes"
            name="prep_minutes"
            type="number"
            min={0}
            max={1440}
            defaultValue={initial?.prep_minutes ?? ""}
            disabled={pending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cook_minutes">Cook (minutes)</Label>
          <Input
            id="cook_minutes"
            name="cook_minutes"
            type="number"
            min={0}
            max={1440}
            defaultValue={initial?.cook_minutes ?? ""}
            disabled={pending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="servings">Servings</Label>
          <Input
            id="servings"
            name="servings"
            type="number"
            min={1}
            max={500}
            defaultValue={initial?.servings ?? ""}
            disabled={pending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Visibility</Label>
          <select
            id="status"
            name="status"
            defaultValue={initial?.status ?? "draft"}
            disabled={pending}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
          >
            <option value="draft">Draft (only you)</option>
            <option value="published">Published (everyone)</option>
          </select>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label className="text-base">Tags</Label>
          <div className="flex flex-wrap gap-2">
            {tagOptions.length > 0 ? (
              tagOptions.map((tag) => {
                const checked = selectedTags.includes(tag.slug);
                return (
                  <label
                    key={tag.slug}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition ${
                      checked
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-foreground"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="tags"
                      value={tag.slug}
                      checked={checked}
                      disabled={pending}
                      className="sr-only"
                      onChange={() => {
                        setSelectedTags((prev) => {
                          const next = prev.includes(tag.slug)
                            ? prev.filter((value) => value !== tag.slug)
                            : [...prev, tag.slug];
                          
                          // איפוס השגיאה בזמן אמת ברגע שנבחר תג כלשהו
                          if (next.length > 0) setTagError(null);
                          return next;
                        });
                      }}
                    />
                    {tag.label}
                  </label>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">
                No tags are available yet. Create a recipe once tags exist.
              </p>
            )}
          </div>
          
          {/* תצוגת הודעת השגיאה של הטאגים */}
          {tagError ? (
            <p className="mt-1.5 text-sm text-destructive font-medium" role="alert">
              {tagError}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-base">Ingredients</Label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => setIngredients((prev) => [...prev, ""])}
          >
            Add line
          </Button>
        </div>
        <ul className="space-y-2">
          {ingredients.map((line, index) => (
            <li key={index} className="flex gap-2">
              <Input
                value={line}
                onChange={(e) => {
                  const v = e.target.value;
                  setIngredients((prev) => {
                    const next = [...prev];
                    next[index] = v;
                    return next;
                  });
                }}
                placeholder="e.g. 2 cups flour"
                disabled={pending}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending || ingredients.length <= 1}
                onClick={() =>
                  setIngredients((prev) => prev.filter((_, i) => i !== index))
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-base">Steps</Label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => setSteps((prev) => [...prev, ""])}
          >
            Add step
          </Button>
        </div>
        <ol className="space-y-2">
          {steps.map((line, index) => (
            <li key={index} className="flex gap-2">
              <span className="mt-2 w-6 shrink-0 text-right text-xs text-muted-foreground">
                {index + 1}.
              </span>
              <Textarea
                value={line}
                onChange={(e) => {
                  const v = e.target.value;
                  setSteps((prev) => {
                    const next = [...prev];
                    next[index] = v;
                    return next;
                  });
                }}
                placeholder="Describe this step…"
                disabled={pending}
                className="min-h-20 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={pending || steps.length <= 1}
                onClick={() =>
                  setSteps((prev) => prev.filter((_, i) => i !== index))
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-2">
        <Label htmlFor="cover">Cover image</Label>
        <Input
          id="cover"
          name="cover"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={pending}
        />
        <p className="text-xs text-muted-foreground">
          JPEG, PNG, or WebP up to 5&nbsp;MB. Required when publishing (unless
          you already have a cover on this recipe).
        </p>
        {mode === "edit" && coverPreviewUrl ? (
          <div className="relative mt-2 aspect-video w-full max-w-md overflow-hidden rounded-lg border border-border bg-muted">
            <Image
              src={coverPreviewUrl}
              alt="Current cover"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 400px"
            />
          </div>
        ) : null}
      </div>

      {state?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create recipe"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}