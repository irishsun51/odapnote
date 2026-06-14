import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { buildCourseTree, type CurNode, type TreeNode } from '../lib/curriculum'

const COURSE = '공통수학1'

function CountBadge({ node }: { node: TreeNode }) {
  if (node.count === 0) return <span className="text-sm text-stone-300">0</span>
  return (
    <Link
      to={`/category/${node.id}`}
      className="rounded-full bg-rose-50 px-2 py-0.5 text-sm font-semibold text-rose-500"
    >
      {node.count}
    </Link>
  )
}

function Row({ node, depth }: { node: TreeNode; depth: number }) {
  const [open, setOpen] = useState(depth === 0)
  const hasKids = node.children.length > 0
  const isFine = node.level === 'fine'
  const nav = useNavigate()

  return (
    <div>
      <div
        className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 active:bg-stone-50"
        style={{ paddingLeft: 8 + depth * 16 }}
        onClick={() => (isFine ? node.count > 0 && nav(`/category/${node.id}`) : setOpen((o) => !o))}
      >
        <span className="flex min-w-0 items-center gap-1">
          {hasKids && <span className="text-stone-400">{open ? '▾' : '▸'}</span>}
          <span className={`truncate ${depth === 0 ? 'font-semibold text-stone-800' : 'text-stone-700'}`}>
            {node.name}
          </span>
        </span>
        <CountBadge node={node} />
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
    queryKey: ['active-counts'],
    queryFn: async () => {
      const { data } = await supabase.from('problems').select('fine_node_id').eq('status', 'active')
      const map: Record<string, number> = {}
      for (const r of (data ?? []) as { fine_node_id: string | null }[]) {
        if (r.fine_node_id) map[r.fine_node_id] = (map[r.fine_node_id] ?? 0) + 1
      }
      return map
    },
  })

  const tree = nodes && counts ? buildCourseTree(nodes, counts, COURSE) : []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/" className="text-stone-400">←</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-800">단원별 오답</h1>
          <p className="text-xs text-stone-400">{COURSE} · 숫자를 누르면 목록</p>
        </div>
      </header>
      <div className="px-3 pb-24">
        {tree.map((n) => <Row key={n.id} node={n} depth={0} />)}
      </div>
    </div>
  )
}
