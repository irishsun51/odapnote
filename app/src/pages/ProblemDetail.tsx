import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useSignedUrl } from '../lib/useSignedUrl'
import TreeIcon from '../components/TreeIcon'
import HeartIcon from '../components/HeartIcon'
import TrashIcon from '../components/TrashIcon'
import ClipIcon from '../components/ClipIcon'
import { pathNames, type CurNode } from '../lib/curriculum'
import { getReasons } from '../lib/settings'
import { toggleFavorite } from '../lib/db'

interface AttemptRow {
  id: string
  tried_at: string
  result: 'o' | 'x'
  reasons: string[] | null
  memo: string | null
  solution_photo_path: string | null
}

interface WorkbookRow {
  id: string
  name: string
  course_node_id: string
}

export default function ProblemDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [revealed, setRevealed] = useState(false)
  const [retry, setRetry] = useState<null | 'o' | 'x'>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [memo, setMemo] = useState('')
  const [wbDraft, setWbDraft] = useState<string | null>(null)

  const { data: p } = useQuery({
    queryKey: ['problem', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problems')
        .select('*, fine:fine_node_id(name, parent:parent_id(name)), attempts(*), solutions(count)')
        .eq('id', id)
        .single()
      if (error) throw error
      return data
    },
  })
  const { data: nodes } = useQuery({
    queryKey: ['curriculum'],
    staleTime: Infinity,
    queryFn: async () =>
      (await supabase.from('curriculum_nodes').select('id,parent_id,level,name,sort')).data as CurNode[],
  })
  const { data: workbooks } = useQuery({
    queryKey: ['workbooks-detail'],
    queryFn: async () =>
      ((await supabase.from('workbooks').select('id, name, course_node_id').order('created_at')).data ?? []) as WorkbookRow[],
  })
  const url = useSignedUrl(p?.photo_path ?? '')
  if (!p) return null
  const path = nodes ? pathNames(nodes, p.fine_node_id) : []
  const label = path.length ? path.join(' > ') : (p.fine?.name ?? '분류 대기')
  const attempts = [...((p.attempts ?? []) as AttemptRow[])].sort((a, b) => a.tried_at.localeCompare(b.tried_at))

  const solCount = ((p.solutions as { count: number }[] | undefined)?.[0]?.count) ?? 0

  // 문제집 변경: 같은 course 내 문제집끼리만 (분류 그대로 유효)
  const currentWb = (workbooks ?? []).find((w) => w.id === p.workbook_id)
  const sameCourseWbs = currentWb ? (workbooks ?? []).filter((w) => w.course_node_id === currentWb.course_node_id) : []
  const selectedWb = wbDraft ?? p.workbook_id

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

  async function toggleFav() {
    if (!id) return
    const res = await toggleFavorite(id, !!p?.favorited_at)
    if (!res.ok) {
      alert(`즐겨찾기가 꽉 찼어요 (최대 ${res.limit}개). 설정에서 제한을 늘리거나 다른 즐겨찾기를 해제하세요.`)
      return
    }
    qc.invalidateQueries({ queryKey: ['problem', id] })
    qc.invalidateQueries({ queryKey: ['favorites'] })
    qc.invalidateQueries({ queryKey: ['problems'] })
  }

  async function applyWorkbook() {
    if (!id || !wbDraft || wbDraft === p?.workbook_id) return
    const { error } = await supabase.from('problems').update({ workbook_id: wbDraft }).eq('id', id)
    if (error) { alert(`문제집 변경 실패: ${error.message}`); return }
    setWbDraft(null)
    qc.invalidateQueries({ queryKey: ['problem', id] })
    qc.invalidateQueries({ queryKey: ['problems'] })
  }

  async function deleteProblem() {
    if (!id) return
    if (!confirm('이 오답을 삭제할까요?\n사진과 재시도 기록도 모두 사라지고 되돌릴 수 없어요.')) return
    // DB는 attempts·classifications를 cascade로 지우지만, 스토리지 사진은 수동 제거
    const paths = [
      p?.photo_path,
      ...((p?.attempts ?? []) as AttemptRow[]).map((a) => a.solution_photo_path),
    ].filter((x): x is string => !!x)
    if (paths.length) await supabase.storage.from('photos').remove(paths)
    const { error } = await supabase.from('problems').delete().eq('id', id)
    if (error) { alert(`삭제 실패: ${error.message}`); return }
    qc.invalidateQueries({ queryKey: ['problems'] })
    qc.invalidateQueries({ queryKey: ['favorites'] })
    nav('/')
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
      <header className="flex items-center gap-2 pt-2">
        <button onClick={() => nav(-1)} aria-label="뒤로" className="text-2xl leading-none text-stone-400">←</button>
        <h1 className="text-xl font-bold tracking-tight text-stone-800">오답 상세</h1>
        <button
          onClick={toggleFav}
          aria-label={p.favorited_at ? '즐겨찾기 해제' : '즐겨찾기'}
          className={`p-1 ${p.favorited_at ? 'text-rose-400' : 'text-stone-300'}`}
        >
          <HeartIcon filled={!!p.favorited_at} className="h-6 w-6" />
        </button>
        <button
          onClick={deleteProblem}
          aria-label="삭제"
          className="ml-auto p-1 text-stone-300 active:text-rose-500"
        >
          <TrashIcon className="h-6 w-6" />
        </button>
      </header>
      <div className="relative" onClick={() => setRevealed(true)}>
        <img src={url ?? ''} alt="문제 사진" className={`w-full rounded-xl ${p.has_solution_in_photo && !revealed ? 'blur-lg' : ''}`} />
        {p.has_solution_in_photo && !revealed && (
          <p className="absolute inset-0 flex items-center justify-center font-medium">풀이 포함 — 탭해서 보기</p>
        )}
      </div>
      <div className="flex items-center gap-1.5 font-medium text-stone-800">
        <TreeIcon className="h-4 w-4 shrink-0 text-brand-600" />
        <span className="min-w-0 truncate">
          {label}
          {p.answer_text && ` · 정답 ${p.answer_text}`}
        </span>
        <Link
          to={`/problem/${id}/solutions`}
          title="정답 풀이"
          aria-label={solCount > 0 ? `정답 풀이 ${solCount}장` : '정답 풀이 등록'}
          className={`ml-auto flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 ${solCount > 0 ? 'text-brand-600' : 'text-stone-400'}`}
        >
          <ClipIcon className="h-4 w-4" />
          <span className="text-xs font-semibold">정답{solCount > 0 ? ` ${solCount}` : ''}</span>
        </Link>
      </div>

      {currentWb && (
        <div className="flex items-center gap-2">
          <select
            value={selectedWb}
            onChange={(e) => setWbDraft(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-stone-200 p-2 text-sm text-stone-700"
          >
            {sameCourseWbs.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          {selectedWb !== p.workbook_id && (
            <button
              onClick={applyWorkbook}
              className="shrink-0 rounded-lg bg-brand-600 px-3 py-2 text-sm text-white active:bg-brand-700"
            >
              변경
            </button>
          )}
        </div>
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
          <button onClick={() => setRetry('o')} className="flex-1 rounded-xl border border-green-600 py-3 text-sm text-green-700">다시 풀었어요 ✓</button>
          <button onClick={() => setRetry('x')} className="flex-1 rounded-xl border border-red-600 py-3 text-sm text-red-700">또 틀렸어요 ✗</button>
          <button onClick={() => clearProblem('child')} className="flex-1 rounded-xl bg-green-600 py-3 text-sm text-white">클리어</button>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border p-3">
          {retry === 'x' && (
            <div className="flex flex-wrap gap-2">
              {getReasons().map((r) => (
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
    </div>
  )
}
