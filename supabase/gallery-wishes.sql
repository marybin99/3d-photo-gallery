begin;

create table if not exists public.gallery_wishes (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(nickname) between 1 and 30),
  message text not null check (char_length(message) between 1 and 200),
  created_at timestamptz not null default now(),
  is_visible boolean not null default true,
  rate_key text not null,
  request_id uuid not null unique
);
create index if not exists gallery_wishes_recent_idx on public.gallery_wishes (created_at desc, id desc);
create index if not exists gallery_wishes_writer_idx on public.gallery_wishes (rate_key, created_at desc);

alter table public.gallery_wishes enable row level security;
revoke all on public.gallery_wishes from public, anon, authenticated;
grant select (id, nickname, message, created_at) on public.gallery_wishes to anon, authenticated;
drop policy if exists "Anyone can read visible wishes" on public.gallery_wishes;
create policy "Anyone can read visible wishes" on public.gallery_wishes
  for select to anon, authenticated using (is_visible);

create or replace function public.submit_gallery_wish(
  p_nickname text, p_message text, p_rate_key text, p_request_id uuid
)
returns table(id uuid, nickname text, message text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := coalesce(nullif(btrim(p_nickname), ''), '익명의 시민');
  v_message text := btrim(p_message);
  v_entry public.gallery_wishes%rowtype;
  v_now timestamptz;
begin
  if char_length(v_name) > 30 or v_message is null or char_length(v_message) not between 1 and 200
     or p_rate_key is null or p_rate_key !~ '^[a-f0-9]{64}$' or p_request_id is null then
    raise exception 'GUESTBOOK_INVALID_INPUT';
  end if;

  -- Serialize duplicate and rate checks across all instances of the write endpoint.
  perform pg_catalog.pg_advisory_xact_lock(428, 200);
  select * into v_entry from public.gallery_wishes w where w.request_id = p_request_id;
  if found then
    if v_entry.rate_key = p_rate_key and v_entry.nickname = v_name and v_entry.message = v_message and v_entry.is_visible then
      return query select v_entry.id, v_entry.nickname, v_entry.message, v_entry.created_at;
    end if;
    return;
  end if;

  v_now := clock_timestamp();
  if exists (select 1 from public.gallery_wishes w
    where w.rate_key = p_rate_key and w.created_at > v_now - interval '1 minute') then
    raise exception 'GUESTBOOK_RATE_LIMIT';
  end if;
  if (select count(*) from public.gallery_wishes w
    where w.rate_key = p_rate_key and w.created_at > v_now - interval '1 hour') >= 5 then
    raise exception 'GUESTBOOK_HOURLY_LIMIT';
  end if;
  if (select count(*) from public.gallery_wishes w where w.created_at > v_now - interval '1 hour') >= 300 then
    raise exception 'GUESTBOOK_GLOBAL_LIMIT';
  end if;

  insert into public.gallery_wishes (nickname, message, created_at, rate_key, request_id)
    values (v_name, v_message, v_now, p_rate_key, p_request_id) returning * into v_entry;
  return query select v_entry.id, v_entry.nickname, v_entry.message, v_entry.created_at;
end;
$$;

revoke all on function public.submit_gallery_wish(text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.submit_gallery_wish(text, text, text, uuid) to service_role;

commit;
