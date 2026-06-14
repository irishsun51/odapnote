export interface CurNode {
  id: string
  parent_id: string | null
  level: string // subject | course | big | mid | fine
  name: string
  sort: number
}

export interface TreeNode {
  id: string
  name: string
  level: string
  count: number
  children: TreeNode[]
}

// 과정(courseName) 아래 대>중>세 트리를 만들고, fine 카운트를 부모로 합산
export function buildCourseTree(
  nodes: CurNode[],
  fineCounts: Record<string, number>,
  courseName: string,
): TreeNode[] {
  const byParent = new Map<string, CurNode[]>()
  for (const n of nodes) {
    const k = n.parent_id ?? ''
    if (!byParent.has(k)) byParent.set(k, [])
    byParent.get(k)!.push(n)
  }
  const course = nodes.find((n) => n.level === 'course' && n.name === courseName)
  if (!course) return []

  const build = (n: CurNode): TreeNode => {
    const kids = (byParent.get(n.id) ?? [])
      .sort((a, b) => a.sort - b.sort)
      .map(build)
    const count =
      n.level === 'fine'
        ? fineCounts[n.id] ?? 0
        : kids.reduce((s, k) => s + k.count, 0)
    return { id: n.id, name: n.name, level: n.level, count, children: kids }
  }

  return (byParent.get(course.id) ?? [])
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

// flat 노드에서 id의 조상 경로 이름들 (자신 포함, 대>중>세 순)
export function pathNames(nodes: CurNode[], id: string): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const out: string[] = []
  let cur = byId.get(id)
  while (cur && cur.level !== 'course') {
    out.unshift(cur.name)
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined
  }
  return out
}
