import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'
import PrinterIcon from '../components/PrinterIcon'

export default function WorkbookList() {
  const { id = '' } = useParams()

  const { data: wb } = useQuery({
    queryKey: ['workbook', id],
    enabled: !!id,
    queryFn: async () =>
      (await supabase.from('workbooks').select('name').eq('id', id).single()).data as { name: string } | null,
  })

  const { data: list } = useQuery({
    queryKey: ['workbook-list', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, favorited_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('workbook_id', id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })

  const items = list ?? []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/workbooks" className="text-stone-400">←</Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight text-stone-800">{wb?.name ?? '문제집'}</h1>
          <p className="text-xs text-stone-400">오답 {items.length}개</p>
        </div>
        {items.length > 0 && (
          <Link
            to={`/print?workbook=${id}`}
            aria-label="시험지 출력"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500 active:bg-stone-200"
          >
            <PrinterIcon className="h-5 w-5" />
          </Link>
        )}
      </header>

      <div className="space-y-2.5 px-5 pb-28 pt-3">
        {items.map((p) => <ProblemCard key={p.id} p={p} />)}
        {items.length === 0 && (
          <p className="py-20 text-center text-stone-400">이 문제집엔 등록된 오답이 없어요</p>
        )}
      </div>
    </div>
  )
}
