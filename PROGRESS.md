# odapnote 진행 기록 (다음 세션 핸드오프)

최종 갱신: 2026-06-12 · 브랜치: `feat/mvp`

## 한 줄 요약
아이패드용 수학 오답노트 PWA. **MVP 코드(Plan 1) 구현 완료, 실기기 검증 중간 단계에서 중단.**
다음 할 일: 사용자가 브라우저에서 "분류하기" 재시도 → 등록→목록→상세→클리어 흐름 확인 → 아이패드 검증 → 머지.

## 문서
| 문서 | 경로 |
|---|---|
| 설계 스펙 (승인됨) | `docs/specs/2026-06-11-odapnote-design.md` |
| 구현 계획 Plan 1/3 (MVP) | `docs/plans/2026-06-11-odapnote-mvp.md` — T1~T10 완료, T11(실기기) 진행 중 |
| 모델 선정 근거 | `C:\Projects\odap\odap_kaggle\trial_history.md` 시도 15 — Gemini 3 Flash 직접분류, 실사진 25장 대96%/중84% |

## 인프라 (전부 구성 완료)
- **Supabase**: project ref `amyflpqszlzffhhvowvc` (Seoul, 무료)
  - URL/anon키: `app/.env.local` (git 제외)
  - CLI 액세스 토큰: 루트 `.env` (git 제외) — `db push`·`functions deploy` 시 `$env:SUPABASE_ACCESS_TOKEN`으로 주입
  - 스키마: 마이그레이션 0001~0004 적용됨 (테이블 7 + 가족 RLS + photos 버킷 + 단원 287노드 + taxonomy_for_course 함수 + 쎈 문제집/부모이메일 시드)
  - **allowed_emails: 현재 `irishsun51@gmail.com`만. 아이 계정은 아직 모름 → 알게 되면 SQL 한 줄 + Google 테스트 사용자에도 추가**
- **Google OAuth**: 구성 완료 (Google Cloud 프로젝트 odapnote, 테스트 모드). 로그인 동작 확인됨.
  - Supabase Redirect URLs: `http://localhost:5173`, `http://192.168.124.124:5173`
- **Edge Function `classify`**: 배포됨. Gemini `gemini-3-flash-preview` REST 호출, 입력 {photoBase64, mime, courseName} → 출력 {ocr_text, candidates[3]}. GEMINI_API_KEY는 supabase secrets에 저장.
- **Gemini 키**: 사용자 PC 레지스트리 env `GEMINI_API_KEY` (무료 등급 — 일 25~30회 무거운 호출 한도. 실서비스 전 유료 전환 필요, 장당 1~4원)

## 자주 쓰는 명령 (루트 `C:\Projects\odap\odapnote`)
```powershell
npm run dev --prefix app -- --host        # 개발 서버 (아이패드: http://192.168.124.124:5173)
npm test --prefix app                     # 단위 테스트 (현재 6건 전부 통과)
npm run build --prefix app                # 타입체크+빌드
$env:SUPABASE_ACCESS_TOKEN=(Get-Content .env | Select-String ACCESS_TOKEN).ToString().Split('=')[1]
npx supabase db push                      # 마이그레이션 적용
npx supabase functions deploy classify    # 함수 재배포
```

## 검증 진행 상황 (Plan1 T11)
- [x] 구글 로그인 (PC 브라우저)
- [x] 사진 선택 → 크롭 UI
- [ ] **분류하기 → top3 표시** ← 여기서 중단. CORS 오류 수정·재배포 완료(OPTIONS 200 확인), 사용자 재시도 직전
- [ ] 저장 → 목록 카드(썸네일·✗1회)
- [ ] 상세: ✗ 재시도 기록 → ✗2회, ✓ 기록, 클리어(본인/부모) → 클리어 탭
- [ ] Storage 사진 크기 ~200KB 확인
- [ ] 아이패드 사파리: 카메라 촬영 포함 전체 흐름

## 트러블슈팅 로그 (운영 지식)
1. **크롭 UX 교체**: react-easy-crop(박스 고정·사진 이동)이 직관과 반대 → react-image-crop(기본 전체선택 + 모서리 드래그)으로 교체. 안 자르고 바로 분류 가능.
2. **Edge Function CORS**: 브라우저 호출 시 FunctionsFetchError → OPTIONS 핸들러 + CORS 헤더 추가로 해결. (서버사이드 스모크는 통과했었음 — 브라우저 검증 필수 교훈)
3. PS 5.1에서 한글 JSON body는 UTF-8 바이트로 보내야 함 (Invoke-RestMethod 인코딩 버그).
4. Supabase CLI는 npm 전역 설치 불가 → 루트 devDependency + npx.
5. `gemini-3-flash` ID 없음(404) → `gemini-3-flash-preview`. `gemini-3.5-flash`는 무료 등급 503.

## 다음 세션 시작 절차
1. 이 파일과 plan 문서의 T11 체크리스트 확인
2. 개발 서버 띄우고 사용자와 검증 재개 (분류하기부터)
3. 전부 통과하면: superpowers:finishing-a-development-branch 스킬로 `feat/mvp` → `master` 머지
4. 이후 Plan 2(오프라인 큐·PWA 설치·통계·시험지 출력·수정/삭제) 작성 — writing-plans 스킬
5. Plan 3(오늘의 카드·온보딩·내보내기·Vercel 배포). 배포 시 GitHub 비공개 repo + Redirect URL 추가 필요

## 미해결/예정 항목
- 등록 화면의 과정이 '공통수학1' 하드코딩 — Plan 2에서 문제집의 course 연동
- 벤치마크 미검증 단원(경우의수·도형·집합·함수) — 운영 중 classifications 로그로 검증
- Supabase 무료 프로젝트는 1주 미사용 시 일시정지됨 — 가끔 접속 필요
