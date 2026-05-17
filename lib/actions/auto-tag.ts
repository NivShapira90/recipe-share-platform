import { createClient } from "@/lib/supabase/server";

const tagKeywords: Record<string, string[]> = {
  vegan: [
    "vegan",
    "plant-based",
    "no animal",
    "no dairy",
    "no eggs",
    "טבעוני", // Hebrew: vegan
    "צמחוני", // Hebrew: vegan
    "טוקסו", // tofu (common vegan ingredient)
  ],
  vegetarian: [
    "vegetarian",
    "no meat",
    "no fish",
    "ירקות", // Hebrew: vegetables
  ],
  breakfast: [
    "breakfast",
    "brunch",
    "morning",
    "toast",
    "cereal",
    "oatmeal",
    "בוקר", // Hebrew: morning
  ],
  dessert: [
    "dessert",
    "cake",
    "pie",
    "cookie",
    "chocolate",
    "sweet",
    "sugar",
    "עוגה", // Hebrew: cake
    "שוקולד", // Hebrew: chocolate
  ],
  dinner: ["dinner", "main course", "entree", "ערב", "עיקרית"], // Hebrew: evening, main
  "gluten-free": ["gluten-free", "gluten free", "gf", "ללא גלוטן"],
  quick: [
    "quick",
    "easy",
    "fast",
    "15 min",
    "20 min",
    "30 min",
    "מהיר", // Hebrew: quick
    "קל", // Hebrew: easy
  ],
};

/**
 * Auto-tags recipes based on keywords in title and description.
 * Run this once to populate recipe_tags for existing recipes.
 */
export async function autoTagRecipes() {
  const supabase = await createClient();

  // Get all tags
  const { data: tags, error: tagsError } = await supabase
    .from("tags")
    .select("id, slug, label");

  if (tagsError) {
    throw new Error(`Failed to fetch tags: ${tagsError.message}`);
  }

  // Get all recipes
  const { data: recipes, error: recipesError } = await supabase
    .from("recipes")
    .select("id, title, description");

  if (recipesError) {
    throw new Error(`Failed to fetch recipes: ${recipesError.message}`);
  }

  if (!recipes || recipes.length === 0) {
    return { success: true, tagged: 0, message: "No recipes to tag" };
  }

  let taggedCount = 0;
  const tagIdBySlug = new Map(tags?.map((t: any) => [t.slug, t.id]) ?? []);

  // For each recipe, determine matching tags
  for (const recipe of recipes) {
    const text = `${recipe.title} ${recipe.description}`.toLowerCase();
    const matchingSlugs = new Set<string>();

    console.log(`Recipe: "${recipe.title}" | Full text: "${text.substring(0, 100)}..."`);

    // Check keywords for each tag
    for (const [slug, keywords] of Object.entries(tagKeywords)) {
      const matchedKeywords = keywords.filter((kw) =>
        text.includes(kw.toLowerCase())
      );
      if (matchedKeywords.length > 0) {
        console.log(`  ✓ Matched ${slug}: ${matchedKeywords.join(", ")}`);
        matchingSlugs.add(slug);
      }
    }

    // Insert recipe_tags for matched slugs
    if (matchingSlugs.size > 0) {
      const tagsToInsert = Array.from(matchingSlugs)
        .map((slug) => ({
          recipe_id: recipe.id,
          tag_id: tagIdBySlug.get(slug),
        }))
        .filter((t) => t.tag_id);

      if (tagsToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from("recipe_tags")
          .insert(tagsToInsert);

        if (insertError) {
          console.error(`Failed to tag recipe ${recipe.id}:`, insertError);
        } else {
          console.log(`  → Tagged with ${tagsToInsert.length} tags`);
          taggedCount += tagsToInsert.length;
        }
      }
    }
  }

  return {
    success: true,
    tagged: taggedCount,
    message: `Tagged ${taggedCount} recipe-tag relationships`,
  };
}
