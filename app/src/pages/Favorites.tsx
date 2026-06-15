import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'
import PrinterIcon from '../components/PrinterIcon'
import { getFavLimit } from '../lib/settings'

export default function Favorites() {
  const favLimit = getFavLimit()
  const { data } = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, favorited_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .not('favorited_at', 'is', null)
        .order('favorited_at', { ascending: false })
        .limit(favLimit)
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })
  const list = data ?? []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/" className="text-stone-400">←</Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold tracking-tight text-stone-800">즐겨찾기</h1>
          <p className="text-xs text-stone-400">최대 {favLimit}개까지</p>
        </div>
        {list.length > 0 && (
          <Link
            to="/print?fav=1"
            aria-label="시험지 출력"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500 active:bg-stone-200"
          >
            <PrinterIcon className="h-5 w-5" />
          </Link>
        )}
      </header>
      <div className="space-y-2.5 px-5 pb-28 pt-3">
        {list.map((p) => <ProblemCard key={p.id} p={p} />)}
        {list.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-24 text-center">
            <span className="text-4xl">💛</span>
            <p className="text-stone-400">하트를 눌러 따로 모아둘 수 있어요</p>
          </div>
        )}
      </div>
    </div>
  )
}
