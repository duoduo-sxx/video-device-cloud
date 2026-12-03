// 决定性实验：只在 SPA 内部切换路由（不做任何整页跳转），
// 用来判定 "insertBefore of null" 是真实缺陷还是测试脚手架的副作用。
const PW = process.env.PW_PATH || '/Users/sxx/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PW)

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const errors = []
let tag = 'boot'

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1680, height: 1000 } })).newPage()
page.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message.split('\n')[0]}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[${tag}] console.error: ${m.text().split('\n')[0]}`)
})

const routes = [
  '#/device/list', '#/firmware/version', '#/firmware/ota', '#/terminal/model', '#/terminal/matrix',
  '#/terminal/record', '#/test/case', '#/test/plan', '#/test/defect', '#/test/report',
  '#/service/workorder', '#/service/sla', '#/service/remote', '#/service/knowledge',
  '#/partner/customer', '#/partner/outlet', '#/partner/engineer',
  '#/analysis/compat', '#/analysis/device', '#/analysis/ota', '#/analysis/workorder', '#/analysis/defect',
  '#/system/dept', '#/system/user', '#/system/role', '#/system/dict', '#/system/log',
  '#/system/login-log', '#/system/notification', '#/system/setting', '#/profile', '#/profile/password',
  '#/device/list', '#/dashboard'
]

await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.demo-card', { timeout: 15000 })
tag = 'login'
await page.locator('.demo-card').first().click()
await page.waitForFunction(() => location.hash.includes('dashboard'), null, { timeout: 20000 })
await page.waitForTimeout(2000)
console.log('登录后 hash =', await page.evaluate(() => location.hash))

for (const h of routes) {
  tag = h
  await page.evaluate((x) => { location.hash = x }, h)
  await page.waitForTimeout(2200)
  const len = await page.evaluate(() => document.getElementById('app')?.innerHTML?.length ?? 0)
  console.log(`${len > 300 ? 'PASS' : 'FAIL'}  SPA 切换 ${h}  html=${len}  累计错误=${errors.length}`)
}

console.log(`\n=== SPA 内部导航累计错误 ${errors.length} 条 ===`)
errors.slice(0, 30).forEach((e) => console.log(' - ' + e))
await browser.close()
console.log(`\nRESULT=${errors.length === 0 ? 'CLEAN' : 'HAS_ISSUES'}`)
