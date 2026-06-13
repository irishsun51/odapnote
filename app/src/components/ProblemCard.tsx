import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { wrongCount } from '../lib/generations'
import { supabase } from '../lib/supabase'

export interface ProblemRow {
  id: string
  photo_path: string
  status: string
  created_at: string
  fine: { name: string; parent: { name: string } | null } | null
  attempts: { result: string }[]
}

export function useSignedUrl(path: string) {
  return useQuery({
    queryKey: ['signed', path],
    enabled: !!path,
    queryFn: async () =>
      (await supabase.storage.from('photos').createSignedUrl(path, 3600)).data?.signedUrl ?? '',
    staleTime: 50 * 60 * 1000,
  }).data
}

export default function ProblemCard({ p }: { p: ProblemRow }) {
  const url = useSignedUrl(p.photo_path)
  const n = wrongCount(p.attempts)
  return (
    <Link
      to={`/problem/${p.id}`}
      className="flex items-center gap-3.5 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-100 transition active:scale-[0.98]"
    >
      <img src={url ?? ''} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-stone-100 object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-stone-800">{p.fine?.name ?? '분류 대기'}</p>
        <p className="mt-0.5 truncate text-sm text-stone-400">
          {p.fine?.parent?.name ? `${p.fine.parent.name} · ` : ''}
          {new Date(p.created_at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
        </p>
      </div>
      {p.status === 'cleared'
        ? <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">클리어</span>
        : <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-500">✗ {n}회</span>}
    </Link>
  )
}
