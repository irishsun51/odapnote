import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { buildSubjectTree, type Counts, type CurNode, type TreeNode } from '../lib/curriculum'

const SUBJECT = '수학'

function Count({ node }: { node: TreeNode }) {
  if (node.total === 0) return null
  return (
    <Link
      to={`/category/${node.id}`}
      onClick={(e) => e.stopPropagation()}
      className="flex shrink-0 items-center gap-1 text-sm active:opacity-60"
    >
      <span>
        {node.active > 0 && <span className="font-semibold text-rose-500">{node.active}</span>}
        {node.active > 0 && <span className="text-stone-300"> / </span>}
        <span className="text-stone-400">{node.total}</span>
      </span>
      <span className="text-stone-300">›</span>
    </Link>
  )
}

function Row({ node, depth }: { node: TreeNode; depth: number }) {
  const hasKids = node.children.length > 0
  // 오답(진행중)이 있는 가지는 기본 펼침 — 어디에 밀린 오답이 있는지 바로 보이게
  const [open, setOpen] = useState(node.level !== 'fine' && node.active > 0)
  const isCourse = node.level === 'course'

  return (
    <div className={isCourse ? 'mt-1 border-t border-stone-100 pt-1 first:mt-0 first:border-0' : ''}>
      <div
        className="flex items-center gap-1 rounded-lg px-2 py-2 active:bg-stone-50"
        style={{ paddingLeft: 8 + depth * 20 }}
        onClick={() => hasKids && setOpen((o) => !o)}
      >
        <span className="w-4 shrink-0 text-center text-stone-400">
          {hasKids ? (open ? '▾' : '▸') : ''}
        </span>
        <span
          className={`truncate ${
            isCourse ? 'text-base font-bold text-stone-800' : depth === 1 ? 'font-semibold text-stone-800' : 'text-stone-700'
          }`}
        >
          {node.name}
        </span>
        <Count node={node} />
      </div>
      {open && hasKids && node.children.map((c) => <Row key={c.id} node={c} depth={depth + 1} />)}
    </div>
  )
}

export default function Categories() {
  const { data: nodes } = useQuery({
    queryKey: ['curriculum'],
    staleTime: Infinity,
    queryFn: async () =>
      (await supabase.from('curriculum_nodes').select('id,parent_id,level,name,sort')).data as CurNode[],
  })
  const { data: counts } = useQuery({
    queryKey: ['node-counts'],
    queryFn: async () => {
      const { data } = await supabase.from('problems').select('fine_node_id, status')
      const map: Record<string, Counts> = {}
      for (const r of (data ?? []) as { fine_node_id: string | null; status: string }[]) {
        if (!r.fine_node_id) continue
        const c = (map[r.fine_node_id] ??= { active: 0, total: 0 })
        c.total++
        if (r.status === 'active') c.active++
      }
      return map
    },
  })

  const tree = nodes && counts ? buildSubjectTree(nodes, counts, SUBJECT) : []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/" className="text-stone-400">←</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-800">단원별 오답</h1>
          <p className="text-xs text-stone-400">빨간 숫자가 진행중 오답 수예요</p>
        </div>
      </header>
      <div className="px-3 pb-24">
        {tree.map((n) => <Row key={n.id} node={n} depth={0} />)}
      </div>
    </div>
  )
}
