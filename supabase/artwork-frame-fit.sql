-- Run after artwork-management.sql and youtube-artworks.sql. Safe to re-run.
begin;

alter table public.artworks
  add column if not exists fit_frame_to_image boolean not null default false
  check (not fit_frame_to_image or image_path is not null);

alter table public.artworks alter column title set default '';
alter table public.artworks drop constraint if exists artworks_title_check;
alter table public.artworks add constraint artworks_title_check
  check (char_length(btrim(title)) <= 120);

alter table public.artworks drop constraint if exists artworks_media_check;
alter table public.artworks add constraint artworks_media_check
  check (youtube_url is null or image_path is null);

commit;
