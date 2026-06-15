import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { wrongCount } from '../lib/generations'
import {
  daySeed,
  pickHumor,
  pickTodayProblem,
  formatPraise,
  type RankItem,
  type ClearItem,
} from '../lib/today'

interface Row {
  id: string
  fine: { name: string; parent: { name: string } | null } | null
  attempts: { result: string }[]
}

function dayBounds() {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  return { yStart: yesterday.toISOString(), tStart: today.toISOString() }
}

function todayStr() {
  return new Date().toLocaleDateString('en-CA') // YYYY-MM-DD (로컬)
}

type Daily =
  | { kind: 'joke'; text: string }
  | { kind: 'quiz'; question: string; answer: string }

export default function TodayCard() {
  const { yStart, tStart } = dayBounds()

  const { data: active } = useQuery({
    queryKey: ['today-active'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', 'active')
      if (error) throw error
      return data as unknown as Row[]
    },
  })

  const { data: cleared } = useQuery({
    queryKey: ['today-cleared', yStart],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('id, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
        .eq('status', 'cleared')
        .gte('cleared_at', yStart)
        .lt('cleared_at', tStart)
      if (error) throw error
      return data as unknown as Row[]
    },
  })

  const seed = daySeed()
  const date = todayStr()
  const kind: 'joke' | 'quiz' = seed % 2 === 0 ? 'joke' : 'quiz' // 유머날/퀴즈날 교대
  const [revealed, setRevealed] = useState(false)
  const { data: daily } = useQuery<Daily>({
    queryKey: ['daily', date, kind],
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => {
      const cached = localStorage.getItem(`daily:${date}`)
      if (cached) return JSON.parse(cached) as Daily
      const { data, error } = await supabase.functions.invoke('daily_humor', { body: { kind } })
      const d = data as Daily | null
      if (error || !d?.kind) throw error ?? new Error('no daily')
      localStorage.setItem(`daily:${date}`, JSON.stringify(d))
      return d
    },
  })
  // Gemini 응답 전/실패 시 정적 유머 폴백
  const fallback: Daily = { kind: 'joke', text: pickHumor(seed) }
  const content = daily ?? fallback

  const rank: RankItem[] = (active ?? []).map((r) => ({
    id: r.id,
    name: r.fine?.name ?? '분류 대기',
    wrong: wrongCount(r.attempts),
  }))
  const todays = pickTodayProblem(rank, seed)

  const clearItems: ClearItem[] = (cleared ?? []).map((r) => ({
    name: r.fine?.parent?.name ?? r.fine?.name ?? '오답',
    wrong: wrongCount(r.attempts),
  }))
  const praise = formatPraise(clearItems)

  return (
    <div className="space-y-2 rounded-2xl bg-brand-50 p-4 ring-1 ring-stone-200/70">
      {content.kind === 'joke' ? (
        <p className="font-semibold text-stone-800">{content.text}</p>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="block w-full text-left"
        >
          <p className="font-semibold text-stone-800">
            <span className="mr-1 rounded-full bg-brand-100 px-1.5 py-0.5 text-xs text-brand-700">넌센스</span>
            {content.question}
            <span className="ml-1 align-middle text-xs text-stone-400">{revealed ? '▴' : '▾'}</span>
          </p>
          {revealed && <p className="mt-1.5 text-sm text-stone-600">정답: {content.answer}</p>}
        </button>
      )}
      {praise && <p className="text-sm text-brand-700">{praise}</p>}
      {todays && (
        <Link
          to={`/problem/${todays.id}`}
          className="flex items-center justify-between gap-2 border-t border-brand-100 pt-2"
        >
          <span className="min-w-0 truncate font-semibold text-stone-800">
            <span className="mr-1 rounded-full bg-brand-100 px-1.5 py-0.5 text-xs text-brand-700">오늘의 1문제</span>
            {todays.name}
          </span>
          <span className="shrink-0 text-brand-600">→</span>
        </Link>
      )}
    </div>
  )
}
