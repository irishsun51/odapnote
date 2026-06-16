# odapnote — 수학 오답노트

아이패드용 **수학 오답노트 PWA**. 틀린 문제를 사진으로 찍어 AI가 단원을 분류해 등록하고,
다시 풀어 ✓/✗로 정복해 나가는 가족용(부모–아이) 학습 도구.

- **운영 주소**: https://odapnote.vercel.app
- **플랫폼**: 웹앱(아이패드 사파리 주 타깃), 구글 로그인 가족 공용 1계정

---

## 핵심 개념

- **오답 = 사진 1장 + 분류 + 시도 기록**. 등록할 때 사진을 찍으면 Gemini가 OCR + 단원 후보 top3를 제시하고, 아이가 고른다.
- **"오답 정복"은 별도 등록이 아니라 재시도(`attempts`)의 ✗ 누적**으로 자동 계산된다. 다시 풀어서 ✓를 받으면 클리어.
- **분류 정확도는 "문제집 → 과정(course)" 연결**에서 나온다. 문제집마다 교육과정(공통수학1/2 등)이 연결돼 있고, 그 과정의 단원 체계만으로 Gemini가 분류한다.

---

## 기능

### 인증
- 구글 OAuth 로그인. `allowed_emails`에 등록된 이메일만 접근(가족 공용). RLS로 DB 레벨에서 차단.

### 오답 등록 (`/register`)
1. 사진 촬영/선택 → 크롭(선택) → 클라이언트 압축(~250KB, 1080px)
2. **문제집 선택**(필수) → 그 문제집의 과정으로 Gemini 분류 호출
3. 추천 단원 top3 중 선택(또는 트리에서 직접) + 난이도(상/중/하) + 오답사유(복수) + 정답·메모(선택)
4. 저장 → Storage에 사진 업로드 + `problems`·`classifications` 기록

### 홈 (`/`)
- **오늘의 카드**: 날짜 기반으로 유머/넌센스 퀴즈 교대 표시(Gemini 생성·기기별 당일 캐시·실패 시 정적 폴백), 어제 클리어가 있으면 칭찬 한 줄, 약점(✗ 최다) 기반 **오늘의 1문제** 링크.
- **목록**: 진행중/클리어 탭, 최신순(설정 개수 제한). 카드에 단원·날짜·✗횟수·즐겨찾기.
- 진입: 단원별 네비 · 즐겨찾기 · 시험지 출력 · 설정.

### 상세 (`/problem/:id`)
- 문제 사진(풀이 포함 시 블러 → 탭 공개), 분류 경로 + 정답.
- **재시도 기록**: 다시 풀었어요 ✓ / 또 틀렸어요 ✗(사유·메모) / 클리어. ✗ 누적이 오답 횟수.
- **문제집 변경**(같은 과정 내에서만 — 재분류 없이 그룹만 변경).
- **정답 풀이(📎)**: 풀이 사진을 여러 장 붙여 기억용(`/problem/:id/solutions`).
- **즐겨찾기**(헤더 하트), **삭제**(헤더 휴지통 → confirm → 사진까지 제거).

### 단원별 네비 (`/categories`)
- 과정(course)을 최상위로 한 커리큘럼 트리. 오답 있는 가지 자동 펼침, 단원별 `진행중 / 전체` 카운트. 숫자 탭 → 그 단원 목록(`/category/:nodeId`).

### 즐겨찾기 (`/favorites`)
- 하트로 모은 문제. 설정의 **등록 제한**에 도달하면 새로 못 찍게 막음.

### 설정 (`/settings`)
- 홈 목록 표시 개수 / 즐겨찾기 등록 제한 (기본 30, 수정 가능)
- **오답사유 편집**(추가/삭제 — `attempts.reasons`가 자유 텍스트)
- **문제집 관리** 진입, **계정**(로그인 이메일 표시 + 로그아웃)

### 문제집 관리 (`/workbooks`)
- 과정별 그룹 목록(문제집별 오답수). 추가(이름+과정)·이름 수정·삭제(오답 있으면 금지). 오답수 탭 → 문제집별 목록(`/workbook/:id`). 과정(course)은 시드 고정(UI 추가 없음).

### 시험지 출력 (`/print`)
- 단원별/문제집별/즐겨찾기/전체 풀에서 **체크박스로 골라** 출력.
- 진행중/전체 토글, "정답·단원 표 마지막 장" 토글.
- 인쇄용 레이아웃(번호 매긴 사진 + 헤더 '오답 시험지'·날짜) → `window.print()` → **에어프린트/Mopria 실물 프린터 또는 PDF**.

---

## 시스템 구조

```
[React SPA (Vite)]  ──supabase-js──▶  [Supabase]
   │  ├ Auth(Google OAuth, JWT 세션)        ├ Postgres + RLS(is_family)
   │  ├ Postgres 직접 쿼리(PostgREST)        ├ Storage(photos 버킷)
   │  ├ Storage 업로드/서명URL               └ Edge Functions(Deno)
   │  └ functions.invoke ─────────────────────▶ classify / daily_humor ──▶ Gemini API
   └ 인쇄: window.print() + @media print
```

- **별도 백엔드 서버 없음**(BaaS). 프론트가 Supabase와 직접 통신하고, 접근 통제는 **RLS**가 담당.
- **AI 호출만 Edge Function 경유**(Gemini 키를 클라이언트에 노출하지 않기 위해).
- **인증**: 구글 로그인 → Supabase가 JWT 발급 → 모든 요청에 `Authorization: Bearer <JWT>` → RLS의 `is_family()`가 `auth.jwt()->>'email'`로 권한 판정.

### 주요 흐름

**오답 등록 분류 흐름**
```
사진 → compressImage → (문제집의 과정명) → functions.invoke('classify')
   → Edge Function: 과정 단원체계 텍스트 + 사진을 Gemini에 → {ocr_text, candidates[3]}
   → 사용자가 단원 선택 → registerProblem(): Storage 업로드 + problems insert + classifications insert
```

**재시도/클리어 흐름**
```
상세 화면 → ✓/✗ → attempts insert(result, reasons, memo)
   → 클리어 시 problems.status='cleared'. 오답 횟수 = attempts의 ✗ 수.
```

---

## 데이터 모델 (Supabase / Postgres)

| 테이블 | 설명 |
|---|---|
| `allowed_emails` | 접근 허용 이메일(가족). RLS `is_family()`의 기준 |
| `curriculum_nodes` | 단원 체계 트리(subject→course→big→mid→fine). 시드 데이터 |
| `workbooks` | 문제집(name + `course_node_id` 연결) |
| `problems` | 오답(사진 경로·분류 `fine_node_id`·문제집·난이도·정답·상태·즐겨찾기) |
| `attempts` | 재시도 기록(✓/✗·사유·메모). 오답 횟수의 출처. `on delete cascade` |
| `classifications` | Gemini 분류 로그(후보·선택·top1 정답 여부). `on delete cascade` |
| `solutions` | 정답 풀이 사진(문제당 여러 장). `on delete cascade` |
| `study_sessions` | (예약) 학습 세션 |

- 전 테이블 RLS 활성 + `family_all` 정책(`is_family()`).
- 문제 삭제 시 `attempts`·`classifications`·`solutions` 행은 cascade로 삭제되지만, **Storage 사진은 앱에서 수동 제거**한다.

---

## 기술 스택

- **프론트**: React 19, Vite, TypeScript, Tailwind CSS v4, react-router-dom, @tanstack/react-query, react-image-crop
- **백엔드**: Supabase(Postgres, Auth, Storage, Edge Functions/Deno)
- **AI**: Google Gemini(`gemini-3-flash-preview`) — Edge Function에서 호출
- **테스트**: Vitest + @testing-library/react
- **배포**: Vercel(자동 배포)

---

## 로컬 개발

앱 코드는 `app/` 하위에 있다.

```powershell
# 의존성
npm install --prefix app

# 개발 서버
npm run dev --prefix app

# 타입체크 / 테스트 / 빌드
npx tsc -b --noEmit          # (app 폴더에서)
npm test --prefix app
npm run build --prefix app
```

### 환경변수 (`app/.env.local`)
```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

### Supabase 마이그레이션
```powershell
# 루트 .env의 SUPABASE_ACCESS_TOKEN 사용
npx supabase db push
npx supabase functions deploy <classify|daily_humor>
```
- 마이그레이션은 `supabase/migrations/` 에 번호순으로.

---

## 배포 (Vercel)

- GitHub `irishsun51/odapnote`(master) 연결 → **master에 push하면 자동 재배포**.
- **Root Directory = `app`** (앱이 하위 폴더). SPA 폴백은 `app/vercel.json` rewrite.
- Vercel 환경변수: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- 배포 도메인을 **Supabase Auth**의 Site URL + Redirect 허용목록에 등록해야 구글 로그인이 동작한다.

---

## 진행 상황

상세 진행 기록·다음 작업은 [`PROGRESS.md`](PROGRESS.md) 참고.
