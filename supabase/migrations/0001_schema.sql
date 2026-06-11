create table allowed_emails (email text primary key);

create table curriculum_nodes (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references curriculum_nodes(id) on delete cascade,
  level text not null check (level in ('subject','course','big','mid','fine')),
  name text not null,
  sort int not null default 0
);

create table workbooks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  course_node_id uuid not null references curriculum_nodes(id),
  created_at timestamptz not null default now()
);

create table problems (
  id uuid primary key default gen_random_uuid(),
  photo_path text not null,
  ocr_text text,
  fine_node_id uuid references curriculum_nodes(id),
  workbook_id uuid references workbooks(id),
  difficulty text check (difficulty in ('상','중','하')),
  answer_text text,
  has_solution_in_photo boolean not null default false,
  status text not null default 'active' check (status in ('pending_classify','active','cleared')),
  cleared_at timestamptz,
  cleared_by text check (cleared_by in ('child','parent')),
  created_at timestamptz not null default now()
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems(id) on delete cascade,
  tried_at timestamptz not null default now(),
  result text not null check (result in ('o','x')),
  reasons text[] not null default '{}',
  memo text,
  solution_photo_path text
);

create table classifications (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems(id) on delete cascade,
  model text not null,
  candidates jsonb not null,
  chosen_label text,
  was_top1_correct boolean,
  created_at timestamptz not null default now()
);

create table study_sessions (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  workbook_id uuid references workbooks(id),
  page_range text,
  solved_count int
);

alter table allowed_emails enable row level security;
alter table curriculum_nodes enable row level security;
alter table workbooks enable row level security;
alter table problems enable row level security;
alter table attempts enable row level security;
alter table classifications enable row level security;
alter table study_sessions enable row level security;

create or replace function is_family() returns boolean
language sql stable security definer as
$$ select exists(select 1 from allowed_emails where email = auth.jwt()->>'email') $$;

create policy family_all on curriculum_nodes for all using (is_family()) with check (is_family());
create policy family_all on workbooks for all using (is_family()) with check (is_family());
create policy family_all on problems for all using (is_family()) with check (is_family());
create policy family_all on attempts for all using (is_family()) with check (is_family());
create policy family_all on classifications for all using (is_family()) with check (is_family());
create policy family_all on study_sessions for all using (is_family()) with check (is_family());

insert into storage.buckets (id, name, public) values ('photos','photos',false);
create policy family_photos_rw on storage.objects for all
  using (bucket_id = 'photos' and is_family())
  with check (bucket_id = 'photos' and is_family());
