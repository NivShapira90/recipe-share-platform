"use client";

import { deleteRecipeAction } from "@/lib/actions/recipe";
import { Button } from "@/components/ui/button";

export function DeleteRecipeForm({ recipeId }: { recipeId: string }) {
  return (
    <form
      action={deleteRecipeAction}
      onSubmit={(e) => {
        if (
          !window.confirm(
            "Delete this recipe permanently? This cannot be undone.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="recipeId" value={recipeId} />
      <Button type="submit" variant="destructive" size="sm">
        Delete recipe
      </Button>
    </form>
  );
}
