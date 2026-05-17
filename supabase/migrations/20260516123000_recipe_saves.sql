-- Saved recipes (favorites) for authenticated users.
-- Apply this migration after the existing recipes migration.

create table if not exists public.recipe_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint recipe_saves_pkey primary key (user_id, recipe_id)
);

create index if not exists recipe_saves_recipe_idx
  on public.recipe_saves (recipe_id, user_id);

alter table public.recipe_saves enable row level security;

-- תיקון שורה 16: הסרת if not exists
create policy "recipe_saves_select"
  on public.recipe_saves
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- תיקון שורה 22: הסרת if not exists
create policy "recipe_saves_insert"
  on public.recipe_saves
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- תיקון שורה 28: הסרת if not exists
create policy "recipe_saves_delete"
  on public.recipe_saves
  for delete
  to authenticated
  using (user_id = (select auth.uid()));