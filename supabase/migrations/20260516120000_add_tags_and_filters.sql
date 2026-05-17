-- Tags and recipe-tag relationship for explore filters.
-- Run this migration after the existing recipes migration.

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.recipe_tags (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (recipe_id, tag_id)
);

alter table public.tags enable row level security;
alter table public.recipe_tags enable row level security;

create policy if not exists "tags_select" on public.tags
  for select
  to authenticated, anon
  using (true);

create policy if not exists "tags_insert" on public.tags
  for insert
  to authenticated
  with check (true);

create policy if not exists "recipe_tags_select" on public.recipe_tags
  for select
  to authenticated, anon
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and (
          r.status = 'published'
          or r.author_id = (select auth.uid())
        )
    )
  );

create policy if not exists "recipe_tags_insert" on public.recipe_tags
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy if not exists "recipe_tags_delete" on public.recipe_tags
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy if not exists "recipe_tags_update" on public.recipe_tags
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and r.author_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

insert into public.tags (slug, label)
values
  ('vegan', 'Vegan'),
  ('vegetarian', 'Vegetarian'),
  ('gluten-free', 'Gluten free'),
  ('dessert', 'Dessert'),
  ('quick', 'Quick'),
  ('breakfast', 'Breakfast'),
  ('dinner', 'Dinner')
on conflict (slug) do nothing;
