import { describe, it, expect } from 'vitest'
import { buildCourseTree, findNode, collectFineIds, pathNames, type CurNode } from './curriculum'

const nodes: CurNode[] = [
  { id: 'c', parent_id: null, level: 'course', name: '공통수학1', sort: 0 },
  { id: 'b1', parent_id: 'c', level: 'big', name: 'I.다항식', sort: 0 },
  { id: 'm1', parent_id: 'b1', level: 'mid', name: '1.연산', sort: 0 },
  { id: 'f1', parent_id: 'm1', level: 'fine', name: '곱셈공식', sort: 0 },
  { id: 'f2', parent_id: 'm1', level: 'fine', name: '나눗셈', sort: 1 },
  { id: 'b2', parent_id: 'c', level: 'big', name: 'II.방정식', sort: 1 },
  { id: 'm2', parent_id: 'b2', level: 'mid', name: '3.복소수', sort: 0 },
  { id: 'f3', parent_id: 'm2', level: 'fine', name: '켤레', sort: 0 },
]
const counts = { f1: 2, f3: 1 } // f2=0

describe('buildCourseTree', () => {
  const tree = buildCourseTree(nodes, counts, '공통수학1')
  it('대분류 2개, 부모 카운트 합산', () => {
    expect(tree.map((n) => n.name)).toEqual(['I.다항식', 'II.방정식'])
    expect(tree[0].count).toBe(2) // m1=2 (f1=2+f2=0)
    expect(tree[1].count).toBe(1) // m2=1 (f3)
  })
  it('없는 과정이면 빈 배열', () => {
    expect(buildCourseTree(nodes, counts, '없음')).toEqual([])
  })
  it('collectFineIds', () => {
    expect(collectFineIds(tree[0]).sort()).toEqual(['f1', 'f2'])
  })
  it('findNode', () => {
    expect(findNode(tree, 'm2')?.name).toBe('3.복소수')
    expect(findNode(tree, 'x')).toBeNull()
  })
})

describe('pathNames', () => {
  it('대>중>세 경로 (course 제외)', () => {
    expect(pathNames(nodes, 'f3')).toEqual(['II.방정식', '3.복소수', '켤레'])
    expect(pathNames(nodes, 'm1')).toEqual(['I.다항식', '1.연산'])
  })
})
