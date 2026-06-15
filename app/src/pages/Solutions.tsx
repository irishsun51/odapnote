import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/image'
import { useSignedUrl } from '../lib/useSignedUrl'
import TrashIcon from '../components/TrashIcon'

interface Solution { id: string; photo_path: string; created_at: string }

function SolutionPhoto({ s, onDelete }: { s: Solution; onDelete: () => void }) {
  const url = useSignedUrl(s.photo_path)
  return (
    <div className="relative">
      <img src={url ?? ''} alt="정답 풀이" className="w-full rounded-xl bg-stone-100" />
      <button
        onClick={onDelete}
        aria-label="삭제"
        className="absolute right-2 top-2 rounded-full bg-white/90 p-2 text-stone-500 shadow active:text-rose-500"
      >
        <TrashIcon className="h-5 w-5" />
      </button>
    </div>
  )
}

export default function Solutions() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)

  const { data: list } = useQuery({
    queryKey: ['solutions', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('solutions')
        .select('id, photo_path, created_at')
        .eq('problem_id', id)
        .order('created_at')
      if (error) throw error
      return (data ?? []) as Solution[]
    },
  })

  function refresh() {
    qc.invalidateQueries({ queryKey: ['solutions', id] })
    qc.invalidateQueries({ queryKey: ['problem', id] }) // 상세 📎 카운트
  }

  async function add(file: File) {
    setBusy(true)
    try {
      const small = await compressImage(file)
      const path = `solutions/${crypto.randomUUID()}.jpg`
      const { error: upErr } = await supabase.storage.from('photos').upload(path, small, { contentType: 'image/jpeg' })
      if (upErr) throw upErr
      const { error } = await supabase.from('solutions').insert({ problem_id: id, photo_path: path })
      if (error) throw error
      refresh()
    } catch (e) {
      alert(`등록 실패: ${e}`)
    } finally {
      setBusy(false)
    }
  }

  async function remove(s: Solution) {
    if (!confirm('이 풀이 사진을 삭제할까요?')) return
    await supabase.storage.from('photos').remove([s.photo_path])
    const { error } = await supabase.from('solutions').delete().eq('id', s.id)
    if (error) { alert(`삭제 실패: ${error.message}`); return }
    refresh()
  }

  const items = list ?? []

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <button onClick={() => nav(-1)} aria-label="뒤로" className="text-2xl leading-none text-stone-400">←</button>
        <h1 className="text-xl font-bold tracking-tight text-stone-800">정답 풀이</h1>
      </header>

      <div className="space-y-3 px-5 pb-28 pt-3">
        <label className="block rounded-xl border-2 border-dashed border-stone-300 p-6 text-center text-stone-500 active:bg-stone-50">
          {busy ? '등록 중...' : '+ 풀이 사진 추가'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = '' }}
          />
        </label>
        {items.map((s) => <SolutionPhoto key={s.id} s={s} onDelete={() => remove(s)} />)}
        {items.length === 0 && <p className="py-16 text-center text-stone-400">아직 등록된 풀이가 없어요</p>}
      </div>
    </div>
  )
}
