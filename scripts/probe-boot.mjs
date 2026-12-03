// 启动阶段探针：分别统计「首屏加载」「登录跳转」「单次 SPA 切换」三个阶段的报错
const PW = process.env.PW_PATH || '/Users/sxx/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PW)

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const errors = []
let phase = 'boot'
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1680, height: 1000 } })).newPage()
page.on('pageerror', (e) => errors.push(`[${phase}] pageerror: ${e.message.split('\n')[0]}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${phase}] console.error: ${m.text().split('\n')[0]}`) })

await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(3500)
console.log(`阶段1 首屏加载: ${errors.length} 条`)
errors.forEach((e) => console.log('   - ' + e))

const before2 = errors.length
phase = 'login'
await page.waitForSelector('.demo-card', { timeout: 15000 })
await page.locator('.demo-card').first().click()
await page.waitForFunction(() => location.hash.includes('dashboard'), null, { timeout: 20000 })
await page.waitForTimeout(3000)
console.log(`\n阶段2 登录并跳转看板: ${errors.length - before2} 条`)
errors.slice(before2).forEach((e) => console.log('   - ' + e))

const before3 = errors.length
phase = 'nav'
await page.evaluate(() => { location.hash = '#/device/list' })
await page.waitForTimeout(2000)
console.log(`\n阶段3 看板 -> 设备列表: ${errors.length - before3} 条`)
errors.slice(before3).forEach((e) => console.log('   - ' + e))

const before4 = errors.length
await page.evaluate(() => { location.hash = '#/test/case' })
await page.waitForTimeout(2000)
console.log(`\n阶段4 设备列表 -> 测试用例: ${errors.length - before4} 条`)
errors.slice(before4).forEach((e) => console.log('   - ' + e))

// 打印一条完整堆栈
const full = errors.find((e) => e.includes('insertBefore'))
if (full) {
  const raw = await page.evaluate(() => window.__lastErr || '(no stack captured)')
  console.log('\n（如需堆栈见 puppeteer 捕获）')
  console.log(full)
}

await browser.close()
console.log(`\n合计 ${errors.length} 条`)
