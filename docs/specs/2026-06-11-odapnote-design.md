# 오답노트 (odapnote) — 설계 문서

작성: 2026-06-11 · 상태: 설계 승인 대기 → 구현 계획 단계로 전환 예정

## 1. 개요

고등학생 자녀가 **아이패드**로 사용하는 수학 오답노트 PWA.
문제집의 틀린 문제를 사진으로 찍으면 AI가 단원을 분류해 등록하고,
재시도에서 또 틀리면 **오답의 오답(오답², 오답³...)** 으로 누적 추적하며,
모든 오답은 최종적으로 **클리어**하는 것이 목표.

근거 자산: `C:\Projects\odap\odap_kaggle` 벤치마크 (trial_history.md 시도 15)
— Gemini 3 Flash 직접 분류가 실사진 중분류 86%(유효분)로 파인튜닝 모델(v13 36%, v11 60%) 압도.

## 2. 핵심 결정 사항

| 항목 | 결정 |
|---|---|
| 플랫폼 | PWA (아이패드 홈화면 설치), 클라우드 저장 |
| 계정 | 가족 공용 1계정 (구글 로그인 1회) |
| AI 분류 | Gemini 3 Flash, 호출 1번에 OCR텍스트 + 단원후보 top3(신뢰도 포함) JSON 출력. 아이가 top3 칩에서 선택(또는 전체 목록에서 직접 선택) |
| 재시도 | 앱에서 문제를 보고 공책에 푼 뒤 ✓/✗ 자기 체크. 사진 재입력 없음. ✗마다 틀린이유·메모 추가 입력(이때가 입력 품질 최적 시점) |
| 오답 체인 | 별도 등록이 아니라 attempts의 ✗ 누적 수로 자동 계산. 목록에 "✗N회" 뱃지 |
| 클리어 | 본인/부모 수동 체크. ✓✗ 기록은 클리어의 조건이 아님(생략 가능). 클리어 일시·체크한 사람 기록, 클리어 보관함에서 조회 |
| 등록 입력 | 필수: 단원 확인(top3 탭 1회). 자동: 문제집(직전 선택 기억)·날짜. 선택(칩): 틀린이유[계산실수/개념부족/문제이해X/시간부족]·난이도[상/중/하]. 접힘: 메모·정답 텍스트 |
| 풀이 사진 | 각 시도에 선택형 첨부 (본인이 잘 쓴 풀이 보관용) |
| 표시 원칙 | 사진이 원본 진실(목록 썸네일·상세·재시도 모두 사진). OCR 텍스트는 검색·통계용 보조(상세에서 접힘). 풀이 흔적 포함 사진은 재시도 화면에서 기본 가림(탭으로 공개) |
| 확장성 | 단원 체계를 DB 데이터로 관리(과목>과정>대>중>세세). 고2·고3·타과목 = 체계 행 추가 + 문제집 연결만. 분류 호출은 단일 모듈로 격리(모델 교체 1줄) |
| 오프라인 | IndexedDB 큐. 촬영·체크는 오프라인 동작, 온라인 시 자동 업로드+분류("분류 대기" 상태) |

## 3. 화면 (6개)

1. **홈(오답 목록)** — 오늘의 카드(상단) + 필터(진행중/클리어·단원·문제집) + 정렬(최근/오답횟수) + 카드(썸네일·단원·✗N회·마지막 시도일) + 촬영 FAB
2. **등록** — 촬영/앨범 → 크롭(문제만 담기 가이드) → AI 분류 → top3 칩 선택 → 칩 입력(선택) → 저장. 오프라인이면 "분류 대기" 저장
3. **문제 상세** — 사진 크게(풀이 포함 시 가림) · 단원/문제집/정답 수정 · OCR 접힘 · 시도 히스토리 타임라인(날짜·✓/✗·사유·메모·풀이사진) · [다시 풀었어요] · [클리어]
4. **클리어 보관함** — status=클리어 필터 뷰, 클리어 날짜순
5. **통계** — 단원별 오답 분포 · 틀린이유 비율 · 주간 등록/클리어 추이 · 주간 목표
6. **시험지 출력** — 현재 필터 결과를 인쇄용 페이지로 (문제 사진 번호 배치, 정답·단원은 마지막 장 선택) → iOS 공유로 PDF 저장/에어프린트

보조 화면: 설정(문제집 관리, 단원 체계, 데이터 내보내기), 온보딩(첫 실행: 이름·학년·유머 취향 3문항).

## 4. 데이터 모델 (Supabase Postgres, 6테이블)

```
curriculum_nodes  id, parent_id, level(subject|course|big|mid|fine), name, sort
workbooks         id, name, course_node_id(FK), created_at
problems          id, photo_path, ocr_text, fine_node_id(FK), workbook_id(FK),
                  difficulty(상|중|하|null), answer_text, has_solution_in_photo(bool),
                  status(pending_classify|active|cleared), cleared_at, cleared_by(child|parent),
                  created_at
attempts          id, problem_id(FK), tried_at, result(o|x), reasons(text[]),
                  memo, solution_photo_path(null 가능)
classifications   id, problem_id(FK), model, candidates(jsonb: [{label, confidence}×3]),
                  chosen_label, was_top1_correct(bool), created_at
study_sessions    id, date, workbook_id(FK), page_range, solved_count   -- v1은 테이블만(화면 없음), 리포트 분모용
```

- 오답 세대 = `count(attempts where result='x')` — 저장하지 않고 계산.
- `classifications`는 모델 정확도 추적·향후 개선용 로그.
- 사진은 Supabase Storage(비공개 버킷), DB에는 경로만.

## 5. AI 연동

- **호출 경로**: 클라이언트 → Supabase Edge Function → Gemini API. API 키는 Edge Function 환경변수에만 존재(앱 배포물에 미포함).
- **분류 함수** 입력: 사진 + 문제집의 과정에 해당하는 단원 체계 텍스트(curriculum_nodes에서 생성). 출력(JSON 강제): `{ocr_text, candidates:[{big, mid, fine, confidence}×3]}`.
- **모델**: `gemini-3-flash-preview` (정식 ID 출시 시 교체). 모델명·프롬프트는 함수 내 상수 — 교체 지점 1곳.
- **오늘의 카드 함수**: 하루 1회(앱 첫 오픈 시) — 입력: 최근 등록/클리어 요약 + 온보딩 취향. 출력: 유머 한 줄 + 구체적 칭찬 한 줄 + 오늘의 1문제 id. 당일 캐시.
- **벤치마크 회귀**: odap_kaggle/api_benchmark의 25장 세트를 모델·프롬프트 변경 시 회귀 테스트로 사용.

## 6. 동기부여 (v1)

- 오늘의 카드(유머+데이터 기반 칭찬+오늘의 1문제), 온보딩 취향 반영
- 클리어 체크 시 콘페티 연출 + 주간 클리어 카운트
- 주간 목표 달성 시 배지(부모 화면에 표시) — 보상 쿠폰은 v2

## 7. 기술 스택

| 층 | 선택 |
|---|---|
| 프론트 | React + Vite + TypeScript + Tailwind, vite-plugin-pwa, KaTeX(수식), Recharts(차트) |
| 백엔드 | Supabase 무료: Auth(구글)·Postgres·Storage·Edge Functions |
| 사진 | 업로드 전 클라이언트 압축(긴 변 1280px, ~200KB) → 무료 1GB로 ~5,000문제 |
| 오프라인 | Service Worker + IndexedDB 큐 |
| 배포 | Vercel/Netlify 무료 (정적 PWA) |

운영비: Supabase 0원 + Gemini 유료키 월 수백 원 수준(하루 10장 + 카드 1회). 무료 키는 일일 한도 리스크(벤치마크에서 확인)로 비권장.

## 8. v1 범위 확정

**포함**: 화면 6개 + 온보딩 + 설정, 오프라인 큐, 사진 압축, 수정/삭제, 데이터 내보내기(ZIP: 사진+CSV), 오늘의 카드, 클리어 연출
**제외(v2 후보)**: 리마인드 푸시, 부모 보상 쿠폰, study_sessions 입력 화면 + 강약점 LLM 리포트, AI 풀이 요청, 다중 프로필

## 9. 에러 처리

- 분류 실패(흐림/429/네트워크): "분류 대기" 상태 유지 + 재시도 버튼 + 재촬영 유도. 등록 자체는 항상 성공(분류는 비동기).
- top3에 정답 없음: "직접 선택" → 전체 단원 트리에서 선택. `classifications.was_top1_correct=false` 기록.
- 오프라인 충돌: 단일 사용자 가정, last-write-wins로 충분.
- Storage 한도 접근: 설정 화면에 사용량 표시.

## 10. 리스크 / 미해결

1. **미검증 단원**: 벤치마크 25장이 다항식·방정식·부등식 계열뿐. 경우의수·도형·집합·함수 사진으로 추가 검증 필요 (앱 사용 초기에 classifications 로그로 자연 검증됨).
2. iOS PWA 카메라/저장 권한 UX는 구현 단계에서 실기기 확인.
3. Gemini preview 모델 ID 변동 가능 → 교체 지점 1곳으로 격리해둠.

## 11. 테스트

- 단위: 오답 세대 계산, 필터/정렬, 동기화 큐 상태 전이
- 통합: 등록→분류→선택→저장 흐름 (Gemini 모킹), 오프라인→온라인 동기화
- AI 회귀: api_benchmark 25장 세트 (프롬프트/모델 변경 시)
- 실기기: 아이패드 사파리 PWA 설치·카메라·인쇄(PDF) 수동 점검
