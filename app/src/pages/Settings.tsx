import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import {
  FAV_LIMIT_DEFAULT,
  HOME_LIMIT_DEFAULT,
  getFavLimit,
  getHomeLimit,
  getReasons,
  setFavLimit,
  setHomeLimit,
  setReasons,
} from '../lib/settings'

export default function Settings() {
  const [home, setHome] = useState(String(getHomeLimit()))
  const [fav, setFav] = useState(String(getFavLimit()))
  const [reasons, setRs] = useState<string[]>(getReasons())
  const [draft, setDraft] = useState('')
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
  }, [])

  function commitNum(raw: string, dflt: number, save: (n: number) => void, set: (s: string) => void) {
    const n = parseInt(raw, 10)
    const v = Number.isInteger(n) && n > 0 ? n : dflt
    set(String(v))
    save(v)
  }

  function addReason() {
    const r = draft.trim()
    if (!r || reasons.includes(r)) {
      setDraft('')
      return
    }
    const next = [...reasons, r]
    setRs(next)
    setReasons(next)
    setDraft('')
  }

  function removeReason(r: string) {
    const next = reasons.filter((x) => x !== r)
    setRs(next)
    setReasons(next)
  }

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="flex items-center gap-3 px-5 pb-2 pt-6">
        <Link to="/" className="text-stone-400">←</Link>
        <h1 className="text-xl font-bold tracking-tight text-stone-800">설정</h1>
      </header>

      <div className="space-y-6 px-5 pb-28 pt-3">
        <Link
          to="/workbooks"
          className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100 active:bg-stone-50"
        >
          <span className="font-medium text-stone-800">문제집 관리</span>
          <span className="text-lg text-stone-300">›</span>
        </Link>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-3 text-sm font-semibold text-stone-500">개수</h2>
          <label className="flex items-center justify-between py-2">
            <span className="text-stone-800">홈 목록 표시 개수</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={home}
              onChange={(e) => setHome(e.target.value)}
              onBlur={(e) => commitNum(e.target.value, HOME_LIMIT_DEFAULT, setHomeLimit, setHome)}
              className="w-20 rounded-lg border border-stone-200 p-2 text-right"
            />
          </label>
          <label className="flex items-center justify-between py-2">
            <span className="text-stone-800">즐겨찾기 등록 제한</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={fav}
              onChange={(e) => setFav(e.target.value)}
              onBlur={(e) => commitNum(e.target.value, FAV_LIMIT_DEFAULT, setFavLimit, setFav)}
              className="w-20 rounded-lg border border-stone-200 p-2 text-right"
            />
          </label>
          <p className="mt-1 text-xs text-stone-400">등록 제한에 도달하면 새 즐겨찾기를 추가할 수 없어요.</p>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-3 text-sm font-semibold text-stone-500">오답사유</h2>
          <div className="flex flex-wrap gap-2">
            {reasons.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-700"
              >
                {r}
                <button
                  onClick={() => removeReason(r)}
                  aria-label={`${r} 삭제`}
                  className="text-stone-400 active:text-rose-500"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addReason()}
              placeholder="사유 추가"
              className="flex-1 rounded-lg border border-stone-200 p-2"
            />
            <button
              onClick={addReason}
              className="rounded-lg bg-brand-600 px-4 text-white active:bg-brand-700"
            >
              추가
            </button>
          </div>
          <p className="mt-2 text-xs text-stone-400">오답 등록·재시도 기록에서 고르는 사유 목록이에요.</p>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-2 text-sm font-semibold text-stone-500">계정</h2>
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-stone-800">{email ?? '—'}</span>
            <button
              onClick={() => supabase.auth.signOut()}
              className="shrink-0 text-sm font-medium text-stone-400 active:text-rose-500"
            >
              로그아웃
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
