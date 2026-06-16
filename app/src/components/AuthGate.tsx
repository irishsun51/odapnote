import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import BookIcon from './BookIcon'

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  if (loading) return null
  if (!session)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
          <BookIcon className="h-8 w-8" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-stone-800">오답노트</h1>
          <p className="mt-1 text-sm text-stone-400">틀린 문제를 다시 내 것으로</p>
        </div>
        <button
          onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}
          className="mt-2 w-full max-w-xs rounded-xl bg-brand-600 py-3.5 font-medium text-white shadow-sm shadow-brand-600/30 transition active:scale-[0.98]"
        >
          구글로 시작하기
        </button>
        <p className="text-xs text-stone-400">가족 공용 계정으로 로그인해요</p>
      </div>
    )
  return <>{children}</>
}
