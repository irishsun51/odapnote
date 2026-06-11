import { describe, it, expect } from 'vitest'
import { wrongCount } from './generations'

describe('wrongCount', () => {
  it('x 시도 수를 센다 (등록 자체는 1로 시작)', () => {
    expect(wrongCount([])).toBe(1)
    expect(wrongCount([{ result: 'o' }])).toBe(1)
    expect(wrongCount([{ result: 'x' }, { result: 'x' }, { result: 'o' }])).toBe(3)
  })
})
