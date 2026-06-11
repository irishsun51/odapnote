import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL ?? 'http://placeholder.local',
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'placeholder',
)
