import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import ProblemCard, { type ProblemRow } from '../components/ProblemCard'
import TodayCard from '../components/TodayCard'
import TreeIcon from '../components/TreeIcon'
import HeartIcon from '../components/HeartIcon'
import GearIcon from '../components/GearIcon'
import PrinterIcon from '../components/PrinterIcon'
import { getHomeLimit } from '../lib/settings'

export default function Home() {
  const [tab, setTab] = useState<'active' | 'cleared'>('active')
  const { data } = useQuery({
    queryKey: ['problems', tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, photo_path, status, created_at, favorited_at, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', tab === 'active' ? 'active' : 'cleared')
        .order('created_at', { ascending: false })
        .limit(getHomeLimit())
      if (error) throw error
      return data as unknown as ProblemRow[]
    },
  })
  const list = data ?? []
  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-start justify-between px-5 pb-1 pt-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-800">오답노트</h1>
          <p className="mt-1 text-sm text-stone-400">틀린 문제를 다시 내 것으로</p>
        </div>
        <Link
          to="/settings"
          aria-label="설정"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 active:bg-stone-100"
        >
          <GearIcon className="h-5 w-5" />
        </Link>
      </header>

      <div className="px-5 pt-4">
        <TodayCard />
      </div>

      <div className="flex items-center justify-between px-5 pt-4">
        <div className="inline-flex rounded-full bg-stone-200/60 p-1">
          <button
            onClick={() => setTab('active')}
            className={`rounded-full px-5 py-1.5 text-sm font-medium transition ${tab === 'active' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500'}`}
          >
            진행중
          </button>
          <button
            onClick={() => setTab('cleared')}
            className={`rounded-full px-5 py-1.5 text-sm font-medium transition ${tab === 'cleared' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500'}`}
          >
            클리어
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/categories"
            aria-label="단원별 오답"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-400 active:bg-sky-100"
          >
            <TreeIcon className="h-5 w-5" />
          </Link>
          <Link
            to="/favorites"
            aria-label="즐겨찾기"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-400 active:bg-rose-100"
          >
            <HeartIcon className="h-5 w-5" />
          </Link>
          <Link
            to="/print"
            aria-label="시험지 출력"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-100 text-stone-500 active:bg-stone-200"
          >
            <PrinterIcon className="h-5 w-5" />
          </Link>
        </div>
      </div>

      <div className="space-y-2.5 px-5 pb-28 pt-4">
        {list.map((p) => <ProblemCard key={p.id} p={p} />)}
        {list.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-24 text-center">
            <span className="text-4xl">{tab === 'active' ? '🌱' : '🎉'}</span>
            <p className="text-stone-400">{tab === 'active' ? '아직 등록된 문제가 없어요' : '클리어한 문제가 없어요'}</p>
          </div>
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
