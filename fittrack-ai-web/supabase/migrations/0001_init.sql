-- FitTrack AI — initial schema (PRD v1.0, Phase 1-3 tables)
-- Run in Supabase SQL Editor, or: supabase db push
-- Every user table has Row Level Security: users can only access their
-- own rows (auth.uid()). Food database tables are public-read.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.health_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  age int not null check (age between 5 and 120),
  gender text not null default 'other' check (gender in ('male', 'female', 'other')),
  height_cm numeric not null check (height_cm between 50 and 280),
  current_weight_kg numeric not null check (current_weight_kg between 20 and 400),
  target_weight_kg numeric not null check (target_weight_kg between 20 and 400),
  waist_cm numeric check (waist_cm between 30 and 300),
  activity_level text not null default 'Sedentary',
  dietary_preferences text[] not null default '{}',
  allergies text[] not null default '{}',
  fitness_goal text not null default 'Lose body fat',
  water_target_ml int not null default 2500,
  step_goal int not null default 8000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create a profiles row when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- measurements
create table if not exists public.health_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric not null check (weight_kg between 20 and 400),
  waist_cm numeric check (waist_cm between 30 and 300),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, measured_on)
);

-- ------------------------------------------------------------ food database
create table if not exists public.food_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0
);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.food_categories (id) on delete set null,
  name text not null unique,
  name_bn text,
  calories_per_100g numeric not null check (calories_per_100g >= 0),
  protein_per_100g numeric not null default 0,
  carbs_per_100g numeric not null default 0,
  fat_per_100g numeric not null default 0,
  fibre_per_100g numeric not null default 0,
  typical_serving_grams numeric not null default 100,
  serving_label text not null default '1 serving',
  is_local boolean not null default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- diary
create table if not exists public.meal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_date date not null default current_date,
  meal_category text not null check (meal_category in (
    'Breakfast', 'Morning snacks', 'Lunch',
    'Afternoon snacks', 'Dinner', 'Additional'
  )),
  source text not null default 'manual' check (source in ('manual', 'scanner')),
  photo_path text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.meal_food_items (
  id uuid primary key default gen_random_uuid(),
  meal_record_id uuid not null references public.meal_records (id) on delete cascade,
  food_item_id uuid references public.food_items (id) on delete set null,
  custom_name text,
  quantity_grams numeric not null check (quantity_grams > 0),
  servings numeric,
  calories numeric not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  fibre_g numeric not null default 0,
  confidence numeric check (confidence between 0 and 1),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------ activity / exercise
create table if not exists public.daily_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_date date not null default current_date,
  steps int not null default 0,
  walking_minutes int not null default 0,
  distance_km numeric not null default 0,
  active_minutes int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, activity_date)
);

create table if not exists public.exercise_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_date date not null default current_date,
  exercise_type text not null,
  duration_minutes int not null check (duration_minutes > 0),
  estimated_calories numeric not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------ water / sleep
create table if not exists public.water_intake (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  intake_date date not null default current_date,
  amount_ml int not null check (amount_ml > 0),
  logged_at timestamptz not null default now()
);

create table if not exists public.sleep_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sleep_date date not null default current_date,
  bedtime timestamptz not null,
  wake_time timestamptz not null,
  duration_minutes int not null check (duration_minutes > 0),
  quality int check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, sleep_date)
);

-- ------------------------------------------------------------ goals / habits
create table if not exists public.user_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  goal_type text not null default 'Lose body fat',
  target_weight_kg numeric,
  daily_calorie_target int,
  daily_step_goal int not null default 8000,
  daily_water_target_ml int not null default 2500,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.daily_habits (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  completed_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (habit_id, completed_on)
);

-- ------------------------------------------------- recommendations / alerts
create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recommendation_type text not null,
  title text not null,
  body text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null,
  scheduled_for timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ indexes
create index if not exists idx_health_measurements_user_date
  on public.health_measurements (user_id, measured_on);
create index if not exists idx_meal_records_user_date
  on public.meal_records (user_id, meal_date);
create index if not exists idx_meal_food_items_record
  on public.meal_food_items (meal_record_id);
create index if not exists idx_daily_activity_user_date
  on public.daily_activity (user_id, activity_date);
create index if not exists idx_exercise_records_user_date
  on public.exercise_records (user_id, exercise_date);
create index if not exists idx_water_intake_user_date
  on public.water_intake (user_id, intake_date);
create index if not exists idx_sleep_records_user_date
  on public.sleep_records (user_id, sleep_date);
create index if not exists idx_daily_habits_user
  on public.daily_habits (user_id, sort_order);
create index if not exists idx_habit_completions_user_date
  on public.habit_completions (user_id, completed_on);
create index if not exists idx_food_items_name
  on public.food_items (name);

-- --------------------------------------------------------- Row Level Security
alter table public.profiles enable row level security;
alter table public.health_profiles enable row level security;
alter table public.health_measurements enable row level security;
alter table public.food_categories enable row level security;
alter table public.food_items enable row level security;
alter table public.meal_records enable row level security;
alter table public.meal_food_items enable row level security;
alter table public.daily_activity enable row level security;
alter table public.exercise_records enable row level security;
alter table public.water_intake enable row level security;
alter table public.sleep_records enable row level security;
alter table public.user_goals enable row level security;
alter table public.daily_habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.ai_recommendations enable row level security;
alter table public.notifications enable row level security;

-- Food database: anyone (even signed-out) may read; writes via dashboard /
-- service role only (no insert/update/delete policies for anon/authenticated).
drop policy if exists "food_categories_public_read" on public.food_categories;
create policy "food_categories_public_read"
  on public.food_categories for select using (true);

drop policy if exists "food_items_public_read" on public.food_items;
create policy "food_items_public_read"
  on public.food_items for select using (true);

-- profiles is keyed by id, everything else by user_id.
drop policy if exists "profiles_own_rows" on public.profiles;
create policy "profiles_own_rows"
  on public.profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'health_profiles', 'health_measurements', 'meal_records',
    'daily_activity', 'exercise_records', 'water_intake',
    'sleep_records', 'user_goals', 'daily_habits',
    'habit_completions', 'ai_recommendations', 'notifications'
  ]
  loop
    execute format('drop policy if exists "%s_own_rows" on public.%I', t, t);
    execute format(
      'create policy "%s_own_rows" on public.%I for all '
      'using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t, t
    );
  end loop;
end $$;

-- meal_food_items has no user_id; ownership flows through meal_records.
drop policy if exists "meal_food_items_own_rows" on public.meal_food_items;
create policy "meal_food_items_own_rows"
  on public.meal_food_items for all
  using (
    exists (
      select 1 from public.meal_records r
      where r.id = meal_record_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_records r
      where r.id = meal_record_id and r.user_id = auth.uid()
    )
  );
