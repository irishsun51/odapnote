import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useSignedUrl } from '../components/ProblemCard'

const REASONS = ['계산실수', '개념부족', '문제이해X', '시간부족']

interface AttemptRow {
  id: string
  tried_at: string
  result: 'o' | 'x'
  reasons: string[] | null
  memo: string | null
}

export default function ProblemDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [revealed, setRevealed] = useState(false)
  const [retry, setRetry] = useState<null | 'o' | 'x'>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [memo, setMemo] = useState('')

  const { data: p } = useQuery({
    queryKey: ['problem', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('*, fine:fine_node_id(name, parent:parent_id(name)), attempts(*)')
        .eq('id', id)
        .single()
      if (error) throw error
      return data
    },
  })
  const url = useSignedUrl(p?.photo_path ?? '')
  if (!p) return null
  const attempts = [...((p.attempts ?? []) as AttemptRow[])].sort((a, b) => a.tried_at.localeCompare(b.tried_at))

  async function saveAttempt() {
    await supabase.from('attempts').insert({
      problem_id: id, result: retry, reasons: retry === 'x' ? reasons : [], memo: memo || null,
    })
    setRetry(null)
    setReasons([])
    setMemo('')
    qc.invalidateQueries({ queryKey: ['problem', id] })
    qc.invalidateQueries({ queryKey: ['problems'] })
  }

  async function clearProblem(by: 'child' | 'parent') {
    await supabase
      .from('problems')
      .update({ status: 'cleared', cleared_at: new Date().toISOString(), cleared_by: by })
      .eq('id', id)
    qc.invalidateQueries({ queryKey: ['problems'] })
    nav('/')
  }

  return (
    <div className="space-y-4 p-4">
      <div className="relative" onClick={() => setRevealed(true)}>
        <img src={url ?? ''} alt="문제 사진" className={`w-full rounded-xl ${p.has_solution_in_photo && !revealed ? 'blur-lg' : ''}`} />
        {p.has_solution_in_photo && !revealed && (
          <p className="absolute inset-0 flex items-center justify-center font-medium">풀이 포함 — 탭해서 보기</p>
        )}
      </div>
      <p className="font-medium">
        {p.fine?.parent?.name} &gt; {p.fine?.name}
        {p.answer_text && ` · 정답 ${p.answer_text}`}
      </p>
      {p.ocr_text && (
        <details>
          <summary className="text-sm text-gray-500">전사 보기</summary>
          <p className="text-sm">{p.ocr_text}</p>
        </details>
      )}

      <div className="space-y-1 border-l-2 pl-3">
        {attempts.map((a) => (
          <p key={a.id} className="text-sm">
            <span className={a.result === 'o' ? 'text-green-600' : 'text-red-600'}>{a.result === 'o' ? '✓' : '✗'}</span>{' '}
            {new Date(a.tried_at).toLocaleDateString()} {a.reasons?.join(', ')} {a.memo}
          </p>
        ))}
        {attempts.length === 0 && <p className="text-sm text-gray-400">아직 재시도 기록이 없어요</p>}
      </div>

      {p.status === 'active' && (retry === null ? (
        <div className="flex gap-2">
          <button onClick={() => setRetry('o')} className="flex-1 rounded-xl border border-green-600 py-3 text-green-700">다시 풀었어요 ✓</button>
          <button onClick={() => setRetry('x')} className="flex-1 rounded-xl border border-red-600 py-3 text-red-700">또 틀렸어요 ✗</button>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border p-3">
          {retry === 'x' && (
            <div className="flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setReasons((pr) => (pr.includes(r) ? pr.filter((x) => x !== r) : [...pr, r]))}
                  className={`rounded-full border px-3 py-1 text-sm ${reasons.includes(r) ? 'border-blue-600 bg-blue-50' : ''}`}
                >{r}</button>
              ))}
            </div>
          )}
          <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" className="w-full rounded-xl border p-2" />
          <button onClick={saveAttempt} className="w-full rounded-xl bg-black py-2 text-white">기록 저장</button>
        </div>
      ))}
      {p.status === 'active' && (
        <div className="flex gap-2">
          <button onClick={() => clearProblem('child')} className="flex-1 rounded-xl bg-green-600 py-3 text-white">클리어 (본인)</button>
          <button onClick={() => clearProblem('parent')} className="flex-1 rounded-xl border border-green-600 py-3 text-green-700">클리어 (부모)</button>
        </div>
      )}
    </div>
  )
}
