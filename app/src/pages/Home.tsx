import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'

export default function Home() {
  const [tab, setTab] = useState<'active' | 'cleared'>('active')
  const { data } = useQuery({
    queryKey: ['problems', tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', tab === 'active' ? 'active' : 'cleared')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })
  return (
    <div className="space-y-3 p-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('active')} className={`rounded-full border px-4 py-1 ${tab === 'active' ? 'bg-black text-white' : ''}`}>진행중</button>
        <button onClick={() => setTab('cleared')} className={`rounded-full border px-4 py-1 ${tab === 'cleared' ? 'bg-black text-white' : ''}`}>클리어</button>
      </div>
      {(data ?? []).map((p) => <ProblemCard key={p.id} p={p} />)}
      {(data ?? []).length === 0 && <p className="py-12 text-center text-gray-400">아직 등록된 문제가 없어요</p>}
      <Link to="/register" className="fixed bottom-6 right-6 flex h-16 w-16 items-center justify-center rounded-full bg-black text-3xl text-white">+</Link>
    </div>
  )
}
