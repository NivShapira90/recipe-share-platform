-- Recipes, ingredients, steps, and public storage for cover images.
-- Apply after profiles migration.

do $$
begin
  create type public.recipe_status as enum ('draft', 'published');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  slug text not null,
  description text,
  prep_minutes integer check (prep_minutes is null or prep_minutes >= 0),
  cook_minutes integer check (cook_minutes is null or cook_minutes >= 0),
  servings integer check (servings is null or servings > 0),
  status public.recipe_status not null default 'draft',
  cover_image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint recipes_slug_unique unique (slug),
  constraint recipes_title_len check (char_length(title) between 1 and 200)
);

create index if not exists recipes_author_status_idx
  on public.recipes (author_id, status);

create index if not exists recipes_published_idx
  on public.recipes (status, published_at desc nulls last)
  where status = 'published';

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  sort_order integer not null,
  raw_text text not null,
  constraint recipe_ingredients_sort_nonneg check (sort_order >= 0),
  constraint recipe_ingredients_text_len check (char_length(raw_text) between 1 and 500)
);

create index if not exists recipe_ingredients_recipe_idx
  on public.recipe_ingredients (recipe_id, sort_order);

create table if not exists public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  step_number integer not null,
  instruction text not null,
  constraint recipe_steps_step_positive check (step_number > 0),
  constraint recipe_steps_instruction_len check (char_length(instruction) between 1 and 4000),
  constraint recipe_steps_recipe_step_unique unique (recipe_id, step_number)
);

create index if not exists recipe_steps_recipe_idx
  on public.recipe_steps (recipe_id, step_number);

-- updated_at
create or replace function public.touch_recipes_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  if tg_op = 'INSERT' then
    if new.status = 'published' then
      new.published_at = coalesce(new.published_at, now());
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status = 'published' and old.status is distinct from 'published' then
      new.published_at = coalesce(new.published_at, now());
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists recipes_touch on public.recipes;

create trigger recipes_touch
  before insert or update on public.recipes
  for each row
  execute procedure public.touch_recipes_updated_at();

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;

-- recipes RLS
drop policy if exists "recipes_select" on public.recipes;
drop policy if exists "recipes_insert" on public.recipes;
drop policy if exists "recipes_update" on public.recipes;
drop policy if exists "recipes_delete" on public.recipes;

create policy "recipes_select"
  on public.recipes
  for select
  to authenticated, anon
  using (
    status = 'published'
    or author_id = (select auth.uid())
  );

create policy "recipes_insert"
  on public.recipes
  for insert
  to authenticated
  with check (author_id = (select auth.uid()));

create policy "recipes_update"
  on public.recipes
  for update
  to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy "recipes_delete"
  on public.recipes
  for delete
  to authenticated
  using (author_id = (select auth.uid()));

-- ingredients RLS
drop policy if exists "recipe_ingredients_select" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_insert" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_update" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_delete" on public.recipe_ingredients;

create policy "recipe_ingredients_select"
  on public.recipe_ingredients
  for select
  to authenticated, anon
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and (
          r.status = 'published'
          or r.author_id = (select auth.uid())
        )
    )
  );

create policy "recipe_ingredients_insert"
  on public.recipe_ingredients
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy "recipe_ingredients_update"
  on public.recipe_ingredients
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.author_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy "recipe_ingredients_delete"
  on public.recipe_ingredients
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

-- steps RLS
drop policy if exists "recipe_steps_select" on public.recipe_steps;
drop policy if exists "recipe_steps_insert" on public.recipe_steps;
drop policy if exists "recipe_steps_update" on public.recipe_steps;
drop policy if exists "recipe_steps_delete" on public.recipe_steps;

create policy "recipe_steps_select"
  on public.recipe_steps
  for select
  to authenticated, anon
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_steps.recipe_id
        and (
          r.status = 'published'
          or r.author_id = (select auth.uid())
        )
    )
  );

create policy "recipe_steps_insert"
  on public.recipe_steps
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy "recipe_steps_update"
  on public.recipe_steps
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.author_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

create policy "recipe_steps_delete"
  on public.recipe_steps
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.author_id = (select auth.uid())
    )
  );

-- Storage: public bucket for recipe images (tune size / MIME in Dashboard if needed)
insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "recipe_images_public_read" on storage.objects;
drop policy if exists "recipe_images_insert_own" on storage.objects;
drop policy if exists "recipe_images_update_own" on storage.objects;
drop policy if exists "recipe_images_delete_own" on storage.objects;

create policy "recipe_images_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'recipe-images');

create policy "recipe_images_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "recipe_images_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "recipe_images_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
