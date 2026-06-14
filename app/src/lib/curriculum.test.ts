import { describe, it, expect } from 'vitest'
import { buildSubjectTree, findNode, collectFineIds, pathNames, type CurNode } from './curriculum'

const nodes: CurNode[] = [
  { id: 's', parent_id: null, level: 'subject', name: '수학', sort: 0 },
  { id: 'c', parent_id: 's', level: 'course', name: '공통수학1', sort: 0 },
  { id: 'b1', parent_id: 'c', level: 'big', name: 'I.다항식', sort: 0 },
  { id: 'm1', parent_id: 'b1', level: 'mid', name: '1.연산', sort: 0 },
  { id: 'f1', parent_id: 'm1', level: 'fine', name: '곱셈공식', sort: 0 },
  { id: 'f2', parent_id: 'm1', level: 'fine', name: '나눗셈', sort: 1 },
  { id: 'b2', parent_id: 'c', level: 'big', name: 'II.방정식', sort: 1 },
  { id: 'm2', parent_id: 'b2', level: 'mid', name: '3.복소수', sort: 0 },
  { id: 'f3', parent_id: 'm2', level: 'fine', name: '켤레', sort: 0 },
]
const counts = { f1: { active: 2, total: 3 }, f3: { active: 1, total: 1 } } // f2=0/0

describe('buildSubjectTree', () => {
  const tree = buildSubjectTree(nodes, counts, '수학')
  it('최상위는 과정, 카운트 합산', () => {
    expect(tree.map((n) => n.name)).toEqual(['공통수학1'])
    expect(tree[0].level).toBe('course')
    expect(tree[0].active).toBe(3) // f1=2 + f3=1
    expect(tree[0].total).toBe(4) // f1=3 + f3=1
  })
  it('과정 아래 대분류 2개', () => {
    expect(tree[0].children.map((n) => n.name)).toEqual(['I.다항식', 'II.방정식'])
  })
  it('없는 과목이면 빈 배열', () => {
    expect(buildSubjectTree(nodes, counts, '없음')).toEqual([])
  })
  it('collectFineIds (대분류 하위)', () => {
    expect(collectFineIds(tree[0].children[0]).sort()).toEqual(['f1', 'f2'])
  })
  it('findNode', () => {
    expect(findNode(tree, 'm2')?.name).toBe('3.복소수')
    expect(findNode(tree, 'x')).toBeNull()
  })
})

describe('pathNames', () => {
  it('과정>대>중>세 경로 (과목 제외)', () => {
    expect(pathNames(nodes, 'f3')).toEqual(['공통수학1', 'II.방정식', '3.복소수', '켤레'])
    expect(pathNames(nodes, 'm1')).toEqual(['공통수학1', 'I.다항식', '1.연산'])
  })
})
