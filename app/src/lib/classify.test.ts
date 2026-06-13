import { describe, it, expect } from 'vitest'
import { parseClassifyResponse } from './classify'

const ok = {
  ocr_text: '이차방정식 $x^2=1$',
  candidates: [
    { big: 'II.방정식과부등식', mid: '4.이차방정식', fine: '이차방정식의 풀이', confidence: 0.9 },
    { big: 'II.방정식과부등식', mid: '5.이차함수와이차방정식', fine: '이차함수의 최대, 최소', confidence: 0.06 },
    { big: 'I.다항식', mid: '1.다항식의연산', fine: '다항식의 전개', confidence: 0.04 },
  ],
}

describe('parseClassifyResponse', () => {
  it('정상 응답을 그대로 반환', () => {
    expect(parseClassifyResponse(ok).candidates).toHaveLength(3)
  })
  it('candidates 없으면 throw', () => {
    expect(() => parseClassifyResponse({ ocr_text: 'x' })).toThrow()
  })
  it('3개 초과면 3개로 자름', () => {
    const five = { ...ok, candidates: [...ok.candidates, ...ok.candidates.slice(0, 2)] }
    expect(parseClassifyResponse(five).candidates).toHaveLength(3)
  })
})
