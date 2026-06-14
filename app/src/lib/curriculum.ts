export interface CurNode {
  id: string
  parent_id: string | null
  level: string // subject | course | big | mid | fine
  name: string
  sort: number
}

export interface Counts {
  active: number // 진행중 오답수
  total: number // 전체 등록된 오답수
}

export interface TreeNode {
  id: string
  name: string
  level: string
  active: number
  total: number
  children: TreeNode[]
}

// 과목(subjectName) 아래 과정>대>중>세 트리를 만들고, fine 카운트를 부모로 합산.
// 최상위 노드 = 과정(공통수학1, 공통수학2, 고2 과목…)
export function buildSubjectTree(
  nodes: CurNode[],
  fineCounts: Record<string, Counts>,
  subjectName: string,
): TreeNode[] {
  const byParent = new Map<string, CurNode[]>()
  for (const n of nodes) {
    const k = n.parent_id ?? ''
    if (!byParent.has(k)) byParent.set(k, [])
    byParent.get(k)!.push(n)
  }
  const subject = nodes.find((n) => n.level === 'subject' && n.name === subjectName)
  if (!subject) return []

  const build = (n: CurNode): TreeNode => {
    const kids = (byParent.get(n.id) ?? [])
      .sort((a, b) => a.sort - b.sort)
      .map(build)
    const self = fineCounts[n.id] ?? { active: 0, total: 0 }
    const active =
      n.level === 'fine' ? self.active : kids.reduce((s, k) => s + k.active, 0)
    const total =
      n.level === 'fine' ? self.total : kids.reduce((s, k) => s + k.total, 0)
    return { id: n.id, name: n.name, level: n.level, active, total, children: kids }
  }

  return (byParent.get(subject.id) ?? [])
    .sort((a, b) => a.sort - b.sort)
    .map(build)
}

export function findNode(tree: TreeNode[], id: string): TreeNode | null {
  for (const n of tree) {
    if (n.id === id) return n
    const found = findNode(n.children, id)
    if (found) return found
  }
  return null
}

// 노드 하위의 모든 fine 노드 id (목록 필터용)
export function collectFineIds(node: TreeNode): string[] {
  if (node.level === 'fine') return [node.id]
  return node.children.flatMap(collectFineIds)
}

// flat 노드에서 id의 조상 경로 이름들 (자신 포함, 과정>대>중>세 순. 과목은 제외)
export function pathNames(nodes: CurNode[], id: string): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const out: string[] = []
  let cur = byId.get(id)
  while (cur && cur.level !== 'subject') {
    out.unshift(cur.name)
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined
  }
  return out
}
