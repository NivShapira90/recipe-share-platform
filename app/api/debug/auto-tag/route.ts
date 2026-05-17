import { autoTagRecipes } from "@/lib/actions/auto-tag";

export async function GET() {
  try {
    const result = await autoTagRecipes();
    return Response.json(result);
  } catch (error) {
    console.error("Auto-tag error:", error);
    return Response.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
