-- Add RLS policy to allow recipe tag auto-tagging
-- This policy allows inserting recipe_tags for published recipes without ownership check

create policy if not exists "recipe_tags_insert_published" on public.recipe_tags
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_tags.recipe_id
        and r.status = 'published'
    )
  );
