-- Apply after room-opening.sql, account-permissions.sql and artwork-frame-fit.sql.
begin;

alter table public.artworks add column if not exists preview_path text;
alter table public.artworks drop constraint if exists artworks_preview_path_check;
alter table public.artworks add constraint artworks_preview_path_check check (
  preview_path is null or (image_path is not null and preview_path = image_path || '.preview.webp')
);
create index if not exists artworks_preview_path_idx on public.artworks (preview_path) where preview_path is not null;

-- Older admin clients can replace or remove an original without sending preview_path.
create or replace function public.clear_stale_artwork_preview()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.image_path is distinct from old.image_path and new.preview_path is not distinct from old.preview_path then
    new.preview_path := null;
  end if;
  return new;
end;
$$;
drop trigger if exists clear_stale_artwork_preview on public.artworks;
create trigger clear_stale_artwork_preview before update of image_path on public.artworks
  for each row execute function public.clear_stale_artwork_preview();

drop policy if exists "Read published gallery previews" on storage.objects;
create policy "Read published gallery previews" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'gallery-artworks' and exists (
      select 1 from public.artworks a
      join public.gallery_slots s on s.id = a.slot_id
      join public.gallery_rooms r on r.id = s.room_id
      where a.preview_path = storage.objects.name and a.is_published and r.is_open
    )
  );

drop policy if exists "Admins read gallery previews" on storage.objects;
create policy "Admins read gallery previews" on storage.objects for select to authenticated using (
  bucket_id = 'gallery-artworks' and exists (
    select 1 from public.artworks a
    where a.preview_path = storage.objects.name and public.gallery_can_slot(a.slot_id)
  )
);

create or replace function public.gallery_image_unused(path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.artworks a where a.image_path = path or a.preview_path = path
  );
$$;
revoke all on function public.gallery_image_unused(text) from public, anon;
grant execute on function public.gallery_image_unused(text) to authenticated;

commit;
