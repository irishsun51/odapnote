-- 정답 풀이 사진: 오답 한 건에 여러 장 붙일 수 있음 (기억용)
create table solutions (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references problems(id) on delete cascade,
  photo_path text not null,
  created_at timestamptz not null default now()
);

alter table solutions enable row level security;
create policy family_all on solutions for all using (is_family()) with check (is_family());
