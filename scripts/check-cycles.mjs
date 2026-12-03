// 检测 src 下 ES 模块循环依赖，并标出「环上的顶层副作用」高风险点
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.cwd(), 'src')
const EXTS = ['.ts', '.tsx', '.vue', '.js']

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (EXTS.some((x) => p.endsWith(x))) out.push(p)
  }
  return out
}

function resolve(spec, fromFile) {
  let base
  if (spec.startsWith('@/')) base = path.join(ROOT, spec.slice(2))
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec)
  else return null
  for (const ext of ['', ...EXTS]) {
    const c = base + ext
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
  }
  for (const ext of EXTS) {
    const c = path.join(base, 'index' + ext)
    if (fs.existsSync(c)) return c
  }
  return null
}

const files = walk(ROOT)
const graph = new Map()

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8')
  const deps = []
  // 静态 import / export ... from
  const re = /(?:^|\n)\s*(?:import|export)\s[\s\S]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g
  let m
  while ((m = re.exec(src))) {
    const spec = m[1] || m[2]
    if (!spec) continue
    const r = resolve(spec, f)
    if (r) deps.push(r)
  }
  graph.set(f, deps)
}

// Tarjan 强连通分量
let idx = 0
const stack = []
const onStack = new Set()
const index = new Map()
const low = new Map()
const sccs = []

function strongconnect(v) {
  index.set(v, idx)
  low.set(v, idx)
  idx++
  stack.push(v)
  onStack.add(v)
  for (const w of graph.get(v) || []) {
    if (!index.has(w)) {
      strongconnect(w)
      low.set(v, Math.min(low.get(v), low.get(w)))
    } else if (onStack.has(w)) {
      low.set(v, Math.min(low.get(v), index.get(w)))
    }
  }
  if (low.get(v) === index.get(v)) {
    const comp = []
    let w
    do {
      w = stack.pop()
      onStack.delete(w)
      comp.push(w)
    } while (w !== v)
    sccs.push(comp)
  }
}

for (const v of graph.keys()) if (!index.has(v)) strongconnect(v)

const rel = (p) => path.relative(ROOT, p)
const cycles = sccs.filter((c) => c.length > 1)
console.log(`模块总数: ${graph.size}`)
console.log(`循环依赖分组: ${cycles.length}\n`)

// 判断模块是否有顶层副作用语句（粗略：顶层非 import/类型/函数/接口/const 简单字面量）
function topLevelSideEffects(file) {
  const src = fs.readFileSync(file, 'utf8')
  const lines = src.split('\n')
  const hits = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (!/^[A-Za-z_$]/.test(l)) continue // 顶层无缩进
    if (/^(import|export\s+(type|interface|const|function|default|enum|class)\b|const |let |var |function |\/\/|\/\*|\*|type |interface |declare )/.test(l)) {
      // export const X = foo() 这类顶层求值也算
      if (/^export\s+const\s+\w+\s*=\s*\w+\(/.test(l)) hits.push(i + 1)
      continue
    }
    hits.push(i + 1)
  }
  return hits
}

for (const c of cycles) {
  console.log('--- 环 ---')
  for (const f of c) {
    const se = topLevelSideEffects(f)
    console.log(`  ${rel(f)}${se.length ? `   ⚠️ 顶层语句行: ${se.slice(0, 8).join(', ')}` : ''}`)
  }
  console.log('')
}
