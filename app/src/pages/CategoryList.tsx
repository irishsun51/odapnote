import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'
import PrinterIcon from '../components/PrinterIcon'
import { buildSubjectTree, findNode, collectFineIds, pathNames, type CurNode } from '../lib/curriculum'

const SUBJECT = '수학'

export default function CategoryList() {
  const { nodeId = '' } = useParams()

  const { data: nodes } = useQuery({
    queryKey: ['curriculum'],
    staleTime: Infinity,
    queryFn: async () =>
      (await supabase.from('curriculum_nodes').select('id,parent_id,level,name,sort')).data as CurNode[],
  })

  const tree = nodes ? buildSubjectTree(nodes, {}, SUBJECT) : []
  const node = findNode(tree, nodeId)
  const fineIds = node ? collectFineIds(node) : []
  const path = nodes ? pathNames(nodes, nodeId) : []

  const { data: list } = useQuery({
    queryKey: ['category-list', nodeId, fineIds.length],
    enabled: fineIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, favorited_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', 'active')
        .in('fine_node_id', fineIds)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })

  const items = list ?? []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="px-5 pb-2 pt-6">
        <div className="flex items-center gap-3">
          <Link to="/categories" className="text-stone-400">←</Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold tracking-tight text-stone-800">
              {path[path.length - 1] ?? '단원'}
            </h1>
            <p className="truncate text-xs text-stone-400">{path.join(' > ')}</p>
          </div>
          {items.length > 0 && (
            <Link
              to={`/print?node=${nodeId}`}
              aria-label="시험지 출력"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500 active:bg-stone-200"
            >
              <PrinterIcon className="h-5 w-5" />
            </Link>
          )}
        </div>
      </header>

      <div className="space-y-2.5 px-5 pb-28 pt-3">
        {items.map((p) => <ProblemCard key={p.id} p={p} />)}
        {items.length === 0 && (
          <p className="py-20 text-center text-stone-400">이 단원엔 진행중 오답이 없어요</p>
        )}
      </div>

      <Link
        to="/register"
        aria-label="문제 등록"
        className="fixed bottom-7 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-3xl font-light leading-none text-white shadow-lg shadow-brand-600/30 transition active:scale-95"
      >
        +
      </Link>
    </div>
  )
}
