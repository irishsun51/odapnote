import { supabase } from './supabase'

export interface Candidate { big: string; mid: string; fine: string; confidence: number }
export interface ClassifyResult { ocr_text: string; candidates: Candidate[] }

export function parseClassifyResponse(raw: unknown): ClassifyResult {
  const r = raw as Partial<ClassifyResult>
  if (!r || !Array.isArray(r.candidates) || r.candidates.length === 0)
    throw new Error('분류 응답 형식 오류')
  return { ocr_text: r.ocr_text ?? '', candidates: r.candidates.slice(0, 3) }
}

export async function classifyPhoto(photo: Blob, courseName: string): Promise<ClassifyResult> {
  const buf = new Uint8Array(await photo.arrayBuffer())
  let bin = ''
  buf.forEach((b) => (bin += String.fromCharCode(b)))
  const { data, error } = await supabase.functions.invoke('classify', {
    body: { photoBase64: btoa(bin), mime: 'image/jpeg', courseName },
  })
  if (error) throw error
  return parseClassifyResponse(data)
}
