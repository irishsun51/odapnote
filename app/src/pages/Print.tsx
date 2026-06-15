import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useSignedUrl } from '../lib/useSignedUrl'
import { wrongCount } from '../lib/generations'
import { buildSubjectTree, collectFineIds, findNode, pathNames, type CurNode } from '../lib/curriculum'

const SUBJECT = '수학'

interface PrintRow {
  id: string
  photo_path: string
  status: string
  answer_text: string | null
  fine_node_id: string | null
  fine: { name: string; parent: { name: string } | null } | null
  attempts: { result: string }[]
}

interface PrintItem { no: number; url: string; answer: string | null; unit: string }

function SelectRow({ p, checked, onToggle }: { p: PrintRow; checked: boolean; onToggle: () => void }) {
  const url = useSignedUrl(p.photo_path)
  return (
    <label className="flex items-center gap-3 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-stone-100">
      <input type="checkbox" checked={checked} onChange={onToggle} className="chk h-5 w-5 shrink-0" />
      <img src={url ?? ''} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-stone-100 object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-800">{p.fine?.name ?? '분류 대기'}</p>
        <p className="truncate text-xs text-stone-400">
          {p.fine?.parent?.name ? `${p.fine.parent.name} · ` : ''}✗{wrongCount(p.attempts)}회
        </p>
      </div>
    </label>
  )
}

export default function Print() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const node = params.get('node') ?? ''
  const workbook = params.get('workbook') ?? ''
  const fav = params.get('fav') === '1'

  const [status, setStatus] = useState<'active' | 'all'>('active')
  // 기본 전체 선택. "해제된 id"만 추적하면 pool 변경 시 초기화 effect가 필요 없음(새 항목은 자동 선택).
  const [deselected, setDeselected] = useState<Set<string>>(new Set())
  const [includeAnswers, setIncludeAnswers] = useState(true)
  const [printData, setPrintData] = useState<PrintItem[] | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const { data: nodes } = useQuery({
    queryKey: ['curriculum'],
    staleTime: Infinity,
    queryFn: async () =>
      (await supabase.from('curriculum_nodes').select('id,parent_id,level,name,sort')).data as CurNode[],
  })

  const fineIds = useMemo(() => {
    if (!node) return null
    if (!nodes) return undefined // 아직 로딩 중
    const n = findNode(buildSubjectTree(nodes, {}, SUBJECT), node)
    return n ? collectFineIds(n) : []
  }, [node, nodes])

  const ready = !node || fineIds !== undefined
  const { data: pool } = useQuery({
    queryKey: ['print-pool', { node, workbook, fav, status, ids: fineIds ?? null }],
    enabled: ready,
    queryFn: async () => {
      let q = supabase
        .from('problems')
        .select('id, photo_path, status, answer_text, fine_node_id, fine:fine_node_id(name, parent:parent_id(name)), attempts(result)')
      if (workbook) q = q.eq('workbook_id', workbook)
      if (fav) q = q.not('favorited_at', 'is', null)
      if (fineIds && fineIds.length) q = q.in('fine_node_id', fineIds)
      if (status === 'active') q = q.eq('status', 'active')
      const { data, error } = await q.order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as PrintRow[]
    },
  })

  const items = useMemo(() => pool ?? [], [pool])
  const selectedCount = items.reduce((n, p) => (deselected.has(p.id) ? n : n + 1), 0)

  // 인쇄 데이터가 준비되면 이미지 로드 후 인쇄
  useEffect(() => {
    if (!printData) return
    const el = printRef.current
    const imgs = el ? Array.from(el.querySelectorAll('img')) : []
    const loaded = Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((r) => {
              img.addEventListener('load', () => r())
              img.addEventListener('error', () => r())
            }),
      ),
    )
    const timeout = new Promise<void>((r) => setTimeout(r, 4000))
    Promise.race([loaded, timeout]).then(() => {
      window.print()
      setPrintData(null)
    })
  }, [printData])

  const allChecked = items.length > 0 && selectedCount === items.length
  function toggle(id: string) {
    setDeselected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }
  function toggleAll() {
    setDeselected(allChecked ? new Set(items.map((p) => p.id)) : new Set())
  }

  async function doPrint() {
    const chosen = items.filter((p) => !deselected.has(p.id))
    if (!chosen.length) return
    const { data } = await supabase.storage.from('photos').createSignedUrls(chosen.map((c) => c.photo_path), 3600)
    const urlBy = new Map((data ?? []).map((d) => [d.path, d.signedUrl ?? '']))
    setPrintData(
      chosen.map((c, i) => ({
        no: i + 1,
        url: urlBy.get(c.photo_path) ?? '',
        answer: c.answer_text,
        unit: nodes && c.fine_node_id ? pathNames(nodes, c.fine_node_id).join(' > ') : (c.fine?.name ?? ''),
      })),
    )
  }

  return (
    <>
      <div className="no-print mx-auto min-h-screen max-w-md">
        <header className="flex items-center gap-3 px-5 pb-2 pt-6">
          <button onClick={() => nav(-1)} aria-label="뒤로" className="text-2xl leading-none text-stone-400">←</button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-800">시험지 출력</h1>
            <p className="text-xs text-stone-400">선택한 문제만 인쇄 · 프린터/PDF</p>
          </div>
        </header>

        <div className="space-y-3 px-5 pb-40 pt-2">
          <div className="inline-flex rounded-full bg-stone-200/60 p-1">
            <button
              onClick={() => setStatus('active')}
              className={`rounded-full px-4 py-1 text-sm font-medium transition ${status === 'active' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500'}`}
            >진행중</button>
            <button
              onClick={() => setStatus('all')}
              className={`rounded-full px-4 py-1 text-sm font-medium transition ${status === 'all' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500'}`}
            >전체</button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-stone-700">
              <input type="checkbox" checked={includeAnswers} onChange={(e) => setIncludeAnswers(e.target.checked)} className="chk h-4 w-4 shrink-0" />
              마지막 장에 정답·단원 표 포함
            </label>
            <button onClick={toggleAll} className="shrink-0 text-sm font-medium text-brand-600">
              {allChecked ? '전체 해제' : '전체 선택'}
            </button>
          </div>

          {items.map((p) => (
            <SelectRow key={p.id} p={p} checked={!deselected.has(p.id)} onToggle={() => toggle(p.id)} />
          ))}
          {items.length === 0 && <p className="py-20 text-center text-stone-400">출력할 오답이 없어요</p>}
        </div>

        <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-stone-100 bg-white/95 p-4 backdrop-blur">
          <button
            onClick={doPrint}
            disabled={selectedCount === 0}
            className="w-full rounded-xl bg-brand-600 py-3 font-medium text-white disabled:opacity-40"
          >
            출력 ({selectedCount})
          </button>
        </div>
      </div>

      {printData && (
        <div ref={printRef} className="print-area text-stone-900">
          <div className="mb-6 border-b-2 border-stone-400 pb-3 text-center">
            <h1 className="text-xl font-bold">오답 시험지</h1>
            <p className="mt-1 text-sm text-stone-500">
              {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          {printData.map((it) => (
            <div key={it.no} className="mb-6 break-inside-avoid">
              <p className="mb-1.5 font-bold">{it.no}.</p>
              <img src={it.url} alt="" className="w-full" style={{ maxHeight: '110mm', objectFit: 'contain' }} />
            </div>
          ))}
          {includeAnswers && (
            <div className="break-before-page">
              <h2 className="mb-3 text-lg font-bold">정답 · 단원</h2>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-stone-400 text-left">
                    <th className="w-12 py-1">번호</th>
                    <th className="w-20 py-1">정답</th>
                    <th className="py-1">단원</th>
                  </tr>
                </thead>
                <tbody>
                  {printData.map((it) => (
                    <tr key={it.no} className="border-b border-stone-200">
                      <td className="py-1">{it.no}</td>
                      <td className="py-1">{it.answer ?? '—'}</td>
                      <td className="py-1">{it.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
