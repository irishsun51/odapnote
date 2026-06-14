# odapnote 진행 기록 (다음 세션 핸드오프)

최종 갱신: 2026-06-14 · 브랜치: `master`

## 한 줄 요약
아이패드용 수학 오답노트 PWA. **MVP(Plan 1) 완성·실기기 검증·머지 완료.**
이후 Plan 3 일부 구현: **오늘의 카드 / 단원별 카테고리 네비 / 즐겨찾기** 코드 완료.
다음 추천: **Vercel 배포(고정 주소)** → 콘페티 → 온보딩.

## 문서
| 문서 | 경로 |
|---|---|
| 설계 스펙 (승인됨) | `docs/specs/2026-06-11-odapnote-design.md` |
| 구현 계획 Plan 1 (MVP) | `docs/plans/2026-06-11-odapnote-mvp.md` — 전체 완료 |
| 모델 선정 근거 | `C:\Projects\odap\odap_kaggle\trial_history.md` 시도 15 |

## 인프라
- **Supabase**: ref `amyflpqszlzffhhvowvc` (Seoul, 무료). 마이그레이션 0001~0006 적용.
  - **0005**: 음수의 제곱근 유형을 4.이차방정식 → 3.복소수로 이동 (쎈·비상 교과서 목차 기준)
  - **0006**: `problems.favorited_at timestamptz` 추가 — 즐겨찾기(플래그+날짜 겸용, null=아님)
  - allowed_emails: `irishsun51@gmail.com`만. 아이 계정 정해지면 SQL 추가 + Google 테스트 사용자 등록
  - **Auth 설정**: Site URL `http://localhost:5173`, 리다이렉트 허용목록에 localhost·192.168.124.124·터널주소. (Management API로 PATCH 가능)
- **Edge Functions**: `classify`(분류), `daily_humor`(오늘의 카드 유머/퀴즈). Gemini `gemini-3-flash-preview`.
- **Gemini 키**: PC 레지스트리 env `GEMINI_API_KEY` (무료등급, 실서비스 전 유료 전환)
- **커리큘럼**: 수학 > 공통수학1(대4/중11/세122) · 공통수학2(대3/중10/세134) 시드됨. 고2 과목은 시드 추가 시 트리에 자동 등장.

## 아이패드 접속 (중요 — 매 세션 재설정 필요)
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
1. **기본 설정 등록 화면** — 스코프 확정 필요. 후보: 즐겨찾기 최대 개수(favLimit), 문제집 추가/관리(+과정 연결), 데이터 내보내기, 아이 계정 등. 현재 설정 화면 없음.
2. **정답 등록 화면** — 의도 확정 필요. 현재 정답은 등록 시 '메모·정답' 접힘 입력 + 상세 표시뿐, 수정 불가. (별도 정답 입력/일괄 등록? 상세에서 수정? 채점 연동?)
3. Vercel 배포 (고정 주소 + PWA), 클리어 콘페티, 온보딩
4. Plan 2: 오프라인 큐·통계·시험지 출력·수정/삭제

## 다음 세션 시작 시
- **기본 설정 등록**: 설정에 무엇을 넣을지 먼저 결정 (favLimit / 문제집 관리 / 내보내기 / 아이 계정 등). 문제집 관리는 공통수학2·고2 추가와 직결.
- **정답 등록 화면**: "왜 별도 화면인지" 의도부터 확인 — 문제 풀고 나중에 정답만 모아 입력? 상세에서 정답 수정? 채점/맞춤 연동? 정해야 설계 가능.
- 시작 전: **이번 세션 미커밋분 커밋 여부** 결정 (아래).

## 미해결/예정
- 공통수학2·고2 문제집 아직 없음 — 추가 시 `course_node_id` 연결하면 분류 자동 동작
- 미검증 단원(경우의수·도형·집합·함수) — 운영 중 classifications 로그로 검증
- 즐겨찾기 최대 개수 설정 UI 없음 (현재 localStorage 직접) — 기본 설정 화면에서 처리 예정
- Supabase 무료 프로젝트 1주 미사용 시 일시정지
- **미커밋**: 홈30개·전체경로·전사제거·상세헤더·카테고리(과정최상위/카운트형식)·즐겨찾기·문제집→과정연동 — 커밋 필요
