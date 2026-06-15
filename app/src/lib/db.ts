import { supabase } from './supabase'
import type { Candidate } from './classify'
import { getFavLimit } from './settings'

export interface RegisterInput {
  photo: Blob
  ocrText: string
  candidates: Candidate[]
  chosen: Candidate
  workbookId: string
  difficulty: string | null
  reasons: string[]
  memo: string
  answerText: string
  hasSolutionInPhoto: boolean
}

export async function countFavorites(): Promise<number> {
  const { count } = await supabase
    .from('problems')
    .select('id', { count: 'exact', head: true })
    .not('favorited_at', 'is', null)
  return count ?? 0
}

export type ToggleFavResult = { ok: true; fav: boolean } | { ok: false; reason: 'limit'; limit: number }

// 즐겨찾기 토글. 켤 때만 등록 상한 체크 — 상한 도달 시 막음(밀어내기 X).
export async function toggleFavorite(id: string, currentlyFav: boolean): Promise<ToggleFavResult> {
  if (!currentlyFav) {
    const limit = getFavLimit()
    if ((await countFavorites()) >= limit) return { ok: false, reason: 'limit', limit }
  }
  const { error } = await supabase
    .from('problems')
    .update({ favorited_at: currentlyFav ? null : new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
  return { ok: true, fav: !currentlyFav }
}

export async function findFineNodeId(fineName: string, midName: string): Promise<string | null> {
  const { data } = await supabase
    .from('curriculum_nodes')
    .select('id, parent:parent_id(name)')
    .eq('level', 'fine')
    .eq('name', fineName)
  const rows = (data ?? []) as unknown as { id: string; parent: { name: string } | null }[]
  const hit = rows.find((r) => r.parent?.name === midName)
  return hit?.id ?? rows[0]?.id ?? null
}

export async function registerProblem(input: RegisterInput): Promise<string> {
  const path = `problems/${crypto.randomUUID()}.jpg`
  const { error: upErr } = await supabase.storage.from('photos').upload(path, input.photo, { contentType: 'image/jpeg' })
  if (upErr) throw upErr
  const fineNodeId = await findFineNodeId(input.chosen.fine, input.chosen.mid)
  const { data, error } = await supabase
    .from('problems')
    .insert({
      photo_path: path,
      ocr_text: input.ocrText,
      fine_node_id: fineNodeId,
      workbook_id: input.workbookId,
      difficulty: input.difficulty,
      answer_text: input.answerText || null,
      has_solution_in_photo: input.hasSolutionInPhoto,
      status: 'active',
    })
    .select('id')
    .single()
  if (error) throw error
  await supabase.from('classifications').insert({
    problem_id: data.id,
    model: 'gemini-3-flash-preview',
    candidates: input.candidates,
    chosen_label: input.chosen.fine,
    was_top1_correct: input.candidates[0]?.fine === input.chosen.fine,
  })
  return data.id
}
