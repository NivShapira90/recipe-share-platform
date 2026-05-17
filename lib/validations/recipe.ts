import { z } from "zod";

const optionalMinutes = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) ? n : null;
}, z.number().int().min(0).max(24 * 60).nullable());

const optionalServings = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) ? n : null;
}, z.number().int().min(1).max(500).nullable());

export const recipeFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((s) => (s === "" ? undefined : s)),
  prep_minutes: optionalMinutes,
  cook_minutes: optionalMinutes,
  servings: optionalServings,
  status: z.enum(["draft", "published"]),
  tags: z
    .array(z.string().trim().min(1).max(50))
    .max(10, "Select at most 10 tags.")
    .optional(),
  ingredients: z
    .array(z.string().trim().min(1).max(500))
    .min(1, "Add at least one ingredient."),
  steps: z
    .array(z.string().trim().min(1).max(4000))
    .min(1, "Add at least one step."),
});

export type RecipeFormInput = z.infer<typeof recipeFormSchema>;
