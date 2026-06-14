# odapnote 진행 기록 (다음 세션 핸드오프)

최종 갱신: 2026-06-14 · 브랜치: `master` (feat/mvp 머지 완료)

## 한 줄 요약
아이패드용 수학 오답노트 PWA. **MVP(Plan 1) 완성·아이패드 실기기 검증·master 머지 완료.**
현재 **Plan 3 "오늘의 카드" 구현 중**(코드 완료, 실기기 확인 단계). 다음: 카테고리 트리 네비게이션.

## 문서
| 문서 | 경로 |
|---|---|
| 설계 스펙 (승인됨) | `docs/specs/2026-06-11-odapnote-design.md` |
| 구현 계획 Plan 1 (MVP) | `docs/plans/2026-06-11-odapnote-mvp.md` — 전체 완료 |
| 모델 선정 근거 | `C:\Projects\odap\odap_kaggle\trial_history.md` 시도 15 |

## 인프라
- **Supabase**: ref `amyflpqszlzffhhvowvc` (Seoul, 무료). 마이그레이션 0001~0005 적용.
  - **0005**: 음수의 제곱근 유형을 4.이차방정식 → 3.복소수로 이동 (쎈·비상 교과서 목차 기준)
  - allowed_emails: `irishsun51@gmail.com`만. 아이 계정 정해지면 SQL 추가 + Google 테스트 사용자 등록
  - **Auth 설정**: Site URL `http://localhost:5173`, 리다이렉트 허용목록에 localhost·192.168.124.124·터널주소. (Management API로 PATCH 가능)
- **Edge Function classify**: 배포됨. Gemini `gemini-3-flash-preview`.
- **Gemini 키**: PC 레지스트리 env `GEMINI_API_KEY` (무료등급, 실서비스 전 유료 전환)

## 아이패드 접속 (중요 — 매 세션 재설정 필요)
LAN 직접접속(192.168.124.124:5173)은 **iCloud 비공개 릴레이/공용Wi-Fi 격리로 사파리에서 막힘**. → **cloudflared 임시 터널로 우회**:
```powershell
cd C:\Projects\odap\odapnote
npm run dev --prefix app -- --host              # 먼저 dev 서버
cloudflared tunnel --url http://localhost:5173  # 랜덤 https URL 생성
```
- 생성된 `https://xxx.trycloudflare.com`를 Supabase 리다이렉트 허용목록에 PATCH 추가해야 OAuth 됨.
- vite.config에 `server.allowedHosts: true` 넣어둠(터널 도메인 허용).
- **주의**: npm/tsc 포그라운드 명령 돌리면 백그라운드 dev·터널이 자주 죽음 → 재시작 필요. 터널 주소도 매번 바뀜.
- 근본 해결 = Vercel 배포(고정 주소). Plan 3 후반.

## 자주 쓰는 명령
```powershell
npm run dev --prefix app -- --host
npm test --prefix app                     # 현재 14건 통과
npx tsc --noEmit                          # (app 폴더에서) 타입체크만
$env:SUPABASE_ACCESS_TOKEN=(Get-Content .env | Select-String ACCESS_TOKEN).ToString().Split('=')[1]
npx supabase db push
```
- Management API로 DB 조회/Auth 설정 가능: `https://api.supabase.com/v1/projects/{ref}/database/query` (SQL), `/config/auth` (PATCH). 토큰은 루트 .env.

## 완료 (이번 세션)
- 실기기 검증 전체 통과 (로그인·카메라·분류·저장·상세·재시도·클리어)
- 단원 정정 마이그레이션 0005 (음수의 제곱근 → 복소수)
- **홈 디자인**: 웜 크림 배경 + 오렌지 포인트 + Pretendard + stone 계열. 헤더·세그먼트 탭·카드 정돈. (스타터 App.css 제거)
- **사진 압축**: 1080px + 품질 0.8→0.6 루프, ~250KB 목표 (599KB→155KB 확인)
- feat/mvp → master 머지

## Plan 3 결정사항 (확정)
- **개인화 보류** — 나중에 필요 시 추가. 오늘의 카드는 Gemini 없이 클라이언트에서 처리.
- **오늘의 카드** (`components/TodayCard.tsx`, `lib/today.ts`):
  - 유머 한 줄: 매일 (16개 풀, 날짜 시드 로테이션)
  - 칭찬 한 줄: **어제 클리어 있을 때만** ("○○ N번 만에 클리어, 멋진데?"). 없으면 표시 안 함.
  - 오늘의 1문제 링크: **약점 집중** — 진행중 오답 중 ✗(wrongCount) 많은 상위 5개에서 날짜 로테이션.
- **카테고리 트리 네비게이션** (다음 작업):
  - 등록 화면 top3 옆 **아이콘** → 대>중>세 트리, 각 노드에 **오답 갯수** (부모=자식 합)
  - **카운트 = 클리어 안 한 오답(status=active)만**
  - 숫자 **> 0이면 빨강**, 0이면 흐리게
  - 숫자 클릭 → 그 분류 **목록 화면**(필터) + 상단 카테고리 정보 표시 → 목록에서 다시 등록 화면 이동 가능
  - 참고: 홈의 "단원" 필터(현재 미동작)의 강화판으로 통합

## 다음 할 일
1. 오늘의 카드 실기기 확인 (현재 단계)
2. 카테고리 트리 네비게이션 구현 (위 결정사항)
3. Plan 3 나머지: 온보딩·콘페티·데이터 내보내기·**Vercel 배포**(고정 주소)
4. Plan 2: 오프라인 큐·PWA 설치·통계·시험지 출력·수정/삭제

## 미해결/예정
- 등록 화면 과정 '공통수학1' 하드코딩 — 문제집 course 연동 필요
- 미검증 단원(경우의수·도형·집합·함수) — 운영 중 classifications 로그로 검증
- Supabase 무료 프로젝트 1주 미사용 시 일시정지
