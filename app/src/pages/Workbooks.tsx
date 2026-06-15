import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import TrashIcon from '../components/TrashIcon'
import PencilIcon from '../components/PencilIcon'

interface Course { id: string; name: string }
interface Workbook { id: string; name: string; course_node_id: string; count: number }
interface RawWorkbook { id: string; name: string; course_node_id: string; problems: { count: number }[] }

export default function Workbooks() {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [courseId, setCourseId] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: courses } = useQuery({
    queryKey: ['courses'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase
        .from('curriculum_nodes')
        .select('id, name, sort')
        .eq('level', 'course')
        .order('sort')
      return (data ?? []) as Course[]
    },
  })

  const { data: workbooks } = useQuery({
    queryKey: ['workbooks-manage'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workbooks')
        .select('id, name, course_node_id, problems(count)')
        .order('created_at')
      if (error) throw error
      return ((data ?? []) as unknown as RawWorkbook[]).map((w) => ({
        id: w.id,
        name: w.name,
        course_node_id: w.course_node_id,
        count: w.problems?.[0]?.count ?? 0,
      })) as Workbook[]
    },
  })

  function refresh() {
    qc.invalidateQueries({ queryKey: ['workbooks-manage'] })
    qc.invalidateQueries({ queryKey: ['workbooks'] }) // 등록 화면 드롭다운
  }

  async function add() {
    const nm = name.trim()
    if (!nm || !courseId || busy) return
    setBusy(true)
    try {
      const { error } = await supabase.from('workbooks').insert({ name: nm, course_node_id: courseId })
      if (error) throw error
      setName('')
      refresh()
    } catch (e) {
      alert(`추가 실패: ${e}`)
    } finally {
      setBusy(false)
    }
  }

  async function saveRename(id: string) {
    const nm = editName.trim()
    if (!nm) { setEditingId(null); return }
    const { error } = await supabase.from('workbooks').update({ name: nm }).eq('id', id)
    setEditingId(null)
    if (error) { alert(`수정 실패: ${error.message}`); return }
    refresh()
  }

  async function remove(w: Workbook) {
    if (w.count > 0) {
      alert(`이 문제집에 오답 ${w.count}개가 있어 삭제할 수 없어요.\n먼저 오답의 문제집을 옮기거나 삭제하세요.`)
      return
    }
    if (!confirm(`'${w.name}' 문제집을 삭제할까요?`)) return
    const { error } = await supabase.from('workbooks').delete().eq('id', w.id)
    if (error) { alert(`삭제 실패: ${error.message}`); return }
    refresh()
  }

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/settings" className="text-stone-400">←</Link>
        <h1 className="text-xl font-bold tracking-tight text-stone-800">문제집 관리</h1>
      </header>

      <div className="space-y-6 px-5 pb-28 pt-3">
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-3 text-sm font-semibold text-stone-500">문제집 추가</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="문제집 이름 (예: 쎈 공통수학1)"
            className="w-full rounded-lg border border-stone-200 p-2"
          />
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-2 w-full rounded-lg border border-stone-200 p-2"
          >
            <option value="">과정 선택 (필수)</option>
            {(courses ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button
            onClick={add}
            disabled={busy || !name.trim() || !courseId}
            className="mt-3 w-full rounded-lg bg-brand-600 py-2.5 text-white disabled:opacity-40"
          >
            {busy ? '추가 중...' : '추가'}
          </button>
        </section>

        {(courses ?? []).map((course) => {
          const wbs = (workbooks ?? []).filter((w) => w.course_node_id === course.id)
          return (
            <section key={course.id}>
              <h2 className="mb-2 px-1 text-base font-bold text-stone-800">{course.name}</h2>
              {wbs.length === 0 ? (
                <p className="px-1 text-sm text-stone-400">아직 문제집이 없어요</p>
              ) : (
                <div className="space-y-2">
                  {wbs.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-100"
                    >
                      {editingId === w.id ? (
                        <>
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && saveRename(w.id)}
                            autoFocus
                            className="min-w-0 flex-1 rounded-lg border border-stone-200 p-1.5"
                          />
                          <button onClick={() => saveRename(w.id)} className="shrink-0 text-sm font-semibold text-brand-600">저장</button>
                          <button onClick={() => setEditingId(null)} className="shrink-0 text-sm text-stone-400">취소</button>
                        </>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 truncate font-medium text-stone-800">{w.name}</span>
                          {w.count > 0 ? (
                            <Link to={`/workbook/${w.id}`} className="shrink-0 text-xs font-semibold text-stone-500 active:text-brand-600">
                              오답 {w.count}
                            </Link>
                          ) : (
                            <span className="shrink-0 text-xs text-stone-300">오답 0</span>
                          )}
                          <button
                            onClick={() => { setEditingId(w.id); setEditName(w.name) }}
                            aria-label="이름 수정"
                            className="shrink-0 p-1 text-stone-400 active:text-brand-600"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => remove(w)}
                            aria-label="삭제"
                            className="shrink-0 p-1 text-stone-400 active:text-rose-500"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
