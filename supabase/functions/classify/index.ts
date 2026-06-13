import { createClient } from 'jsr:@supabase/supabase-js@2'

const MODEL = 'gemini-3-flash-preview'
const SCHEMA = {
  type: 'object',
  properties: {
    ocr_text: { type: 'string' },
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          big: { type: 'string' },
          mid: { type: 'string' },
          fine: { type: 'string' },
          confidence: { type: 'number' },
        },
        required: ['big', 'mid', 'fine', 'confidence'],
      },
    },
  },
  required: ['ocr_text', 'candidates'],
}

async function taxonomyText(courseName: string): Promise<string> {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await db.rpc('taxonomy_for_course', { course_name: courseName })
  if (error) throw error
  return data as string
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { photoBase64, mime, courseName } = await req.json()
    const taxonomy = await taxonomyText(courseName)
    const system = `당신은 한국 고등학교 수학 문제 단원 분류 전문가입니다.
사진 속 '인쇄된 문제 본문'을 LaTeX($...$)로 전사하고, 아래 단원 체계에서 가능성 높은 순서로 후보 3개를 고르세요.
라벨은 체계의 텍스트를 그대로 복사하고, 손글씨 풀이는 무시하세요.
## 단원 체계
${taxonomy}`
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${Deno.env.get('GEMINI_API_KEY')}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents: [{ parts: [
            { inline_data: { mime_type: mime, data: photoBase64 } },
            { text: '이 사진의 문제를 전사하고 분류하세요.' },
          ] }],
          generationConfig: { response_mime_type: 'application/json', response_json_schema: SCHEMA },
        }),
      },
    )
    if (!res.ok) return new Response(await res.text(), { status: res.status, headers: CORS })
    const body = await res.json()
    const text = body.candidates[0].content.parts[0].text
    return new Response(text, { headers: { ...CORS, 'content-type': 'application/json' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: CORS })
  }
})
