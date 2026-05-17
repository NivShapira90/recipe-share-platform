import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleRecipeSaveAction } from "@/lib/actions/recipe";

export function SaveRecipeForm({
  recipeId,
  isSaved,
}: {
  recipeId: string;
  isSaved: boolean;
}) {
  return (
    <form action={toggleRecipeSaveAction} className="inline-flex w-full">
      <input type="hidden" name="recipeId" value={recipeId} />
      <Button
        type="submit"
        variant={isSaved ? "secondary" : "default"}
        size="sm"
        className="w-full gap-2"
      >
        <Heart className={isSaved ? "text-rose-500" : "text-slate-900"} />
        {isSaved ? "Saved" : "Add to Favorites"}
      </Button>
    </form>
  );
}
