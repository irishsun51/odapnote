import { readFileSync, writeFileSync } from 'node:fs'

const MAPPING = 'C:/Projects/odap/odap_kaggle/mid_class_mapping.json'
const OUT = new URL('../supabase/migrations/0002_curriculum_seed.sql', import.meta.url)

const MID_TO_BIG = {
  '1.다항식의연산': 'I.다항식', '2.나머지정리와인수분해': 'I.다항식',
  '3.복소수': 'II.방정식과부등식', '4.이차방정식': 'II.방정식과부등식',
  '5.이차함수와이차방정식': 'II.방정식과부등식', '6.여러가지방정식': 'II.방정식과부등식',
  '7.여러가지부등식': 'II.방정식과부등식', '8.경우의수': 'III.경우의수',
  '9.순열': 'III.경우의수', '10.조합': 'III.경우의수', '11.행렬과그연산': 'IV.행렬',
  '12.평면좌표': 'V.도형의방정식', '13.직선의방정식': 'V.도형의방정식',
  '14.원의방정식': 'V.도형의방정식', '15.도형의이동': 'V.도형의방정식',
  '16.집합': 'VI.집합과명제', '17.명제': 'VI.집합과명제', '18.증명': 'VI.집합과명제',
  '19.함수': 'VII.함수와그래프', '20.유리함수': 'VII.함수와그래프', '21.무리함수': 'VII.함수와그래프',
}
const BIG_TO_COURSE = {
  'I.다항식': '공통수학1', 'II.방정식과부등식': '공통수학1', 'III.경우의수': '공통수학1', 'IV.행렬': '공통수학1',
  'V.도형의방정식': '공통수학2', 'VI.집합과명제': '공통수학2', 'VII.함수와그래프': '공통수학2',
}
const esc = (s) => s.replaceAll("'", "''")
const mapping = JSON.parse(readFileSync(MAPPING, 'utf-8'))

const rows = []
const uuid = (() => { let n = 0; return () => `a0000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
const subjectId = uuid()
rows.push(`('${subjectId}', null, 'subject', '수학', 0)`)
const courseIds = {}
for (const c of Object.values(BIG_TO_COURSE)) {
  if (!courseIds[c]) {
    courseIds[c] = uuid()
    rows.push(`('${courseIds[c]}', '${subjectId}', 'course', '${c}', ${Object.keys(courseIds).length})`)
  }
}
const bigIds = {}
let sort = 0
for (const [mid, fines] of Object.entries(mapping)) {
  const big = MID_TO_BIG[mid]
  if (!bigIds[big]) {
    bigIds[big] = uuid()
    rows.push(`('${bigIds[big]}', '${courseIds[BIG_TO_COURSE[big]]}', 'big', '${esc(big)}', ${++sort})`)
  }
  const midId = uuid()
  rows.push(`('${midId}', '${bigIds[big]}', 'mid', '${esc(mid)}', ${++sort})`)
  fines.forEach((f, i) => rows.push(`('${uuid()}', '${midId}', 'fine', '${esc(f)}', ${i})`))
}
const sql = `insert into curriculum_nodes (id, parent_id, level, name, sort) values\n${rows.join(',\n')};\n`
writeFileSync(OUT, sql)
console.log(`rows: ${rows.length}`)
