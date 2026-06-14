export const HUMOR: string[] = [
  'sin아 cos아 너희 둘이 사귀냐, 왜 자꾸 같이 나와 💢',
  'x를 찾습니다. 본 사람 즉시 신고 바람 🔎',
  '"이 문제 5분컷" → 50분 후, 아직 1번 ⏳',
  '답지 보는 거 아니야, "검토"하는 거야 🤓',
  '분모가 0이면 우주가 터진대… 그만큼 조심하자 💥',
  '오답: 또 만났네, 우리 🫠',
  '계산실수는 실력 문제 아님, 손이 배신한 거임 ✋',
  '근의 공식 외우다 정작 내 인생 근은 못 구함 🥲',
  '시험지: "객관식인데 왜 주관식처럼 고민해?" 😏',
  '루트 안에 갇힌 숫자들… 구출 작전 개시 🦸',
  '졸다 깨니 샤프심만 다 닳아 있더라 😴',
  '수학아 우리 그만 싸우자. 이번엔 네가 져줘 🤝',
  '미분으로 잘게 쪼개고 적분으로 도로 붙이고… 그래서 뭐 했냐 🔁',
  '틀린 문제 = 다음 시험 예고편 🎬',
  '"아 이거 아는 건데"의 정체는 보통 모르는 거 🙃',
  '연필 잡으니 갑자기 방이 더러워 보이는 마법 🧹',
]

// 로컬 날짜 기준 정수 일련번호 (같은 날엔 같은 값)
export function daySeed(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86_400_000)
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

export function pickHumor(seed: number): string {
  return HUMOR[mod(seed, HUMOR.length)]
}

export interface RankItem {
  id: string
  name: string
  wrong: number
}

// 약점 집중: 오답 세대 많은 순 상위 topN 중 날짜로 로테이션
export function pickTodayProblem(items: RankItem[], seed: number, topN = 5): RankItem | null {
  if (items.length === 0) return null
  const sorted = [...items].sort((a, b) => b.wrong - a.wrong)
  const pool = sorted.slice(0, Math.min(topN, sorted.length))
  return pool[mod(seed, pool.length)]
}

export interface ClearItem {
  name: string
  wrong: number
}

// 어제 클리어가 있을 때만 칭찬 한 줄
export function formatPraise(items: ClearItem[]): string | null {
  if (items.length === 0) return null
  if (items.length === 1) {
    const c = items[0]
    return c.wrong >= 2
      ? `${c.name} ${c.wrong}번 만에 클리어, 멋진데? 🎉`
      : `${c.name} 한 번에 클리어, 멋진데? 🎉`
  }
  return `어제 ${items.length}개나 클리어했네, 대단한데? 🎉`
}
