import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'

// 최대 즐겨찾기 표시 개수 (설정 화면 생기면 연동)
const FAVORITE_LIMIT = Number(localStorage.getItem('favLimit')) || 30

export default function Favorites() {
  const { data } = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, favorited_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .not('favorited_at', 'is', null)
        .order('favorited_at', { ascending: false })
        .limit(FAVORITE_LIMIT)
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })
  const list = data ?? []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/" className="text-stone-400">←</Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-800">즐겨찾기</h1>
          <p className="text-xs text-stone-400">최근 {FAVORITE_LIMIT}개까지</p>
        </div>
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
