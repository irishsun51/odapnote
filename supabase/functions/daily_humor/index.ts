const MODEL = 'gemini-3-flash-preview'

const JOKE_SCHEMA = {
  type: 'object',
  properties: { text: { type: 'string' } },
  required: ['text'],
}
const QUIZ_SCHEMA = {
  type: 'object',
  properties: { question: { type: 'string' }, answer: { type: 'string' } },
  required: ['question', 'answer'],
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const JOKE_PROMPT = `한국 고등학생이 피식 웃을 짧은 유머 한 줄을 만들어줘.
- 수학 주제가 아니어도 됨. 일상·학교·공부 공감 개그, 말장난, 가벼운 드립 환영.
- 억지스럽거나 교훈적인 명언은 금지. 25자 내외 한 문장. 끝에 이모지 1개 선택.
- 비속어·정치·혐오·특정인 비하 금지.
text 필드에 담아줘.`

const QUIZ_PROMPT = `한국 고등학생이 피식 웃을 넌센스 퀴즈 하나를 만들어줘.
- 정답은 말장난(동음이의·발음) 위주로 짧고 명쾌하게. 예) "세상에서 가장 뜨거운 과일은? → 천도복숭아", "왕이 넘어지면? → 킹콩"
- 너무 유명하거나 뻔한 건 피하고, 깔끔하게 떨어지는 걸로.
- 비속어·정치·혐오 금지.
question(물음표로 끝), answer(짧게) 필드에 담아줘.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { kind = 'joke' } = await req.json().catch(() => ({}))
    const isQuiz = kind === 'quiz'
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${Deno.env.get('GEMINI_API_KEY')}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: isQuiz ? QUIZ_PROMPT : JOKE_PROMPT }] }],
          generationConfig: {
            response_mime_type: 'application/json',
            response_json_schema: isQuiz ? QUIZ_SCHEMA : JOKE_SCHEMA,
            temperature: 1.3,
          },
        }),
      },
    )
    if (!res.ok) return new Response(await res.text(), { status: res.status, headers: CORS })
    const body = await res.json()
    const parsed = JSON.parse(body.candidates[0].content.parts[0].text)
    return new Response(JSON.stringify({ kind: isQuiz ? 'quiz' : 'joke', ...parsed }), {
      headers: { ...CORS, 'content-type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: CORS })
  }
})
