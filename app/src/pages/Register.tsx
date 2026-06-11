import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { compressImage } from '../lib/image'
import { classifyPhoto, type ClassifyResult, type Candidate } from '../lib/classify'
import { registerProblem } from '../lib/db'
import { supabase } from '../lib/supabase'

const REASONS = ['계산실수', '개념부족', '문제이해X', '시간부족']
const DIFFS = ['상', '중', '하']

interface CropArea { x: number; y: number; width: number; height: number }

async function cropToBlob(src: string, area: CropArea) {
  const img = new Image()
  img.src = src
  await new Promise((r) => (img.onload = r))
  const canvas = document.createElement('canvas')
  canvas.width = area.width
  canvas.height = area.height
  canvas.getContext('2d')!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height)
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('crop'))), 'image/jpeg', 0.92))
}

export default function Register() {
  const nav = useNavigate()
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<CropArea | null>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [result, setResult] = useState<ClassifyResult | null>(null)
  const [chosen, setChosen] = useState<Candidate | null>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [diff, setDiff] = useState<string | null>(null)
  const [memo, setMemo] = useState('')
  const [answer, setAnswer] = useState('')
  const [hasSolution, setHasSolution] = useState(false)
  const [busy, setBusy] = useState(false)
  const { data: workbooks } = useQuery({
    queryKey: ['workbooks'],
    queryFn: async () => (await supabase.from('workbooks').select('id,name').order('created_at')).data ?? [],
  })
  const [workbookId, setWorkbookId] = useState<string>(() => localStorage.getItem('lastWorkbook') ?? '')

  const onCropDone = useCallback(async () => {
    if (!src || !area) return
    setBusy(true)
    try {
      const cropped = await cropToBlob(src, area)
      const small = await compressImage(cropped)
      setPhoto(small)
      const r = await classifyPhoto(small, '공통수학1')
      setResult(r)
      setChosen(r.candidates[0])
    } catch (e) {
      alert(`분류 실패: ${e}`)
    } finally {
      setBusy(false)
    }
  }, [src, area])

  async function save() {
    if (!photo || !result || !chosen || !workbookId) return
    setBusy(true)
    try {
      localStorage.setItem('lastWorkbook', workbookId)
      await registerProblem({
        photo, ocrText: result.ocr_text, candidates: result.candidates, chosen,
        workbookId, difficulty: diff, reasons, memo, answerText: answer, hasSolutionInPhoto: hasSolution,
      })
      nav('/')
    } catch (e) {
      alert(`저장 실패: ${e}`)
    } finally {
      setBusy(false)
    }
  }

  if (!src)
    return (
      <div className="p-6">
        <label className="block rounded-2xl border-2 border-dashed p-12 text-center text-lg">
          문제 사진 찍기 / 선택
          <input
            type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setSrc(URL.createObjectURL(f)) }}
          />
        </label>
      </div>
    )

  if (!result)
    return (
      <div className="p-4">
        <p className="mb-2 text-sm text-gray-500">문제 부분만 담기게 잘라주세요</p>
        <div className="relative h-96">
          <Cropper
            image={src} crop={crop} zoom={zoom}
            aspect={4 / 3}
            onCropChange={setCrop} onZoomChange={setZoom}
            onCropComplete={(_a, px) => setArea(px)}
          />
        </div>
        <button disabled={busy} onClick={onCropDone} className="mt-4 w-full rounded-xl bg-black py-3 text-white">
          {busy ? 'AI 분류 중...' : '잘라서 분류'}
        </button>
      </div>
    )

  return (
    <div className="space-y-4 p-4">
      <p className="font-medium">AI 추천 단원 (필수)</p>
      <div className="space-y-2">
        {result.candidates.map((c) => (
          <button
            key={c.fine} onClick={() => setChosen(c)}
            className={`block w-full rounded-xl border p-3 text-left ${chosen === c ? 'border-blue-600 bg-blue-50' : ''}`}
          >
            {c.big} &gt; {c.mid} &gt; {c.fine}
            <span className="ml-2 text-sm text-gray-500">{Math.round(c.confidence * 100)}%</span>
          </button>
        ))}
      </div>
      <select value={workbookId} onChange={(e) => setWorkbookId(e.target.value)} className="w-full rounded-xl border p-3">
        <option value="">문제집 선택</option>
        {(workbooks ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      <div className="flex flex-wrap gap-2">
        {REASONS.map((r) => (
          <button
            key={r} onClick={() => setReasons((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]))}
            className={`rounded-full border px-3 py-1 text-sm ${reasons.includes(r) ? 'border-blue-600 bg-blue-50' : ''}`}
          >{r}</button>
        ))}
        {DIFFS.map((d) => (
          <button
            key={d} onClick={() => setDiff(diff === d ? null : d)}
            className={`rounded-full border px-3 py-1 text-sm ${diff === d ? 'border-amber-600 bg-amber-50' : ''}`}
          >{d}</button>
        ))}
      </div>
      <details>
        <summary className="text-sm text-gray-500">메모 · 정답 (선택)</summary>
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="정답 (예: ③)" className="mt-2 w-full rounded-xl border p-3" />
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모" className="mt-2 w-full rounded-xl border p-3" />
      </details>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hasSolution} onChange={(e) => setHasSolution(e.target.checked)} />
        사진에 풀이가 보임 (재시도 때 가림)
      </label>
      <button
        disabled={busy || !chosen || !workbookId} onClick={save}
        className="w-full rounded-xl bg-black py-3 text-white disabled:opacity-40"
      >
        {busy ? '저장 중...' : '저장'}
      </button>
    </div>
  )
}
