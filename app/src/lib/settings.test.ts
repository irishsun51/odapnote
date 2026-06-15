import { beforeEach, describe, expect, it } from 'vitest'
import {
  FAV_LIMIT_DEFAULT,
  HOME_LIMIT_DEFAULT,
  REASONS_DEFAULT,
  getFavLimit,
  getHomeLimit,
  getReasons,
  setFavLimit,
  setHomeLimit,
  setReasons,
} from './settings'

beforeEach(() => localStorage.clear())

describe('개수 설정', () => {
  it('미설정이면 기본값', () => {
    expect(getHomeLimit()).toBe(HOME_LIMIT_DEFAULT)
    expect(getFavLimit()).toBe(FAV_LIMIT_DEFAULT)
  })

  it('저장한 값을 읽는다', () => {
    setHomeLimit(10)
    setFavLimit(5)
    expect(getHomeLimit()).toBe(10)
    expect(getFavLimit()).toBe(5)
  })

  it('이상값(0·음수·NaN)이면 기본값으로 폴백', () => {
    localStorage.setItem('homeLimit', '0')
    expect(getHomeLimit()).toBe(HOME_LIMIT_DEFAULT)
    localStorage.setItem('favLimit', 'abc')
    expect(getFavLimit()).toBe(FAV_LIMIT_DEFAULT)
  })
})

describe('오답사유 설정', () => {
  it('미설정이면 기본 목록', () => {
    expect(getReasons()).toEqual(REASONS_DEFAULT)
  })

  it('저장한 목록을 읽는다', () => {
    setReasons(['실수', '암기'])
    expect(getReasons()).toEqual(['실수', '암기'])
  })

  it('빈 배열·깨진 값이면 기본 목록으로 폴백', () => {
    setReasons([])
    expect(getReasons()).toEqual(REASONS_DEFAULT)
    localStorage.setItem('reasons', '{not json')
    expect(getReasons()).toEqual(REASONS_DEFAULT)
  })
})
