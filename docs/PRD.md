# Product Requirements Document (PRD)

## Recipe Sharing Platform — Next.js + Supabase

**Document purpose:** Single source of truth for scope, architecture, data model, and an execution order you can follow as a solo developer or small team.

**Stack assumption:** Next.js (App Router), Supabase (Postgres + Auth + Storage), Tailwind CSS, TypeScript.

---

## 1. Product overview

### 1.1 Vision

A web app where home cooks can publish recipes with rich media, discover others’ recipes via search and filters, and engage through saves, likes, and (preferred) comments and ratings.

### 1.2 Goals

- Low friction signup and recipe publishing.
- Fast browse/search with clear category and diet filters.
- Trust and safety via auth, RLS, and validated inputs.
- Reasonable performance on mobile (image optimization, pagination).

### 1.3 Non-goals (initial release)

- Native mobile apps.
- Real-time collaborative editing.
- Payments, subscriptions, or ads.
- Public API for third parties (can be a later phase).

### 1.4 Success criteria (MVP)

- User can sign up, log in, log out.
- User can create a recipe with title, ingredients, steps, and at least one image.
- Anyone (or logged-in users only—your choice; see §6) can browse and search.
- Filters by category/tags work.
- User profile shows their recipes and saved items.
- Like/save works without data leaks between users.
- Optional: comments and star ratings visible and attributed.

---

## 2. Users and primary flows

### 2.1 Personas

- **Creator:** publishes recipes, cares about photos and clear steps.
- **Explorer:** searches, filters, saves favorites.
- **Guest (optional):** read-only browse if you allow it; otherwise all routes require auth.

### 2.2 Core user stories

- As a user, I want to register and sign in so my content is tied to my account.
- As a user, I want to upload a recipe with images so it looks appealing and trustworthy.
- As a user, I want to search by title/ingredient and filter by diet/category.
- As a user, I want to save or like recipes to find them later.
- As a user, I want a profile that lists what I created and saved.
- *(Preferred)* As a user, I want to rate and comment so the community can give feedback.

---

## 3. Core features (detailed)

### 3.1 Authentication

**Requirements**

- Email + password (Supabase Auth default).
- Sign up, login, logout, password reset (email link).
- Session persistence in the browser; secure server-side usage in Next.js.

**Implementation notes (Supabase)**

- Use `@supabase/ssr` for cookie-based sessions compatible with App Router (server components, route handlers, middleware).
- Middleware: refresh session, protect `/upload`, `/profile`, etc.
- Optional later: OAuth (Google) — same Supabase Auth, extra provider config.

### 3.2 Recipe upload

**Fields (MVP)**

- Title (required, max length)
- Description/summary (optional)
- Prep time, cook time, servings (optional numbers)
- Ingredients: ordered list (text + optional quantity/unit)
- Steps: ordered numbered steps (text)
- Images: one or more; first image = cover
- Categories/tags: e.g. vegan, dessert, quick meal (many-to-many via tags)

**Behavior**

- Draft vs published (recommended): allow saving drafts before public visibility.
- Validation: Zod on client + server (never trust client only).

### 3.3 Browse and search

- Grid/list of recipe cards: cover image, title, quick metadata, like/save counts (optional denormalized or aggregated).
- Search: full-text on title + description + ingredient lines (Postgres `tsvector` or `ilike` for MVP; upgrade to FTS later).
- Sort: newest, most liked, highest rated (if ratings exist).

### 3.4 Filter by categories

- Predefined taxonomy: categories (course type) + tags (diet, time, cuisine).
- UI: multi-select chips; URL query params for shareable filtered views (`?tag=vegan&tag=quick`).

### 3.5 User profiles

- Public profile: display name, avatar, bio, list of published recipes.
- Private section (owner only): drafts, saved recipes, account settings link.

### 3.6 Like / save

- **Like:** lightweight engagement; one like per user per recipe (unique constraint).
- **Save (bookmark):** same pattern, different table or a single `recipe_interactions` table with a `type` enum — see §5.

### 3.7 Comments and ratings (preferred)

- **Rating:** 1–5 stars, one rating per user per recipe (upsert). Show average + count on recipe card/detail.
- **Comments:** threaded optional for V2; MVP = flat comments with `created_at`, soft delete or “hidden” for moderation.

---

## 4. Tech stack

### 4.1 Frontend

| Layer | Choice | Rationale |
|--------|--------|-----------|
| Framework | Next.js App Router | RSC, layouts, streaming, route handlers |
| Language | TypeScript | Safer refactors, shared types with API |
| Styling | Tailwind CSS | Fast UI, consistent spacing/typography |
| Components | shadcn/ui + Radix | Accessible primitives, copy-paste ownership |
| Forms | React Hook Form + Zod | Validation aligned with server |
| Icons | lucide-react | Common pairing with shadcn |

### 4.2 Backend (Supabase)

- **Postgres:** relational data, full-text search later.
- **Auth:** email/password (+ optional OAuth).
- **Storage:** recipe images in a private or public bucket (see §6).
- **RLS:** mandatory for every user-owned table.

### 4.3 Image storage

- **Supabase Storage** bucket e.g. `recipe-images`.
- Upload path pattern: `{user_id}/{recipe_id}/{uuid}.webp` (or original ext).
- **Next.js `next/image`** with remote patterns for your Supabase project public URL (if public bucket) or signed URLs for private bucket.
- **Client upload:** use Supabase client with RLS policies on `storage.objects`, or upload via signed URL from a Route Handler for tighter control.

### 4.4 Additional libraries (recommended)

- `@supabase/supabase-js` + `@supabase/ssr`
- `date-fns` or native `Intl` for dates
- **TanStack Query (React Query)** for client-side cache of profile/saved lists (optional but helpful on interactive pages)
- **nuqs** (optional) for URL state sync with filters
- **Vercel** for hosting (fits Next.js); env vars for Supabase URL + anon key + (server-only) service role key if needed for admin scripts only — never expose service role to the browser

---

## 5. Database design (Supabase / Postgres)

Supabase already has **`auth.users`**. Link app profiles with **`profiles.id` = `auth.users.id`** (UUID).

### 5.1 Entity list

**`profiles`**

- `id` (PK, FK → `auth.users.id`)
- `display_name` (text)
- `avatar_url` (text, nullable)
- `bio` (text, nullable)
- `created_at`, `updated_at`

**`recipes`**

- `id` (uuid, PK, default `gen_random_uuid()`)
- `author_id` (FK → `profiles.id`)
- `title` (text)
- `slug` (text, unique per author or globally — recommend unique globally with suffix)
- `description` (text, nullable)
- `prep_minutes`, `cook_minutes`, `servings` (int, nullable)
- `status` (`draft` | `published`)
- `cover_image_path` (text, nullable — Storage path)
- `created_at`, `updated_at`, `published_at` (nullable)

**`recipe_ingredients`**

- `id` (uuid, PK)
- `recipe_id` (FK → `recipes.id`, on delete cascade)
- `sort_order` (int)
- `raw_text` (text) — e.g. “2 cups flour”
- Optional: `quantity`, `unit`, `ingredient_name` if you want structured data later

**`recipe_steps`**

- `id` (uuid, PK)
- `recipe_id` (FK, cascade)
- `step_number` (int)
- `instruction` (text)

**`tags`** (controlled vocabulary)

- `id` (uuid, PK)
- `slug` (text, unique)
- `label` (text)
- `kind` (`diet` | `course` | `time` | `cuisine` | …)

**`recipe_tags`**

- `recipe_id` (FK)
- `tag_id` (FK)
- PK `(recipe_id, tag_id)`

**`recipe_likes`**

- `user_id` (FK → `profiles.id`)
- `recipe_id` (FK)
- `created_at`
- PK `(user_id, recipe_id)`

**`recipe_saves`** (bookmarks)

- Same shape as likes, or merge into `recipe_interactions (user_id, recipe_id, type)`.

**`recipe_ratings`**

- `user_id`, `recipe_id`
- `rating` (smallint, check 1–5)
- `created_at`, `updated_at`
- PK `(user_id, recipe_id)` + unique constraint

**`comments`**

- `id` (uuid, PK)
- `recipe_id` (FK)
- `author_id` (FK → `profiles.id`)
- `body` (text)
- `created_at`
- `deleted_at` (nullable) for soft delete

### 5.2 Relationships (summary)

- `profiles` 1 — * `recipes` (author)
- `recipes` 1 — * `recipe_ingredients`, `recipe_steps`, `comments`, `recipe_ratings`, `recipe_likes`, `recipe_saves`
- `recipes` * — * `tags` via `recipe_tags`

### 5.3 Indexes (MVP)

- `recipes (author_id, status, published_at desc)`
- `recipes` GIN or GiST later for FTS; interim: `title` + `description` btree + `ilike` with limits
- `recipe_tags (tag_id, recipe_id)` for filter queries
- Partial index: `where status = 'published'` for public lists

### 5.4 Row Level Security (high level)

- **`profiles`:** users can read all public fields; update only own row.
- **`recipes`:** 
  - `select`: published for everyone OR author always sees own (including drafts).
  - `insert/update/delete`: only `author_id = auth.uid()`.
- **`recipe_*` children:** inherit via join to recipe author or `recipe_id` in policy using `exists (select 1 from recipes r where r.id = recipe_id and r.author_id = auth.uid())`.
- **`recipe_likes` / `recipe_saves` / `ratings` / `comments`:** insert where authenticated; users can delete/update only own rows (comments: own author_id).
- **Storage policies:** allow upload to folder prefix matching `auth.uid()`; public read if using public bucket + path rules.

---

## 6. Security and privacy considerations

- **Never expose** the Supabase **service role** key to the client.
- **Validate** all writes with Zod in Server Actions or Route Handlers.
- **Sanitize** comment HTML (store plain text; render escaped).
- **Rate limiting:** consider Vercel middleware / Upstash Redis for comment/login endpoints if abused.
- **CORS / redirect URLs:** configure Supabase Auth redirect URLs for production domain.
- **Leaked drafts:** RLS must block non-authors from `status = draft`.
- **Image abuse:** max file size, allowed MIME types, virus scanning optional later.
- **Slug enumeration:** acceptable for public recipes; use UUID in URL if you need obscurity (`/recipe/[id]`).

---

## 7. Step-by-step implementation plan

### Phase 0 — Project setup

1. `create-next-app` with App Router, TypeScript, Tailwind, ESLint.
2. Add shadcn/ui init; set base font and theme.
3. Folder structure (see §8).
4. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, server-only secrets as needed.

### Phase 1 — Supabase integration

1. Create Supabase project; enable Auth (email).
2. Run SQL migrations (tables above) in Supabase SQL editor or migration tool.
3. Enable RLS on all tables; write policies iteratively and test with two test users.
4. Create Storage bucket + policies.
5. Add Supabase clients: `lib/supabase/server.ts`, `client.ts`, `middleware.ts` per official SSR guide.

### Phase 2 — Authentication flow

1. Build `/login`, `/signup`, `/logout` using Server Actions or route handlers.
2. Middleware: protect creator routes.
3. `profiles` row creation: trigger on `auth.users` insert (`on auth.user created` → insert profile) or handle on first login.

### Phase 3 — Core pages

1. **Home (`/`):** published recipes, pagination, empty states.
2. **Recipe detail (`/recipe/[slug]` or `[id]`):** metadata, ingredients, steps, gallery, author card, like/save/rate/comment.
3. **Upload / edit (`/recipes/new`, `/recipes/[id]/edit`):** multi-step form, image upload to Storage, save draft, publish.
4. **Browse (`/explore`):** search + tag filters synced to URL.
5. **Profile (`/u/[username]` or `/profile/[id]`):** public recipes; owner sees drafts + saved.

### Phase 4 — Data fetching strategy

- **Server Components first:** list pages and recipe detail fetch on server with Supabase server client (no flash of empty content).
- **Mutations:** Server Actions for create/update recipe, toggle like/save, add comment (revalidatePath / revalidateTag).
- **Client where needed:** optimistic like button, image upload progress — small client islands.
- **Caching:** Next.js `fetch` caching less relevant with Supabase JS; use `revalidatePath` after mutations or tag-based revalidation if you wrap data helpers.

### Phase 5 — Polish

- Loading UI (`loading.tsx`), error boundaries, toast notifications.
- SEO: metadata API, `opengraph-image` for recipe pages.
- Accessibility: form labels, keyboard nav, focus states.

### Phase 6 — Deployment

1. Deploy to Vercel; set env vars.
2. Supabase: production Auth URLs, SMTP for auth emails if custom.
3. Smoke test RLS with real two-user accounts.
4. Optional: Supabase branching / staging project for safe migrations.

---

## 8. Best practices: folder structure (scalable)

Example layout you can grow into:

```text
src/
  app/
    (marketing)/          # public landing if needed
    (auth)/login/...
    (main)/explore/...
    recipe/[slug]/...
    profile/[id]/...
    api/                    # route handlers if needed (webhooks, signed uploads)
  components/
    ui/                     # shadcn
    recipe/
    layout/
  lib/
    supabase/
    validations/            # zod schemas
    actions/                # server actions (recipes, auth helpers)
  types/
    database.types.ts       # generated from Supabase CLI
```

**Note:** This repo uses the root `app/` directory with `@/*` → project root (not `src/`). Either layout is fine; keep imports consistent.

**Conventions**

- Co-locate feature components under `components/recipe/`.
- One Zod schema per domain (`recipeSchema`, `commentSchema`).
- Generate types: `supabase gen types typescript` and commit `database.types.ts`.

---

## 9. Performance optimizations

- **Pagination:** cursor or offset for first version; avoid loading 1000 recipes.
- **Images:** compress on upload (optional Sharp in Route Handler); serve via `next/image`.
- **Denormalization (optional):** `likes_count`, `avg_rating`, `ratings_count` on `recipes` updated via triggers or periodic job to speed cards.
- **Select only needed columns** in list queries.
- **Suspense** boundaries for slow sections (comments list).

---

## 10. Milestones and ordering (checklist)

| Milestone | Deliverable |
|-----------|-------------|
| M1 | Next.js + Tailwind + shadcn + Supabase wired with SSR (Next.js 16: use root `proxy.ts` for session refresh; older guides may still say `middleware.ts`) |
| M2 | Auth + profiles + middleware |
| M3 | Recipes CRUD + Storage images + RLS |
| M4 | Explore + search + tag filters |
| M5 | Likes + saves |
| M6 | Ratings + comments |
| M7 | Deploy + harden RLS + SEO |

---

## 11. Open decisions (record your choice in the PRD appendix)

1. **Public vs auth-only browse:** MVP often allows public read of published recipes for growth.
2. **Slug vs UUID in URLs:** slugs are nicer; need uniqueness strategy.
3. **Moderation:** report button V2; soft-delete comments MVP.
4. **Tags:** seed `tags` table with initial rows vs admin UI.

---

## Appendix: Environment variables

| Variable | Scope | Purpose |
|----------|--------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Client + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + server | Public anon key (RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only (optional) | Admin scripts; never bundle to client |

This PRD is written so you can execute **Phase 0 → Phase 1** in order: once Supabase schema and RLS are correct, the UI work stays straightforward.
