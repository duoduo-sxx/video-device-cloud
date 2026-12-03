// 堆栈诊断：捕获 insertBefore 等 DOM 错误的完整调用栈
const PW = process.env.PW_PATH || '/Users/sxx/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PW)

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4199'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const ROUTES = (process.env.ROUTES || '#/terminal/type,#/device/list,#/test/case').split(',')

const errors = []
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1680, height: 1000 } })).newPage()
page.on('pageerror', (e) => errors.push(e.stack || e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.demo-card', { timeout: 20000 })
await page.locator('.demo-card').first().click()
await page.waitForFunction(() => location.hash.includes('dashboard'), null, { timeout: 20000 })
await page.waitForTimeout(1500)

for (const h of ROUTES) {
  await page.evaluate((x) => { location.hash = x }, h)
  await page.waitForTimeout(1800)
}

console.log(`共捕获 ${errors.length} 条错误`)
errors.slice(0, 4).forEach((s, i) => {
  console.log(`\n===== 错误 ${i + 1} =====`)
  console.log(s.split('\n').slice(0, 14).join('\n'))
})
await browser.close()
