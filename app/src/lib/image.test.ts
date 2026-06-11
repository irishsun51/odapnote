import { describe, it, expect } from 'vitest'
import { fitWithin } from './image'

describe('fitWithin', () => {
  it('긴 변을 max로 축소하고 비율 유지', () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 })
    expect(fitWithin(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 })
  })
  it('이미 작으면 그대로', () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 })
  })
})
