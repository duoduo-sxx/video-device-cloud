// 快速探针：只走 10 条路由，判定 <transition> + <keep-alive> 组合是否崩坏
const PW = process.env.PW_PATH || '/Users/sxx/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PW)

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5199'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const ROUTES = (process.env.ROUTES || '#/device/list,#/firmware/version,#/terminal/model,#/test/case,#/test/plan,#/service/workorder,#/service/sla,#/partner/customer,#/system/user,#/dashboard').split(',')

const errors = []
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1680, height: 1000 } })).newPage()
page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]) })

await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.demo-card', { timeout: 20000 })
await page.locator('.demo-card').first().click()
await page.waitForFunction(() => location.hash.includes('dashboard'), null, { timeout: 20000 })
await page.waitForTimeout(1500)

let broken = false
for (const h of ROUTES) {
  const before = errors.length
  await page.evaluate((x) => { location.hash = x }, h)
  await page.waitForTimeout(1600)
  const info = await page.evaluate(() => {
    const content = document.querySelector('.layout__content')
    return {
      contentLen: content?.innerHTML?.length ?? 0,
      activeTag: document.querySelector('.tag-item.active .tag-title')?.textContent ?? '',
      text: (content?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70)
    }
  })
  // 内容区里必须真的渲染出页面容器
  const rendered = await page.evaluate(() => document.querySelectorAll('.layout__content .page-container, .layout__content .app-card, .layout__content .app-stat-card, .layout__content .el-card').length)
  const ok = rendered > 0
  if (!ok) broken = true
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${h.padEnd(22)} content=${String(info.contentLen).padStart(7)} 容器=${rendered} tag="${info.activeTag}" 新增错误=${errors.length - before} 累计=${errors.length}\n        ↳ 内容区文案: ${info.text}`)
}

console.log(`\n累计控制台错误 ${errors.length} 条；内容区是否曾渲染失败: ${broken}`)
;[...new Set(errors)].slice(0, 12).forEach((e) => console.log(' - ' + e))
await browser.close()
console.log(`\nRESULT=${errors.length === 0 && !broken ? 'CLEAN' : 'BROKEN'}`)
