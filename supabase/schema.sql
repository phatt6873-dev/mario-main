create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (
    char_length(display_name) between 3 and 16
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
    and lower(display_name) !~ '(địt|đụ|lồn|fuck|shit|bitch)'
  ),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_display_name_lower_key
  on public.profiles (lower(display_name));

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  world smallint not null check (world between 1 and 5),
  score integer not null check (score between 0 and 1000000),
  coins integer not null check (coins between 0 and 10000),
  time_ms integer not null check (time_ms between 1 and 3600000),
  created_at timestamptz not null default now()
);

create index if not exists scores_leaderboard_idx
  on public.scores (world, score desc, time_ms asc);
create index if not exists scores_created_at_idx
  on public.scores (created_at desc);
create index if not exists scores_user_id_idx
  on public.scores (user_id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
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
  for each row execute procedure public.create_profile_for_new_user();

create or replace function public.limit_score_submission_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.scores
    where user_id = new.user_id
      and created_at > now() - interval '10 seconds'
  ) then
    raise exception 'Please wait before submitting another score.';
  end if;
  return new;
end;
$$;

drop trigger if exists scores_rate_limit on public.scores;
create trigger scores_rate_limit
  before insert on public.scores
  for each row execute procedure public.limit_score_submission_rate();

alter table public.profiles enable row level security;
alter table public.scores enable row level security;

drop policy if exists "Profiles are public" on public.profiles;
create policy "Profiles are public"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Scores are public" on public.scores;
create policy "Scores are public"
  on public.scores for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can submit their own scores" on public.scores;
create policy "Users can submit their own scores"
  on public.scores for insert
  to authenticated
  with check (auth.uid() = user_id);

revoke all on public.profiles, public.scores from public, anon, authenticated;
revoke all on sequence public.scores_id_seq from public, anon, authenticated;
grant select on public.profiles, public.scores to anon, authenticated;
grant insert on public.scores to authenticated;
grant usage, select on sequence public.scores_id_seq to authenticated;
