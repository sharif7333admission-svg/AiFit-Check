-- FitTrack AI — 0002: complete-web-app additions (run after 0001_init.sql)
-- Custom foods, favourites, user settings (language / AI consent / reminders),
-- sleep rest-day flag, progress-photo metadata, account self-deletion RPC,
-- and a private storage bucket for meal/progress photos. RLS everywhere.

alter table public.sleep_records
  add column if not exists rest_day boolean not null default false;

create table if not exists public.user_custom_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  category text not null default 'Custom',
  calories_per_100g numeric not null check (calories_per_100g >= 0),
  protein_per_100g numeric not null default 0,
  carbs_per_100g numeric not null default 0,
  fat_per_100g numeric not null default 0,
  fibre_per_100g numeric not null default 0,
  typical_serving_grams numeric not null default 100,
  serving_label text not null default '1 serving',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.user_favourites (
  user_id uuid not null references auth.users (id) on delete cascade,
  food_name text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, food_name)
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  language text not null default 'en' check (language in ('en', 'bn')),
  ai_consent boolean not null default false,
  reminders boolean not null default false,
  water_reminder_hours int not null default 2 check (water_reminder_hours between 1 and 12),
  updated_at timestamptz not null default now()
);

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  photo_date date not null default current_date,
  storage_path text not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_progress_photos_user_date
  on public.progress_photos (user_id, photo_date);

alter table public.user_custom_foods enable row level security;
alter table public.user_favourites enable row level security;
alter table public.user_settings enable row level security;
alter table public.progress_photos enable row level security;

do $$
declare tbl text;
begin
  foreach tbl in array array['user_custom_foods','user_favourites','user_settings','progress_photos']
  loop
    execute format('drop policy if exists "%s_own_rows" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_own_rows" on public.%I for all '
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl, tbl);
  end loop;
end $$;

-- User-controlled account deletion (called by the signed-in user only).
-- Cascades remove all user rows via foreign keys.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- Private bucket for meal + progress photos. Path convention:
--   <user_id>/<filename>  — policies below enforce per-user folders.
insert into storage.buckets (id, name, public)
values ('health-photos', 'health-photos', false)
on conflict (id) do nothing;

drop policy if exists "health_photos_own_select" on storage.objects;
drop policy if exists "health_photos_own_insert" on storage.objects;
drop policy if exists "health_photos_own_update" on storage.objects;
drop policy if exists "health_photos_own_delete" on storage.objects;
create policy "health_photos_own_select" on storage.objects for select
  using (bucket_id = 'health-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "health_photos_own_insert" on storage.objects for insert
  with check (bucket_id = 'health-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "health_photos_own_update" on storage.objects for update
  using (bucket_id = 'health-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "health_photos_own_delete" on storage.objects for delete
  using (bucket_id = 'health-photos' and (storage.foldername(name))[1] = auth.uid()::text);
