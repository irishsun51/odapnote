import { describe, it, expect } from 'vitest'
import { HUMOR, pickHumor, pickTodayProblem, formatPraise, type RankItem } from './today'

describe('pickHumor', () => {
  it('seed로 결정적이고 풀 범위 안', () => {
    expect(pickHumor(0)).toBe(HUMOR[0])
    expect(pickHumor(5)).toBe(pickHumor(5))
    expect(pickHumor(HUMOR.length)).toBe(HUMOR[0])
    expect(pickHumor(-1)).toBe(HUMOR[HUMOR.length - 1])
  })
})

describe('pickTodayProblem', () => {
  const items: RankItem[] = [
    { id: 'a', name: 'A', wrong: 1 },
    { id: 'b', name: 'B', wrong: 4 },
    { id: 'c', name: 'C', wrong: 3 },
  ]
  it('빈 목록이면 null', () => {
    expect(pickTodayProblem([], 0)).toBeNull()
  })
  it('오답 많은 순 상위에서 선택', () => {
    // topN=1 → 항상 최다 오답(B)
    expect(pickTodayProblem(items, 0, 1)?.id).toBe('b')
    expect(pickTodayProblem(items, 7, 1)?.id).toBe('b')
  })
  it('seed로 상위 풀 안에서 로테이션', () => {
    const picks = [0, 1, 2].map((s) => pickTodayProblem(items, s, 2)?.id)
    // 상위 2개(B,C)만 등장
    expect(picks.every((id) => id === 'b' || id === 'c')).toBe(true)
  })
})

describe('formatPraise', () => {
  it('없으면 null', () => {
    expect(formatPraise([])).toBeNull()
  })
  it('1개·여러 번 틀림', () => {
    expect(formatPraise([{ name: '복소수', wrong: 3 }])).toContain('복소수 3번 만에 클리어')
  })
  it('1개·한 번에', () => {
    expect(formatPraise([{ name: '복소수', wrong: 1 }])).toContain('한 번에 클리어')
  })
  it('여러 개', () => {
    expect(formatPraise([{ name: 'A', wrong: 2 }, { name: 'B', wrong: 1 }])).toContain('2개나 클리어')
  })
})
