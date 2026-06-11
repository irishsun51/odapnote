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
    <Link to={`/problem/${p.id}`} className="flex items-center gap-3 rounded-2xl border p-3">
      <img src={url ?? ''} alt="" className="h-16 w-16 rounded-lg bg-gray-100 object-cover" />
      <div className="flex-1">
        <p className="font-medium">{p.fine?.parent?.name ?? '분류 대기'}</p>
        <p className="text-sm text-gray-500">{new Date(p.created_at).toLocaleDateString()}</p>
      </div>
      {p.status === 'cleared'
        ? <span className="rounded-full bg-green-100 px-2 py-1 text-sm text-green-700">클리어</span>
        : <span className="rounded-full bg-red-100 px-2 py-1 text-sm text-red-700">✗{n}회</span>}
    </Link>
  )
}
