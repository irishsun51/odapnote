# odapnote MVP (Plan 1/3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 아이패드 PWA 오답노트의 코어 루프 — 구글 로그인 → 사진 촬영·크롭·압축 → Gemini 분류(OCR+top3) → 등록 → 목록 → 상세(시도 기록·클리어) — 가 실기기에서 동작한다.

**Architecture:** React+Vite SPA가 Supabase(Auth/Postgres/Storage)와 직접 통신하고, Gemini 호출만 Supabase Edge Function을 경유한다(API 키 서버 보관). 단원 체계는 DB 시드 데이터. 오프라인 큐·통계·시험지·오늘의 카드는 Plan 2/3.

**Tech Stack:** React 18, Vite 5, TypeScript, Tailwind CSS, react-router-dom, @tanstack/react-query, supabase-js v2, react-easy-crop, Vitest + @testing-library/react, Supabase CLI, Edge Function(Deno, Gemini REST 직호출)

**Spec:** `docs/specs/2026-06-11-odapnote-design.md`

---

### Task 0: 사전 준비 (수동, 1회)

**사용자가 직접 하는 단계 — 코드 없음.**

- [ ] **Step 1:** https://supabase.com 무료 프로젝트 생성 (리전 Northeast Asia). Project URL과 anon key, service_role key를 메모.
- [ ] **Step 2:** Supabase Dashboard → Authentication → Providers → Google 활성화 (Google Cloud Console에서 OAuth 클라이언트 생성, redirect URL은 대시보드가 알려주는 값).
- [ ] **Step 3:** Supabase CLI 설치: `npm i -g supabase` 후 `supabase login`.
- [ ] **Step 4:** Gemini API 키 준비 (기존 GEMINI_API_KEY 재사용, 추후 유료 결제 연결).

### Task 1: 프로젝트 스캐폴드

**Files:**
- Create: `app/` (Vite 프로젝트 루트), `app/vitest.config.ts`, `app/src/test/setup.ts`, `.gitignore`

- [ ] **Step 1: 스캐폴드 생성**

```powershell
cd C:\Projects\odap\odapnote
npm create vite@latest app -- --template react-ts
cd app
npm i @supabase/supabase-js @tanstack/react-query react-router-dom react-easy-crop
npm i -D tailwindcss @tailwindcss/vite vitest @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 2: Tailwind 연결** — `app/vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
```

`app/src/index.css` 전체를 `@import "tailwindcss";` 한 줄로 교체.

- [ ] **Step 3: Vitest 설정** — `app/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true },
})
```

`app/src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest'
```

`app/package.json`의 scripts에 `"test": "vitest run"` 추가.

- [ ] **Step 4: 루트 `.gitignore`**

```
node_modules/
dist/
.env
.env.local
supabase/.temp/
```

- [ ] **Step 5: 동작 확인** — `npm run dev` 후 http://localhost:5173 에서 Vite 기본 화면 확인, `npm test` 가 "no test files" 로 종료(에러 아님)하는지 확인.

- [ ] **Step 6: Commit**

```powershell
git add -A; git commit -m "chore: Vite+React+TS+Tailwind+Vitest 스캐폴드"
```

### Task 2: DB 스키마 마이그레이션

**Files:**
- Create: `supabase/migrations/0001_schema.sql`

- [ ] **Step 1: Supabase 프로젝트 연결**

```powershell
cd C:\Projects\odap\odapnote
supabase init
supabase link --project-ref <Task0의 프로젝트 ref>
```

- [ ] **Step 2: 마이그레이션 작성** — `supabase/migrations/0001_schema.sql`:

```sql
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

-- RLS: 가족 허용 이메일만 전체 접근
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

-- 사진 버킷 (비공개)
insert into storage.buckets (id, name, public) values ('photos','photos',false);
create policy family_photos_rw on storage.objects for all
  using (bucket_id = 'photos' and is_family())
  with check (bucket_id = 'photos' and is_family());
```

- [ ] **Step 3: 적용 및 확인**

```powershell
supabase db push
```

Expected: `0001_schema.sql` applied. Dashboard → Table Editor에 테이블 7개 보임.

- [ ] **Step 4: 가족 이메일 시드** — Dashboard SQL Editor에서 (이메일은 실제 값으로):

```sql
insert into allowed_emails values ('irishsun51@gmail.com'), ('자녀구글계정@gmail.com');
```

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: DB 스키마 + 가족 RLS + photos 버킷"
```

### Task 3: 단원 체계 시드

**Files:**
- Create: `scripts/gen_curriculum_seed.mjs`, `supabase/migrations/0002_curriculum_seed.sql` (스크립트가 생성)

- [ ] **Step 1: 생성 스크립트 작성** — `scripts/gen_curriculum_seed.mjs`. 기존 벤치마크 자산(`C:\Projects\odap\odap_kaggle\mid_class_mapping.json`)에서 SQL 시드를 만든다:

```js
import { readFileSync, writeFileSync } from 'node:fs'

const MAPPING = 'C:/Projects/odap/odap_kaggle/mid_class_mapping.json'
const OUT = new URL('../supabase/migrations/0002_curriculum_seed.sql', import.meta.url)

const MID_TO_BIG = {
  '1.다항식의연산': 'I.다항식', '2.나머지정리와인수분해': 'I.다항식',
  '3.복소수': 'II.방정식과부등식', '4.이차방정식': 'II.방정식과부등식',
  '5.이차함수와이차방정식': 'II.방정식과부등식', '6.여러가지방정식': 'II.방정식과부등식',
  '7.여러가지부등식': 'II.방정식과부등식', '8.경우의수': 'III.경우의수',
  '9.순열': 'III.경우의수', '10.조합': 'III.경우의수', '11.행렬과그연산': 'IV.행렬',
  '12.평면좌표': 'V.도형의방정식', '13.직선의방정식': 'V.도형의방정식',
  '14.원의방정식': 'V.도형의방정식', '15.도형의이동': 'V.도형의방정식',
  '16.집합': 'VI.집합과명제', '17.명제': 'VI.집합과명제', '18.증명': 'VI.집합과명제',
  '19.함수': 'VII.함수와그래프', '20.유리함수': 'VII.함수와그래프', '21.무리함수': 'VII.함수와그래프',
}
// 2022 개정: 대단원 → 과정 소속
const BIG_TO_COURSE = {
  'I.다항식': '공통수학1', 'II.방정식과부등식': '공통수학1', 'III.경우의수': '공통수학1', 'IV.행렬': '공통수학1',
  'V.도형의방정식': '공통수학2', 'VI.집합과명제': '공통수학2', 'VII.함수와그래프': '공통수학2',
}
const esc = (s) => s.replaceAll("'", "''")
const mapping = JSON.parse(readFileSync(MAPPING, 'utf-8'))

let sql = `insert into curriculum_nodes (id, parent_id, level, name, sort) values\n`
const rows = []
const uuid = (() => { let n = 0; return () => `a0000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
const subjectId = uuid()
rows.push(`('${subjectId}', null, 'subject', '수학', 0)`)
const courseIds = {}
Object.values(BIG_TO_COURSE).forEach((c) => {
  if (!courseIds[c]) { courseIds[c] = uuid(); rows.push(`('${courseIds[c]}', '${subjectId}', 'course', '${c}', ${Object.keys(courseIds).length})`) }
})
const bigIds = {}
let sort = 0
for (const [mid, fines] of Object.entries(mapping)) {
  const big = MID_TO_BIG[mid]
  if (!bigIds[big]) { bigIds[big] = uuid(); rows.push(`('${bigIds[big]}', '${courseIds[BIG_TO_COURSE[big]]}', 'big', '${esc(big)}', ${++sort})`) }
  const midId = uuid()
  rows.push(`('${midId}', '${bigIds[big]}', 'mid', '${esc(mid)}', ${++sort})`)
  fines.forEach((f, i) => rows.push(`('${uuid()}', '${midId}', 'fine', '${esc(f)}', ${i})`))
}
sql += rows.join(',\n') + ';\n'
writeFileSync(OUT, sql)
console.log(`rows: ${rows.length}`)
```

- [ ] **Step 2: 실행 및 검증**

```powershell
node scripts/gen_curriculum_seed.mjs
```

Expected: `rows: 280±` (subject 1 + course 2 + big 7 + mid 21 + fine ~252). 생성된 SQL 앞부분 육안 확인.

- [ ] **Step 3: 적용**

```powershell
supabase db push
```

Dashboard에서 `select level, count(*) from curriculum_nodes group by level;` 실행 → fine ~252 확인.

- [ ] **Step 4: 기본 문제집 시드** — SQL Editor에서:

```sql
insert into workbooks (name, course_node_id)
select '쎈 공통수학1', id from curriculum_nodes where level='course' and name='공통수학1';
```

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: 단원 체계 시드 (벤치마크 mid_class_mapping 기반 252 세세분류)"
```

### Task 4: Supabase 클라이언트 + 구글 로그인 게이트

**Files:**
- Create: `app/.env.local`, `app/src/lib/supabase.ts`, `app/src/components/AuthGate.tsx`
- Modify: `app/src/App.tsx`, `app/src/main.tsx`

- [ ] **Step 1:** `app/.env.local` (커밋 금지 — .gitignore에 이미 포함):

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

- [ ] **Step 2:** `app/src/lib/supabase.ts`:

```ts
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
```

- [ ] **Step 3:** `app/src/components/AuthGate.tsx` — 세션 없으면 구글 로그인 버튼만, 있으면 children 렌더:

```tsx
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  if (loading) return null
  if (!session)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <button
          className="rounded-xl border px-6 py-3 text-lg"
          onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}
        >
          구글로 시작하기
        </button>
      </div>
    )
  return <>{children}</>
}
```

- [ ] **Step 4:** `app/src/main.tsx` — QueryClientProvider + AuthGate + RouterProvider 골격:

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import AuthGate from './components/AuthGate'
import './index.css'

const qc = new QueryClient()
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <AuthGate>
        <BrowserRouter><App /></BrowserRouter>
      </AuthGate>
    </QueryClientProvider>
  </React.StrictMode>,
)
```

`app/src/App.tsx`는 일단 `<p>odapnote</p>` 반환으로 교체 (Task 8에서 라우트 구성).

- [ ] **Step 5: 수동 확인** — `npm run dev` → 구글 로그인 → "odapnote" 표시. allowed_emails에 없는 계정으로도 로그인 자체는 되지만 데이터 접근이 RLS로 차단됨(정상).

- [ ] **Step 6: Commit**

```powershell
git add -A; git commit -m "feat: Supabase 클라이언트 + 구글 로그인 게이트"
```

### Task 5: 사진 압축 모듈

**Files:**
- Create: `app/src/lib/image.ts`
- Test: `app/src/lib/image.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성** — 순수 함수 `fitWithin` (긴 변 max 이하로 비율 유지 축소, 확대는 안 함):

```ts
import { describe, it, expect } from 'vitest'
import { fitWithin } from './image'

describe('fitWithin', () => {
  it('긴 변을 max로 축소하고 비율 유지', () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 })
    expect(fitWithin(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 })
  })
  it('이미 작으면 그대로', () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 })
  })
})
```

- [ ] **Step 2: 실패 확인** — `cd app; npx vitest run src/lib/image.test.ts` → FAIL (image.ts 없음).

- [ ] **Step 3: 구현** — `app/src/lib/image.ts`:

```ts
export function fitWithin(width: number, height: number, max: number) {
  const long = Math.max(width, height)
  if (long <= max) return { width, height }
  const scale = max / long
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export async function compressImage(file: Blob, max = 1280, quality = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = fitWithin(bitmap.width, bitmap.height, max)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', quality),
  )
}
```

- [ ] **Step 4: 통과 확인** — `npx vitest run src/lib/image.test.ts` → PASS 3건. (`compressImage`는 canvas 의존이라 jsdom 단위 테스트 제외 — Task 11 실기기 체크리스트에서 검증.)

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: 사진 압축 모듈 (fitWithin TDD)"
```

### Task 6: 분류 Edge Function

**Files:**
- Create: `supabase/functions/classify/index.ts`

- [ ] **Step 1: 함수 작성** — 입력 `{photoBase64, mime, courseName}`, DB에서 해당 과정의 단원 체계 텍스트를 만들어 Gemini REST에 structured output으로 요청, `{ocr_text, candidates[3]}` 반환:

```ts
import { createClient } from 'jsr:@supabase/supabase-js@2'

const MODEL = 'gemini-3-flash-preview'
const SCHEMA = {
  type: 'object',
  properties: {
    ocr_text: { type: 'string' },
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          big: { type: 'string' }, mid: { type: 'string' },
          fine: { type: 'string' }, confidence: { type: 'number' },
        },
        required: ['big', 'mid', 'fine', 'confidence'],
      },
    },
  },
  required: ['ocr_text', 'candidates'],
}

async function taxonomyText(courseName: string): Promise<string> {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await db.rpc('taxonomy_for_course', { course_name: courseName })
  if (error) throw error
  return data as string
}

Deno.serve(async (req) => {
  try {
    const { photoBase64, mime, courseName } = await req.json()
    const taxonomy = await taxonomyText(courseName)
    const system = `당신은 한국 고등학교 수학 문제 단원 분류 전문가입니다.
사진 속 '인쇄된 문제 본문'을 LaTeX($...$)로 전사하고, 아래 단원 체계에서 가능성 높은 순서로 후보 3개를 고르세요.
라벨은 체계의 텍스트를 그대로 복사하고, 손글씨 풀이는 무시하세요.
## 단원 체계
${taxonomy}`
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${Deno.env.get('GEMINI_API_KEY')}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents: [{ parts: [
            { inline_data: { mime_type: mime, data: photoBase64 } },
            { text: '이 사진의 문제를 전사하고 분류하세요.' },
          ] }],
          generationConfig: { response_mime_type: 'application/json', response_json_schema: SCHEMA },
        }),
      },
    )
    if (!res.ok) return new Response(await res.text(), { status: res.status })
    const body = await res.json()
    const text = body.candidates[0].content.parts[0].text
    return new Response(text, { headers: { 'content-type': 'application/json' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
  }
})
```

- [ ] **Step 2: 체계 텍스트용 DB 함수** — `supabase/migrations/0003_taxonomy_fn.sql`:

```sql
create or replace function taxonomy_for_course(course_name text) returns text
language sql stable security definer as $$
  with course as (select id from curriculum_nodes where level='course' and name=course_name),
  big as (select id, name, sort from curriculum_nodes where parent_id=(select id from course) order by sort),
  mid as (select m.id, m.name, m.sort, b.name bname, b.sort bsort
          from curriculum_nodes m join big b on m.parent_id=b.id order by b.sort, m.sort)
  select string_agg(line, e'\n') from (
    select '# '||name as line, sort*1000 as ord from big
    union all
    select '## '||name, bsort*1000+sort*10 from mid
    union all
    select '- '||f.name, m.bsort*1000+m.sort*10+1 from curriculum_nodes f join mid m on f.parent_id=m.id
    order by ord
  ) t
$$;
```

`supabase db push`로 적용.

- [ ] **Step 3: 배포 + 시크릿**

```powershell
supabase secrets set GEMINI_API_KEY=<키>
supabase functions deploy classify
```

- [ ] **Step 4: 스모크 테스트** — 벤치마크 실사진 1장으로 (PowerShell):

```powershell
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Projects\odap\수학문제집\쎈\2_2이차방정식\방정식_이차방정식_풀이X_1.jpg"))
$body = @{photoBase64=$b64; mime="image/jpeg"; courseName="공통수학1"} | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "https://<ref>.supabase.co/functions/v1/classify" -Method Post -Body $body -ContentType "application/json" -Headers @{Authorization="Bearer <anon key>"}
```

Expected: `ocr_text`에 문제 전사 + `candidates` 3개, 1순위 mid가 `4.이차방정식`.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: classify Edge Function (Gemini OCR+top3, 키 서버 보관)"
```

### Task 7: 분류 클라이언트 래퍼

**Files:**
- Create: `app/src/lib/classify.ts`
- Test: `app/src/lib/classify.test.ts`

- [ ] **Step 1: 실패하는 테스트** — 응답 검증 함수 `parseClassifyResponse`:

```ts
import { describe, it, expect } from 'vitest'
import { parseClassifyResponse } from './classify'

const ok = { ocr_text: '이차방정식 $x^2=1$', candidates: [
  { big: 'II.방정식과부등식', mid: '4.이차방정식', fine: '이차방정식의 풀이', confidence: 0.9 },
  { big: 'II.방정식과부등식', mid: '5.이차함수와이차방정식', fine: '이차함수의 최대, 최소', confidence: 0.06 },
  { big: 'I.다항식', mid: '1.다항식의연산', fine: '다항식의 전개', confidence: 0.04 },
] }

describe('parseClassifyResponse', () => {
  it('정상 응답을 그대로 반환', () => {
    expect(parseClassifyResponse(ok).candidates).toHaveLength(3)
  })
  it('candidates 없으면 throw', () => {
    expect(() => parseClassifyResponse({ ocr_text: 'x' })).toThrow()
  })
  it('3개 초과면 3개로 자름', () => {
    const five = { ...ok, candidates: [...ok.candidates, ...ok.candidates.slice(0, 2)] }
    expect(parseClassifyResponse(five).candidates).toHaveLength(3)
  })
})
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/lib/classify.test.ts` → FAIL.

- [ ] **Step 3: 구현** — `app/src/lib/classify.ts`:

```ts
import { supabase } from './supabase'

export interface Candidate { big: string; mid: string; fine: string; confidence: number }
export interface ClassifyResult { ocr_text: string; candidates: Candidate[] }

export function parseClassifyResponse(raw: unknown): ClassifyResult {
  const r = raw as Partial<ClassifyResult>
  if (!r || !Array.isArray(r.candidates) || r.candidates.length === 0)
    throw new Error('분류 응답 형식 오류')
  return { ocr_text: r.ocr_text ?? '', candidates: r.candidates.slice(0, 3) }
}

export async function classifyPhoto(photo: Blob, courseName: string): Promise<ClassifyResult> {
  const buf = new Uint8Array(await photo.arrayBuffer())
  let bin = ''
  buf.forEach((b) => (bin += String.fromCharCode(b)))
  const { data, error } = await supabase.functions.invoke('classify', {
    body: { photoBase64: btoa(bin), mime: 'image/jpeg', courseName },
  })
  if (error) throw error
  return parseClassifyResponse(data)
}
```

- [ ] **Step 4: 통과 확인** — `npx vitest run src/lib/classify.test.ts` → PASS 3건.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: 분류 클라이언트 래퍼 (응답 검증 TDD)"
```

### Task 8: 등록 화면

**Files:**
- Create: `app/src/pages/Register.tsx`, `app/src/lib/db.ts`
- Modify: `app/src/App.tsx`

- [ ] **Step 1: DB 헬퍼** — `app/src/lib/db.ts` (등록 저장: 사진 업로드 → problems insert → classifications insert):

```ts
import { supabase } from './supabase'
import type { Candidate } from './classify'

export interface RegisterInput {
  photo: Blob
  ocrText: string
  candidates: Candidate[]
  chosen: Candidate
  workbookId: string
  difficulty: string | null
  reasons: string[]
  memo: string
  answerText: string
  hasSolutionInPhoto: boolean
}

export async function findFineNodeId(fineName: string, midName: string): Promise<string | null> {
  const { data } = await supabase
    .from('curriculum_nodes').select('id, parent:parent_id(name)')
    .eq('level', 'fine').eq('name', fineName)
  const hit = (data ?? []).find((r: any) => r.parent?.name === midName)
  return hit?.id ?? (data?.[0]?.id ?? null)
}

export async function registerProblem(input: RegisterInput): Promise<string> {
  const path = `problems/${crypto.randomUUID()}.jpg`
  const { error: upErr } = await supabase.storage.from('photos').upload(path, input.photo, { contentType: 'image/jpeg' })
  if (upErr) throw upErr
  const fineNodeId = await findFineNodeId(input.chosen.fine, input.chosen.mid)
  const { data, error } = await supabase.from('problems').insert({
    photo_path: path, ocr_text: input.ocrText, fine_node_id: fineNodeId,
    workbook_id: input.workbookId, difficulty: input.difficulty,
    answer_text: input.answerText || null, has_solution_in_photo: input.hasSolutionInPhoto,
    status: 'active',
  }).select('id').single()
  if (error) throw error
  await supabase.from('classifications').insert({
    problem_id: data.id, model: 'gemini-3-flash-preview',
    candidates: input.candidates, chosen_label: input.chosen.fine,
    was_top1_correct: input.candidates[0]?.fine === input.chosen.fine,
  })
  return data.id
}
```

- [ ] **Step 2: 등록 페이지** — `app/src/pages/Register.tsx`. 흐름: 파일 선택(카메라) → react-easy-crop으로 크롭 → 압축 → classifyPhoto → top3 칩 → 선택 입력(틀린이유/난이도 칩, 메모/정답 접힘, 풀이포함 체크) → 저장:

```tsx
import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { compressImage } from '../lib/image'
import { classifyPhoto, type ClassifyResult, type Candidate } from '../lib/classify'
import { registerProblem } from '../lib/db'
import { supabase } from '../lib/supabase'

const REASONS = ['계산실수', '개념부족', '문제이해X', '시간부족']
const DIFFS = ['상', '중', '하']

async function cropToBlob(src: string, area: { x: number; y: number; width: number; height: number }) {
  const img = new Image()
  img.src = src
  await new Promise((r) => (img.onload = r))
  const canvas = document.createElement('canvas')
  canvas.width = area.width
  canvas.height = area.height
  canvas.getContext('2d')!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height)
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('crop'))), 'image/jpeg', 0.92))
}

export default function Register() {
  const nav = useNavigate()
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<any>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [result, setResult] = useState<ClassifyResult | null>(null)
  const [chosen, setChosen] = useState<Candidate | null>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [diff, setDiff] = useState<string | null>(null)
  const [memo, setMemo] = useState('')
  const [answer, setAnswer] = useState('')
  const [hasSolution, setHasSolution] = useState(false)
  const [busy, setBusy] = useState(false)
  const { data: workbooks } = useQuery({
    queryKey: ['workbooks'],
    queryFn: async () => (await supabase.from('workbooks').select('id,name').order('created_at')).data ?? [],
  })
  const [workbookId, setWorkbookId] = useState<string>(() => localStorage.getItem('lastWorkbook') ?? '')

  const onCropDone = useCallback(async () => {
    if (!src || !area) return
    setBusy(true)
    try {
      const cropped = await cropToBlob(src, area)
      const small = await compressImage(cropped)
      setPhoto(small)
      setResult(parse(await classifyPhoto(small, '공통수학1')))
    } catch (e) {
      alert(`분류 실패: ${e}`)
    } finally {
      setBusy(false)
    }
    function parse(r: ClassifyResult) { setChosen(r.candidates[0]); return r }
  }, [src, area])

  async function save() {
    if (!photo || !result || !chosen || !workbookId) return
    setBusy(true)
    try {
      localStorage.setItem('lastWorkbook', workbookId)
      await registerProblem({
        photo, ocrText: result.ocr_text, candidates: result.candidates, chosen,
        workbookId, difficulty: diff, reasons, memo, answerText: answer, hasSolutionInPhoto: hasSolution,
      })
      nav('/')
    } catch (e) {
      alert(`저장 실패: ${e}`)
    } finally {
      setBusy(false)
    }
  }

  if (!src)
    return (
      <div className="p-6">
        <label className="block rounded-2xl border-2 border-dashed p-12 text-center text-lg">
          문제 사진 찍기 / 선택
          <input type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setSrc(URL.createObjectURL(f)) }} />
        </label>
      </div>
    )

  if (!result)
    return (
      <div className="p-4">
        <p className="mb-2 text-sm text-gray-500">문제 부분만 담기게 잘라주세요</p>
        <div className="relative h-96">
          <Cropper image={src} crop={crop} zoom={zoom} aspect={undefined as any}
            onCropChange={setCrop} onZoomChange={setZoom}
            onCropComplete={(_a, px) => setArea(px)} />
        </div>
        <button disabled={busy} onClick={onCropDone} className="mt-4 w-full rounded-xl bg-black py-3 text-white">
          {busy ? 'AI 분류 중...' : '잘라서 분류'}
        </button>
      </div>
    )

  return (
    <div className="space-y-4 p-4">
      <p className="font-medium">AI 추천 단원 (필수)</p>
      <div className="space-y-2">
        {result.candidates.map((c) => (
          <button key={c.fine} onClick={() => setChosen(c)}
            className={`block w-full rounded-xl border p-3 text-left ${chosen === c ? 'border-blue-600 bg-blue-50' : ''}`}>
            {c.big} &gt; {c.mid} &gt; {c.fine}
            <span className="ml-2 text-sm text-gray-500">{Math.round(c.confidence * 100)}%</span>
          </button>
        ))}
      </div>
      <select value={workbookId} onChange={(e) => setWorkbookId(e.target.value)} className="w-full rounded-xl border p-3">
        <option value="">문제집 선택</option>
        {(workbooks ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      <div className="flex flex-wrap gap-2">
        {REASONS.map((r) => (
          <button key={r} onClick={() => setReasons((p) => p.includes(r) ? p.filter((x) => x !== r) : [...p, r])}
            className={`rounded-full border px-3 py-1 text-sm ${reasons.includes(r) ? 'border-blue-600 bg-blue-50' : ''}`}>{r}</button>
        ))}
        {DIFFS.map((d) => (
          <button key={d} onClick={() => setDiff(diff === d ? null : d)}
            className={`rounded-full border px-3 py-1 text-sm ${diff === d ? 'border-amber-600 bg-amber-50' : ''}`}>{d}</button>
        ))}
      </div>
      <details>
        <summary className="text-sm text-gray-500">메모 · 정답 (선택)</summary>
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="정답 (예: ③)" className="mt-2 w-full rounded-xl border p-3" />
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모" className="mt-2 w-full rounded-xl border p-3" />
      </details>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hasSolution} onChange={(e) => setHasSolution(e.target.checked)} />
        사진에 풀이가 보임 (재시도 때 가림)
      </label>
      <button disabled={busy || !chosen || !workbookId} onClick={save}
        className="w-full rounded-xl bg-black py-3 text-white disabled:opacity-40">
        {busy ? '저장 중...' : '저장'}
      </button>
    </div>
  )
}
```

- [ ] **Step 3: 라우트 연결** — `app/src/App.tsx`:

```tsx
import { Routes, Route } from 'react-router-dom'
import Register from './pages/Register'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<p className="p-6">목록 (Task 9)</p>} />
      <Route path="/register" element={<Register />} />
    </Routes>
  )
}
```

- [ ] **Step 4: 수동 확인** — `npm run dev` → `/register`에서 벤치마크 실사진 업로드 → 크롭 → top3 표시 → 저장 → Supabase Table Editor에서 problems·classifications 행 + Storage 사진 확인.

- [ ] **Step 5: Commit**

```powershell
git add -A; git commit -m "feat: 등록 화면 (촬영→크롭→압축→분류→top3→저장)"
```

### Task 9: 홈 목록 + 오답 세대 뱃지

**Files:**
- Create: `app/src/lib/generations.ts`, `app/src/pages/Home.tsx`, `app/src/components/ProblemCard.tsx`
- Test: `app/src/lib/generations.test.ts`
- Modify: `app/src/App.tsx`

- [ ] **Step 1: 실패하는 테스트** — `app/src/lib/generations.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { wrongCount } from './generations'

describe('wrongCount', () => {
  it('x 시도 수를 센다 (등록 자체는 1로 시작)', () => {
    expect(wrongCount([])).toBe(1)
    expect(wrongCount([{ result: 'o' }])).toBe(1)
    expect(wrongCount([{ result: 'x' }, { result: 'x' }, { result: 'o' }])).toBe(3)
  })
})
```

(등록 = 오답 1회. 이후 ✗ 시도마다 +1 → "오답²"는 wrongCount 2.)

- [ ] **Step 2: 실패 확인** — `npx vitest run src/lib/generations.test.ts` → FAIL.

- [ ] **Step 3: 구현** — `app/src/lib/generations.ts`:

```ts
export function wrongCount(attempts: { result: string }[]): number {
  return 1 + attempts.filter((a) => a.result === 'x').length
}
```

- [ ] **Step 4: 통과 확인** → PASS.

- [ ] **Step 5: 카드 + 목록** — `app/src/components/ProblemCard.tsx`:

버킷이 비공개이므로 사진은 signed URL 훅으로 읽는다:

```tsx
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { wrongCount } from '../lib/generations'
import { supabase } from '../lib/supabase'

export interface ProblemRow {
  id: string; photo_path: string; status: string; created_at: string
  fine: { name: string; parent: { name: string } } | null
  attempts: { result: string }[]
}

export function useSignedUrl(path: string) {
  return useQuery({
    queryKey: ['signed', path],
    enabled: !!path,
    queryFn: async () => (await supabase.storage.from('photos').createSignedUrl(path, 3600)).data?.signedUrl ?? '',
    staleTime: 50 * 60 * 1000,
  }).data
}

export default function ProblemCard({ p }: { p: ProblemRow }) {
  const url = useSignedUrl(p.photo_path)
  const n = wrongCount(p.attempts)
  return (
    <Link to={`/problem/${p.id}`} className="flex items-center gap-3 rounded-2xl border p-3">
      <img src={url ?? ''} alt="" className="h-16 w-16 rounded-lg bg-gray-100 object-cover" />
      <div className="flex-1">
        <p className="font-medium">{p.fine?.parent?.name ?? '분류 대기'}</p>
        <p className="text-sm text-gray-500">{new Date(p.created_at).toLocaleDateString()}</p>
      </div>
      {p.status === 'cleared'
        ? <span className="rounded-full bg-green-100 px-2 py-1 text-sm text-green-700">클리어</span>
        : <span className="rounded-full bg-red-100 px-2 py-1 text-sm text-red-700">✗{n}회</span>}
    </Link>
  )
}
```

`app/src/pages/Home.tsx`:

```tsx
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'
import { useState } from 'react'

export default function Home() {
  const [tab, setTab] = useState<'active' | 'cleared'>('active')
  const { data } = useQuery({
    queryKey: ['problems', tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', tab === 'active' ? 'active' : 'cleared')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })
  return (
    <div className="space-y-3 p-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('active')} className={`rounded-full border px-4 py-1 ${tab === 'active' ? 'bg-black text-white' : ''}`}>진행중</button>
        <button onClick={() => setTab('cleared')} className={`rounded-full border px-4 py-1 ${tab === 'cleared' ? 'bg-black text-white' : ''}`}>클리어</button>
      </div>
      {(data ?? []).map((p) => <ProblemCard key={p.id} p={p} />)}
      <Link to="/register" className="fixed bottom-6 right-6 flex h-16 w-16 items-center justify-center rounded-full bg-black text-3xl text-white">+</Link>
    </div>
  )
}
```

`App.tsx`의 `/` 라우트를 `<Home />`으로 교체.

- [ ] **Step 6: 수동 확인** — 홈에서 등록한 문제 카드(썸네일·단원·✗1회) 표시, 탭 전환 동작.

- [ ] **Step 7: Commit**

```powershell
git add -A; git commit -m "feat: 홈 목록 + 오답 세대 뱃지 (wrongCount TDD)"
```

### Task 10: 문제 상세 — 시도 기록·클리어

**Files:**
- Create: `app/src/pages/ProblemDetail.tsx`
- Modify: `app/src/App.tsx`

- [ ] **Step 1: 상세 페이지** — `app/src/pages/ProblemDetail.tsx`. 사진(풀이 포함 시 블러 가림+탭 공개), 단원·정답, 시도 타임라인, [다시 풀었어요](✓/✗→✗면 사유·메모), [클리어](본인/부모 선택):

```tsx
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSignedUrl } from '../components/ProblemCard'

const REASONS = ['계산실수', '개념부족', '문제이해X', '시간부족']

export default function ProblemDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [revealed, setRevealed] = useState(false)
  const [retry, setRetry] = useState<null | 'o' | 'x'>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [memo, setMemo] = useState('')

  const { data: p } = useQuery({
    queryKey: ['problem', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('*, fine:fine_node_id(name, parent:parent_id(name)), attempts(*)')
        .eq('id', id).single()
      if (error) throw error
      return data
    },
  })
  const url = useSignedUrl(p?.photo_path ?? '')
  if (!p) return null
  const attempts = [...(p.attempts ?? [])].sort((a, b) => a.tried_at.localeCompare(b.tried_at))

  async function saveAttempt() {
    await supabase.from('attempts').insert({
      problem_id: id, result: retry, reasons: retry === 'x' ? reasons : [], memo: memo || null,
    })
    setRetry(null); setReasons([]); setMemo('')
    qc.invalidateQueries({ queryKey: ['problem', id] })
  }
  async function clearProblem(by: 'child' | 'parent') {
    await supabase.from('problems')
      .update({ status: 'cleared', cleared_at: new Date().toISOString(), cleared_by: by })
      .eq('id', id)
    nav('/')
  }

  return (
    <div className="space-y-4 p-4">
      <div className="relative" onClick={() => setRevealed(true)}>
        <img src={url ?? ''} alt="문제 사진" className={p.has_solution_in_photo && !revealed ? 'blur-lg' : ''} />
        {p.has_solution_in_photo && !revealed && (
          <p className="absolute inset-0 flex items-center justify-center font-medium">풀이 포함 — 탭해서 보기</p>
        )}
      </div>
      <p className="font-medium">{p.fine?.parent?.name} &gt; {p.fine?.name}{p.answer_text && ` · 정답 ${p.answer_text}`}</p>
      {p.ocr_text && <details><summary className="text-sm text-gray-500">전사 보기</summary><p className="text-sm">{p.ocr_text}</p></details>}

      <div className="border-l-2 pl-3">
        {attempts.map((a) => (
          <p key={a.id} className="text-sm">
            <span className={a.result === 'o' ? 'text-green-600' : 'text-red-600'}>{a.result === 'o' ? '✓' : '✗'}</span>
            {' '}{new Date(a.tried_at).toLocaleDateString()} {a.reasons?.join(', ')} {a.memo}
          </p>
        ))}
      </div>

      {p.status === 'active' && (retry === null ? (
        <div className="flex gap-2">
          <button onClick={() => { setRetry('o') }} className="flex-1 rounded-xl border border-green-600 py-3 text-green-700">다시 풀었어요 ✓</button>
          <button onClick={() => setRetry('x')} className="flex-1 rounded-xl border border-red-600 py-3 text-red-700">또 틀렸어요 ✗</button>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border p-3">
          {retry === 'x' && (
            <div className="flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button key={r} onClick={() => setReasons((pr) => pr.includes(r) ? pr.filter((x) => x !== r) : [...pr, r])}
                  className={`rounded-full border px-3 py-1 text-sm ${reasons.includes(r) ? 'border-blue-600 bg-blue-50' : ''}`}>{r}</button>
              ))}
            </div>
          )}
          <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" className="w-full rounded-xl border p-2" />
          <button onClick={saveAttempt} className="w-full rounded-xl bg-black py-2 text-white">기록 저장</button>
        </div>
      ))}
      {p.status === 'active' && (
        <div className="flex gap-2">
          <button onClick={() => clearProblem('child')} className="flex-1 rounded-xl bg-green-600 py-3 text-white">클리어 (본인)</button>
          <button onClick={() => clearProblem('parent')} className="flex-1 rounded-xl border border-green-600 py-3 text-green-700">클리어 (부모)</button>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 라우트 추가** — `App.tsx`에 `<Route path="/problem/:id" element={<ProblemDetail />} />`.

- [ ] **Step 3: 수동 확인** — 카드 탭 → 상세 → ✗ 기록(사유 포함) → 목록 뱃지 ✗2회로 증가 → ✓ 기록 → 클리어(본인) → 클리어 탭에서 조회.

- [ ] **Step 4: Commit**

```powershell
git add -A; git commit -m "feat: 문제 상세 — 시도 타임라인·재시도 기록·클리어"
```

### Task 11: 전체 테스트 + 실기기 검증

- [ ] **Step 1: 전체 테스트** — `cd app; npm test` → PASS (image 3, classify 3, generations 1+).

- [ ] **Step 2: 빌드** — `npm run build` → 에러 0.

- [ ] **Step 3: 아이패드 실기기 체크리스트** — 같은 와이파이에서 `npm run dev -- --host` 후 아이패드 사파리로 접속:
  - [ ] 구글 로그인 성공 (allowed_emails 계정)
  - [ ] 카메라 촬영 → 크롭 → 분류 top3 (3~12초) → 저장
  - [ ] 압축 확인: Storage 파일 크기 300KB 이하
  - [ ] 목록 썸네일·뱃지, 상세 타임라인, 클리어 동작
  - [ ] 풀이 포함 사진 가림 → 탭 공개

- [ ] **Step 4: Commit + 기록**

```powershell
git add -A; git commit -m "test: MVP 전체 테스트 + 아이패드 실기기 검증"
```

체크리스트 결과를 이 파일 하단에 추기.

---

## Plan 2/3 예고 (이 계획 완료 후 별도 작성)

- **Plan 2**: 오프라인 IndexedDB 큐 + PWA(vite-plugin-pwa, 홈화면 설치) + 클리어 보관함 고도화 + 통계 + 시험지 출력(인쇄 CSS) + 수정·삭제
- **Plan 3**: 오늘의 카드(Edge Function) + 온보딩(취향) + 클리어 콘페티 + 데이터 내보내기(ZIP) + Vercel 배포
