// Load test for the Student Fee Ledger API. No dependencies; needs Node 18+ and a running, migrated backend.
//   node loadtest/loadtest.mjs [baseUrl]        (default http://localhost:8080; or set BASE_URL)
// Creates its own branches/programs/students, so it can be run against a scratch database repeatedly.
// Exit code is non-zero if any correctness check fails.

const BASE = process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:8080"
const tag = Date.now().toString(36)
let failures = 0
let seq = 0

async function call(method, path, body) {
  const t0 = performance.now()
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const ms = performance.now() - t0
  let json = null
  try { json = await res.json() } catch { /* empty body */ }
  return { status: res.status, json, ms }
}

/** Runs `total` jobs with at most `concurrency` in flight. */
async function pool(total, concurrency, job) {
  const out = new Array(total)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, async () => {
    while (next < total) { const i = next++; out[i] = await job(i) }
  }))
  return out
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
function check(name, ok, detail = "") {
  if (!ok) failures++
  console.log(`  [${ok ? "PASS" : "FAIL"}] ${name}${detail ? ` (${detail})` : ""}`)
}
function summary(name, results, wallMs) {
  const lat = results.map((r) => r.ms).sort((a, b) => a - b)
  const codes = {}
  for (const r of results) codes[r.status] = (codes[r.status] ?? 0) + 1
  console.log(`\n${name}`)
  console.log(`  requests ${results.length}, wall ${wallMs.toFixed(0)} ms, ${(results.length / (wallMs / 1000)).toFixed(1)} req/s`)
  console.log(`  latency ms: p50 ${pct(lat, 50).toFixed(1)}, p95 ${pct(lat, 95).toFixed(1)}, p99 ${pct(lat, 99).toFixed(1)}, max ${lat.at(-1).toFixed(1)}`)
  console.log(`  status codes: ${JSON.stringify(codes)}`)
}
async function timed(fn) { const t = performance.now(); const r = await fn(); return [r, performance.now() - t] }

async function setup(branchCount, students, fee) {
  const branches = []
  for (let i = 0; i < branchCount; i++) {
    const n = seq++
    const r = await call("POST", "/branches", { name: `LT ${tag} B${n}`, code: `${tag}-${n}`.slice(0, 20), city: "Dhaka" })
    if (r.status !== 201) throw new Error(`branch create failed: ${r.status} ${JSON.stringify(r.json)}`)
    branches.push(r.json)
  }
  const p = await call("POST", "/programs", { name: `LT ${tag} P${seq++}`, courses: [{ name: "Course A", currentFee: fee }] })
  if (p.status !== 201) throw new Error(`program create failed: ${p.status}`)
  const ids = []
  for (let i = 0; i < students; i++) {
    const s = await call("POST", "/students", {
      name: `LT Student ${i}`, mobile: "01700000000", branchId: branches[0].id,
      programId: p.json.id, courseIds: [p.json.courses[0].id], discountPercent: 0,
    })
    if (s.status !== 201) throw new Error(`student create failed: ${s.status} ${JSON.stringify(s.json)}`)
    ids.push(s.json.id)
  }
  return { branches, studentIds: ids }
}

console.log(`Load test against ${BASE}`)

// 1. Many cashiers, many students, several branches: throughput and receipt integrity.
{
  const { branches, studentIds } = await setup(3, 40, 100_000)
  const N = 600
  const [res, wall] = await timed(() => pool(N, 50, (i) =>
    call("POST", `/students/${studentIds[i % studentIds.length]}/payments`, { branchId: branches[i % branches.length].id, amount: 100 })))
  summary("Scenario 1: 600 payments, 40 students, 3 branches, 50 concurrent", res, wall)
  check("all payments accepted (201)", res.every((r) => r.status === 201))
  const byBranch = new Map()
  for (const r of res) (byBranch.get(r.json.branchId) ?? byBranch.set(r.json.branchId, []).get(r.json.branchId)).push(r.json.receiptNumber)
  const all = [...byBranch.values()].flat()
  check("every receipt is 10 digits", all.every((x) => /^\d{10}$/.test(x)))
  check("no duplicate receipt numbers", new Set(all).size === all.length)
  for (const [b, list] of byBranch) {
    const nums = list.map((x) => Number(x.slice(3))).sort((x, y) => x - y)
    check(`branch ${b}: sequence is gapless 1..${nums.length}`, nums.every((n, i) => n === i + 1))
    check(`branch ${b}: one prefix only`, new Set(list.map((x) => x.slice(0, 3))).size === 1)
  }
}

// 2. Overpayment race: 60 concurrent payments of 100 against a due of 1,000 -> exactly 10 may succeed.
{
  const { branches, studentIds } = await setup(1, 1, 1000)
  const [res, wall] = await timed(() => pool(60, 60, () =>
    call("POST", `/students/${studentIds[0]}/payments`, { branchId: branches[0].id, amount: 100 })))
  summary("Scenario 2: 60 concurrent payments of 100 on a student who owes 1,000", res, wall)
  const ok = res.filter((r) => r.status === 201).length
  const rejected = res.filter((r) => r.status === 422).length
  check("exactly 10 accepted", ok === 10, `accepted ${ok}`)
  check("the other 50 rejected with 422", rejected === 50, `rejected ${rejected}`)
  const detail = await call("GET", `/students/${studentIds[0]}`)
  check("final due is 0 (no overpayment)", detail.json.due === 0, `due ${detail.json.due}`)
}

// 3. Concurrent reversals of the same payment: exactly one may succeed.
{
  const { branches, studentIds } = await setup(1, 1, 1000)
  const pay = await call("POST", `/students/${studentIds[0]}/payments`, { branchId: branches[0].id, amount: 500 })
  const [res, wall] = await timed(() => pool(30, 30, () => call("POST", `/payments/${pay.json.paymentId}/reversal`, { reason: "load test" })))
  summary("Scenario 3: 30 concurrent reversals of one payment", res, wall)
  check("exactly one reversal succeeded", res.filter((r) => r.status === 201).length === 1)
  check("the rest returned 409", res.filter((r) => r.status === 409).length === 29)
}

// 4. Reads under load: student list and collection report.
{
  const { branches } = await setup(1, 5, 1000)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())
  const [res, wall] = await timed(() => pool(300, 30, (i) =>
    i % 2 ? call("GET", "/students") : call("GET", `/branches/${branches[0].id}/collections?date=${today}`)))
  summary("Scenario 4: 300 reads (student list / daily collection), 30 concurrent", res, wall)
  check("all reads returned 200", res.every((r) => r.status === 200))
}

console.log(failures === 0 ? "\nAll correctness checks passed." : `\n${failures} correctness check(s) FAILED.`)
process.exit(failures === 0 ? 0 : 1)
