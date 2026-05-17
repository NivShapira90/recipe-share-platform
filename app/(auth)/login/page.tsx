import Link from "next/link";

import { LoginForm } from "@/components/auth/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { safeNextPath } from "@/lib/routes/auth-guards";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error: queryError } = await searchParams;
  const nextPath = safeNextPath(next, "/");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>
          Welcome back. Use the email and password for your RecipeShare account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {queryError === "auth_callback" ? (
          <p className="text-sm text-destructive" role="alert">
            Something went wrong confirming your email. Try signing in, or
            request a new confirmation link from Supabase.
          </p>
        ) : null}
        <LoginForm nextPath={nextPath} />
        <p className="text-center text-sm text-muted-foreground">
          No account?{" "}
          <Link
            href="/signup"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Create one
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
