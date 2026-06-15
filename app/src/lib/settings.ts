// 사용자 설정 단일 진입점. localStorage에 저장하고, 미설정/이상값이면 코드 상수로 폴백.
// (흩어진 localStorage 직접접근을 여기로 모음 — favLimit 키는 기존과 호환)

export const HOME_LIMIT_DEFAULT = 30
export const FAV_LIMIT_DEFAULT = 30
export const REASONS_DEFAULT = ['계산실수', '개념부족', '문제이해X', '시간부족']

const KEY = {
  homeLimit: 'homeLimit',
  favLimit: 'favLimit',
  reasons: 'reasons',
} as const

function readPositiveInt(key: string, fallback: number): number {
  const raw = localStorage.getItem(key)
  if (raw === null) return fallback
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

// 홈 목록(진행중/클리어)에 한 번에 불러올 개수
export function getHomeLimit(): number {
  return readPositiveInt(KEY.homeLimit, HOME_LIMIT_DEFAULT)
}
export function setHomeLimit(n: number): void {
  localStorage.setItem(KEY.homeLimit, String(n))
}

// 즐겨찾기 등록 상한 (도달 시 새로 못 찍게 막음)
export function getFavLimit(): number {
  return readPositiveInt(KEY.favLimit, FAV_LIMIT_DEFAULT)
}
export function setFavLimit(n: number): void {
  localStorage.setItem(KEY.favLimit, String(n))
}

// 오답사유 칩 목록 (재시도 기록·등록 화면 공용). DB 제약 없음(attempts.reasons는 text[]).
export function getReasons(): string[] {
  const raw = localStorage.getItem(KEY.reasons)
  if (!raw) return REASONS_DEFAULT
  try {
    const arr: unknown = JSON.parse(raw)
    if (Array.isArray(arr) && arr.length > 0 && arr.every((x) => typeof x === 'string')) {
      return arr as string[]
    }
  } catch {
    // 깨진 값이면 폴백
  }
  return REASONS_DEFAULT
}
export function setReasons(reasons: string[]): void {
  localStorage.setItem(KEY.reasons, JSON.stringify(reasons))
}
