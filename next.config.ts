import type { NextConfig } from "next";

function supabaseImageRemotePattern(): {
  protocol: "http" | "https";
  hostname: string;
  pathname: string;
} {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) {
    return {
      protocol: "https",
      hostname: "localhost",
      pathname: "/storage/v1/object/public/recipe-images/**",
    };
  }
  try {
    const parsed = new URL(raw);
    return {
      protocol: parsed.protocol === "http:" ? "http" : "https",
      hostname: parsed.hostname,
      pathname: "/storage/v1/object/public/recipe-images/**",
    };
  } catch {
    return {
      protocol: "https",
      hostname: "localhost",
      pathname: "/storage/v1/object/public/recipe-images/**",
    };
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [supabaseImageRemotePattern()],
  },
};

export default nextConfig;
