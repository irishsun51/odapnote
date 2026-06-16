# odapnote 진행 기록 (다음 세션 핸드오프)

최종 갱신: 2026-06-16 · 브랜치: `master`

## 한 줄 요약
아이패드용 수학 오답노트 PWA. **MVP(Plan 1) 완성·실기기 검증·머지 완료.**
이후 구현 완료: **오늘의 카드 / 단원별 네비 / 즐겨찾기 / 설정 / 문제집 관리 / 상세 수정·삭제 / 정답 풀이(solutions) / 시험지 출력** + 전반 **UI 디자인 정돈**.
다음 추천: **Vercel 배포(고정 주소)** → 콘페티 → 온보딩.

## 문서
| 문서 | 경로 |
|---|---|
| 설계 스펙 (승인됨) | `docs/specs/2026-06-11-odapnote-design.md` |
| 구현 계획 Plan 1 (MVP) | `docs/plans/2026-06-11-odapnote-mvp.md` — 전체 완료 |
| 모델 선정 근거 | `C:\Projects\odap\odap_kaggle\trial_history.md` 시도 15 |

## 인프라
- **배포 (2026-06-16 완료)**: **Vercel** — 고정 주소 `https://odapnote.vercel.app`. GitHub `irishsun51/odapnote`(master) 연결, **master push 시 자동 재배포**. Root Directory=`app`, env(`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`)는 Vercel에 설정. SPA 폴백 `app/vercel.json` rewrite. 실기기 로그인 확인됨. → **cloudflared 터널 더는 불필요**(아래 섹션은 레거시).
- **Supabase**: ref `amyflpqszlzffhhvowvc` (Seoul, 무료). 마이그레이션 0001~0007 적용.
  - **0007**: `solutions`(정답 풀이 사진, problem_id cascade) + RLS. ⚠️ DB 비번 없어 `db push` 대신 Management API로 SQL 적용 + `schema_migrations`에 0007 수기 기록함(향후 db push 정합).
  - **0005**: 음수의 제곱근 유형을 4.이차방정식 → 3.복소수로 이동 (쎈·비상 교과서 목차 기준)
  - **0006**: `problems.favorited_at timestamptz` 추가 — 즐겨찾기(플래그+날짜 겸용, null=아님)
  - allowed_emails: `irishsun51@gmail.com`만. 아이 계정 정해지면 SQL 추가 + Google 테스트 사용자 등록
  - **Auth 설정 (2026-06-16 갱신)**: Site URL `https://odapnote.vercel.app`, 리다이렉트 허용목록 = `http://localhost:5173`(개발) + `https://odapnote.vercel.app` + `/**`. (Management API `/config/auth` PATCH로 변경함). 로그인은 `redirectTo: location.origin` 사용([AuthGate.tsx]).
- **Edge Functions**: `classify`(분류), `daily_humor`(오늘의 카드 유머/퀴즈). Gemini `gemini-3-flash-preview`.
- **Gemini 키**: PC 레지스트리 env `GEMINI_API_KEY` (무료등급, 실서비스 전 유료 전환)
- **커리큘럼**: 수학 > 공통수학1(대4/중11/세122) · 공통수학2(대3/중10/세134) 시드됨. 고2 과목은 시드 추가 시 트리에 자동 등장.

## 아이패드 접속 (배포 후: 그냥 https://odapnote.vercel.app)
**이제 고정 주소로 접속** — 터널 불필요. 아래는 로컬 dev를 아이패드에서 볼 때만 쓰는 레거시 우회법.

LAN 직접접속(192.168.124.124:5173)은 **iCloud 비공개 릴레이/공용Wi-Fi 격리로 사파리에서 막힘**. → **cloudflared 임시 터널로 우회**:
```powershell
cd C:\Projects\odap\odapnote
npm run dev --prefix app -- --host              # 먼저 dev 서버
cloudflared tunnel --url http://localhost:5173  # 랜덤 https URL 생성
```
- 생성된 `https://xxx.trycloudflare.com`를 Supabase 리다이렉트 허용목록에 PATCH 추가해야 OAuth 됨.
- vite.config에 `server.allowedHosts: true` 넣어둠(터널 도메인 허용).
- **주의**: 터널 주소는 재시작마다 바뀜. 근본 해결 = Vercel 배포(고정 주소).

## 자주 쓰는 명령
```powershell
npm run dev --prefix app -- --host
npm test --prefix app                     # 현재 20건 통과
npx tsc --noEmit                          # (app 폴더에서) 타입체크만
$env:SUPABASE_ACCESS_TOKEN=(Get-Content .env | Select-String ACCESS_TOKEN).ToString().Split('=')[1]
npx supabase db push
npx supabase functions deploy <name>
```
- Management API로 DB 조회/Auth 설정: `https://api.supabase.com/v1/projects/{ref}/database/query` (SQL), `/config/auth` (PATCH). 토큰은 루트 .env.

## 완료 (이번 세션)
- 실기기 검증 전체 통과 (로그인·카메라·분류·저장·상세·재시도·클리어)
- 단원 정정 마이그레이션 0005, feat/mvp → master 머지
- **홈 디자인**: 웜 크림 배경 + 오렌지 포인트 + Pretendard + stone 계열. (스타터 App.css 제거)
- **사진 압축**: 1080px + 품질 루프, ~250KB 목표 (599KB→155KB 확인)
- **오늘의 카드** (`TodayCard.tsx`, `lib/today.ts`, `daily_humor` 함수):
  - 매일 유머 한 줄 / 넌센스 퀴즈(정답 탭 공개) 날짜 교대 — Gemini 생성, 기기별 당일 캐시, 실패 시 정적 폴백
  - 어제 클리어 있을 때만 칭찬 한 줄 / 오늘의 1문제(약점 ✗최다 상위5 로테이션)
  - 카드 두 색 띠: 위 유머(오렌지) / 아래 오늘의 1문제(블루)
- **단원별 카테고리 네비** (`Categories.tsx`, `CategoryList.tsx`, `lib/curriculum.ts`, `TreeIcon.tsx`):
  - **과정이 트리 최상위**(공통수학1/2/고2…), 오답 있는 가지 자동 펼침, 깊이별 들여쓰기
  - 명칭 옆 `(진행중/전체)` 카운트, 진행중>0 빨강. 클릭 → 단원 목록(경로 표시) → +로 등록 이동
  - 진입: 홈·등록 화면의 파스텔 트리 아이콘
- **홈 목록**: 최신순 **상위 30개** 제한 (진행중/클리어 탭)
- **상세 화면**: 헤더(← 뒤로 + "오답 상세" 타이틀) / 분류를 **전체 경로(과정>대>중>세) + TreeIcon** 표시 / **전사 보기 제거**(ocr_text는 DB 보존)
- **즐겨찾기** (마이그레이션 0006, `HeartIcon.tsx`, `Favorites.tsx`):
  - 카드(뱃지 옆)·상세(헤더 우측) 하트 토글
  - 홈에 하트 진입 아이콘 → `/favorites` (status 무관 최신순 30개)
  - 최대 개수 localStorage `favLimit` 기본 30 (설정 화면 생기면 연동)
- **분류 정확도(문제집→과정 연동)**: 등록 순서를 [사진→크롭→**문제집 선택→분류하기**]로 변경. 고른 문제집의 과정(`workbooks.course_node_id`) 트리로 Gemini 분류 → 공통수학2/고2 문제집 추가 시 자동으로 그 과정 단원으로 분류됨. (결과 화면의 중복 문제집 선택 제거)

## 다음 할 일 (다음 세션 우선)
1. ~~설정 화면 / 문제집 관리 / 상세 수정·삭제 / 정답 풀이 등록~~ ✅ 전부 완료 (아래 "설정/관리 설계 결정").
2. ~~Vercel 배포(고정 주소)~~ ✅ 완료 (`https://odapnote.vercel.app`, 로그인 확인). PWA(홈화면 설치)는 미설정 — 추후.
3. **실기기 검증** — 배포본에서: 문제집 변경·삭제(사진 제거)·정답 풀이 등록/삭제·시험지 출력(인쇄/PDF)·딥링크 새로고침. (로그인은 확인됨)
4. 클리어 콘페티, 온보딩
5. Plan 2: 오프라인 큐·통계 (시험지 출력은 아래대로 선구현)

## 시험지 출력 (2026-06-15 구현 — Plan 2에서 선구현)
- `/print` 화면. 쿼리파라미터로 대상 풀 결정: `?node=<id>`(단원, fineIds 확장)·`?workbook=<id>`·`?fav=1`·없으면 전체.
- 진입 버튼(프린터 아이콘): 단원별 목록(`CategoryList`)·문제집별 목록(`WorkbookList`)·즐겨찾기(`Favorites`) 헤더. (목록 비어있으면 미표시)
- **선택 모드**: 기본 전체 선택, 체크박스로 개별/전체 토글(해제된 id만 추적 — pool 변경 시 초기화 effect 불필요). 진행중/전체 상태 토글.
- 출력: `createSignedUrls`(배치)로 선택 사진 서명URL → 인쇄 레이아웃 렌더 → 이미지 로드 대기(타임아웃 4s) → `window.print()`. iOS/안드/데스크톱 인쇄 대화상자에서 실물 프린터/PDF 선택.
- 레이아웃: 문제 사진 번호 배치(`break-inside-avoid`), **정답·단원 표는 마지막 장**(`break-before-page`, 토글 기본 ON). 인쇄 CSS는 `index.css`(`@page`, `.print-area` 화면밖 고정→인쇄 시 static, `.no-print` 숨김). print-area는 `max-w-md` 바깥에 둬 전체 폭 사용.

## UI 디자인 정돈 (2026-06-16)
"화면이 산만하다" 피드백에서 출발 — **주황(brand) 단일 포인트 + 중립 회색** 방향으로 정리.
- **오늘의 카드**(`TodayCard`): 파란 띠+📘 이모지 제거 → 전체 brand-50 단일 카드. '오늘의 1문제'도 넌센스처럼 주황 pill 배지. 넌센스 정답은 '정답 보기' 전용 줄 제거하고 **질문 탭 토글(▾/▴)**.
- **홈 툴바**(`Home`): 트리/하트/프린터 파스텔 배경 타일 제거 → 전부 `stone-400` 중립 회색(색은 상태/활성에만). 탭줄에 출력 진입 아이콘(`/print`) 추가.
- **카드 빈 하트**(`ProblemCard`): `stone-300`→`stone-200`로 더 흐리게(목록 노이즈 감소).
- **카테고리**(`Categories`): 카운트 `(2/3)`→`2 / 3 ›`(진행중 rose 볼드+전체 흐리게, 괄호 제거), 카운트 옆 `›` 진입 어포던스, 위치는 단원명 바로 뒤(far-right는 시선 분산이라 회귀), 헤더 범례 간소화.
- **시험지 출력 체크박스**: 기본 파랑/주황 대신 `.chk`(흰 배경+연한 그레이 테두리+회색 체크).

## 설정/관리 설계 결정 (2026-06-15 확정 — 일부 구현됨)
아래 항목별 ✅=구현완료 / ⬜=미구현. 미구현분은 결정 그대로 구현하면 됨.
- ✅ **설정값 단일 모듈** `lib/settings.ts` (커밋 `3f88565`).
- ✅ **개수 설정**(홈 목록/즐겨찾기 등록 제한)·**즐겨찾기 등록 상한 막기**·**오답사유 편집**·`/settings` 화면·홈 톱니 진입.
- ✅ **문제집 관리** `/workbooks` (설정에서 진입). course별 그룹 목록·오답수·추가·이름수정·삭제(오답>0 금지). course는 시드 고정. **오답수 클릭 → 문제집별 목록 `/workbook/:id`**.
- ✅ **상세 수정/삭제+레이아웃** — 문제집 변경(같은 course 내 select+변경버튼)·삭제(휴지통+confirm+스토리지 사진 제거)·헤더(하트 제목 옆/삭제 우측)·분류줄 우측 📎(보유 시 컬러+장수).
- ✅ **정답 풀이 등록** (`solutions` 테이블, 마이그레이션 0007 DB 적용 완료). `/problem/:id/solutions`에서 여러 장 등록/조회/장당 삭제(스토리지 포함).

→ **설정/관리 설계 전 항목 구현 완료.**

상세 설계(미구현분 참고용):
- **설정값 단일 모듈** `lib/settings.ts`로 통합 (현재 흩어진 localStorage 직접접근 정리). 게터는 미설정/NaN 시 코드 상수 폴백.
- **개수 설정** (기본값 두고 수정 가능):
  - 홈 목록 표시 개수 — 기본 30 (현 `Home.tsx:20` 하드코딩 `.limit(30)`)
  - 즐겨찾기 등록 제한 — 기본 30. **상한 도달 시 막기**(밀어내기 X) + 안내. 현재 미구현(`Favorites.tsx`의 favLimit은 조회 limit에만 쓰임) → `HeartIcon` 토글 직전 카운트 체크 구현 필요.
  - 단원별 목록은 **무제한 유지** (이미 특정 단원으로 좁혀진 상태라 전부 보여야 함). topN(오늘의1문제)은 코드 상수 유지.
- **오답사유 편집** (설정에서 사용자가 추가/수정): `attempts.reasons`가 `text[]`라 DB 제약 없음 → 자유 편집 가능. 현재 `REASONS` 배열이 `Register.tsx:12`·`ProblemDetail.tsx:10` **두 곳 중복 하드코딩** → 설정/단일모듈로 빼면 중복도 해소. **난이도(상/중/하)는 고정** — `problems.difficulty` check 제약이 막음, 커스텀하려면 제약 푸는 마이그레이션 필요(1차 보류).
- **문제집 관리** (CRUD 전부, course별 트리 UI = `Categories.tsx`의 Row 패턴 2단계 재활용: course 헤더 → 그 아래 문제집들, 문제집별 오답수 표시):
  - 추가: 이름 + 과정(course) 선택. 과정 선택지 = `curriculum_nodes` level='course'.
  - 수정: 이름 변경. (과정 재연결은 기존 분류엔 영향 없고 향후 분류에만)
  - 삭제: **등록 오답 있으면 금지**(FK가 ON DELETE 없음 → DB가 거부) + "N개 오답 있어요" 안내.
  - **course 자체는 UI로 추가 안 함 = 시드 고정.** 고2 과정 띄우려면 커리큘럼 시드 마이그레이션 추가(대>중>세 서브트리까지). course만 추가하면 분류 대상 단원이 없어 무용.
- **정답 풀이 등록** (`solutions` 새 테이블 — 오답에 정답 풀이 사진을 붙여 기억용):
  - 스키마: `solutions(id, problem_id uuid references problems on delete cascade, photo_path text, created_at)` + RLS family_all 정책. 마이그레이션 필요.
  - **여러 장 허용** (풀이 여러 페이지/여러 풀이법). 등록=카메라→`compressImage` 재사용→업로드+insert. 장당 휴지통 삭제(row+스토리지 파일).
  - 보유 여부 체크는 **컬럼 안 만들고** Supabase 관계 집계 `solutions(count)`로 (비정규화 컬럼은 drift 위험 → 지양).
  - 등록·조회 **동일 화면**(별도 페이지/라우트, 예 `/problem/:id/solutions`). 비어있으면 등록 UI, 있으면 사진들+추가/삭제.
  - 기존 미사용 `attempts.solution_photo_path`와는 별개(그건 UI 미연결). 카드 뱃지는 안 넣음(상세에서만 표시).
- **상세 화면 수정/삭제 + 레이아웃** (`ProblemDetail.tsx`):
  - 문제집 변경: 분류줄 밑 `[문제집 select ▼] [✓변경적용]`. **같은 course 내 문제집끼리만** 허용 → `fine_node_id` 그대로 유효, 재분류 불필요(순수 그룹핑). cross-course(=과정 정정)는 재분류 필요해 1차 보류. 현재 상세엔 문제집 표시조차 없음.
  - 정답 아이콘(📎): 문제집 라인 **맨 오른쪽**. 보유 시 컬러/없으면 회색. 탭→정답 풀이 화면.
  - 삭제: **헤더 우측 끝 휴지통 아이콘**(기존 하트 자리). 하트(즐겨찾기)는 "오답 상세" 제목 옆으로 이동. 탭→`confirm()`→삭제. attempts·classifications·solutions는 cascade로 행 자동 삭제되나 **스토리지 사진 수동 제거 필요**: `photo_path` + 각 `attempts.solution_photo_path` + solutions의 `photo_path` 모아서 `storage.from('photos').remove([...])`.
  - 재시도/클리어: 다시풀었어요 ✓ / 또 틀렸어요 ✗ / 클리어 **한 줄**(완료).

## 다음 세션 시작 시
- 위 "설정/관리 설계 결정"대로 설계/구현 진행. 시작점 후보: `lib/settings.ts` → 즐겨찾기 등록제한 → 오답사유 편집 → 문제집 관리 화면 → 상세 수정/삭제 → 정답 풀이 등록(solutions).
- 작업트리 clean 상태에서 시작 (아래).

## 미해결/예정
- 공통수학2·고2 문제집 아직 없음 — 추가 시 `course_node_id` 연결하면 분류 자동 동작
- **고2 커리큘럼 시드는 실제 필요 시점까지 보류** (지금 공통수학1/2 두 과정이면 문제집 관리·course별 트리·같은 course 내 변경 전부 테스트 가능 — 투기성 시드 금지)
- 미검증 단원(경우의수·도형·집합·함수) — 운영 중 classifications 로그로 검증
- 즐겨찾기 등록 제한 미구현 + 설정 UI 없음 (현재 localStorage favLimit은 조회 limit만) — 위 설계 결정대로 처리 예정
- Supabase 무료 프로젝트 1주 미사용 시 일시정지
- 작업트리 clean — 최신 커밋 `3a943e1`(상세 화면 정리: 분류 아이콘 주황·클리어 단일화·재시도 버튼 한 줄)
