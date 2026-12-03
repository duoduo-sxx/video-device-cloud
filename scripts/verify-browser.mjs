// 真实浏览器验收：启动本机 Chrome → 打开站点 → 登录 → 遍历路由 → 收集控制台报错
const PW = process.env.PW_PATH || '/Users/sxx/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PW)

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5199'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT = process.env.SHOT_DIR || '/tmp/wb-shots'

const errors = []
const warnings = []
let ctxTag = 'boot'

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage']
})
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1000 } })
const page = await ctx.newPage()

page.on('pageerror', (e) => errors.push(`[${ctxTag}][pageerror] ${e.message}`))
page.on('console', (m) => {
  const t = m.type()
  const text = m.text()
  if (t === 'error') errors.push(`[${ctxTag}][console.error] ${text}`)
  else if (t === 'warning') warnings.push(`[${ctxTag}] ${text}`)
})

const fails = []
function log(step, ok, extra = '') {
  if (!ok) fails.push(step)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${extra ? ' :: ' + extra : ''}`)
}

const routes = [
  ['设备台账', '#/dashboard'], ['设备列表', '#/device/list'], ['固件版本', '#/firmware/version'],
  ['OTA任务', '#/firmware/ota'], ['终端机型', '#/terminal/model'], ['兼容矩阵', '#/terminal/matrix'],
  ['兼容记录', '#/terminal/record'], ['测试用例', '#/test/case'], ['测试计划', '#/test/plan'],
  ['缺陷', '#/test/defect'], ['测试报告', '#/test/report'], ['工单', '#/service/workorder'],
  ['SLA', '#/service/sla'], ['远程协助', '#/service/remote'], ['知识库', '#/service/knowledge'],
  ['客户', '#/partner/customer'], ['服务网点', '#/partner/outlet'], ['工程师', '#/partner/engineer'],
  ['兼容分析', '#/analysis/compat'], ['设备分析', '#/analysis/device'], ['OTA分析', '#/analysis/ota'],
  ['工单分析', '#/analysis/workorder'], ['缺陷分析', '#/analysis/defect'], ['部门', '#/system/dept'],
  ['用户', '#/system/user'], ['角色', '#/system/role'], ['字典', '#/system/dict'],
  ['操作日志', '#/system/log'], ['登录日志', '#/system/login-log'], ['消息通知', '#/system/notification'],
  ['系统设置', '#/system/setting'], ['个人中心', '#/profile'], ['修改密码', '#/profile/password']
]

try {
  ctxTag = 'login'
  await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForTimeout(1200)

  const appHtmlLen = await page.evaluate(() => document.getElementById('app')?.innerHTML?.length ?? 0)
  log('应用挂载', appHtmlLen > 500, `#app innerHTML=${appHtmlLen}`)
  log('首屏 loading 已移除', await page.evaluate(() => !document.getElementById('app-loading')))
  log('页面标题', !!(await page.title()), await page.title())

  // 演示账号来自 mock，能渲染出来即说明 mock 拦截生效
  await page.waitForSelector('.demo-card', { timeout: 12000 }).catch(() => {})
  const demoCount = await page.locator('.demo-card').count()
  log('Mock 生效（演示账号卡片渲染）', demoCount > 0, `count=${demoCount}`)

  // 点第一张角色卡一键登录
  if (demoCount > 0) {
    ctxTag = 'login-submit'
    await page.locator('.demo-card').first().click()
    await page.waitForFunction(() => !location.hash.includes('/login'), null, { timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(2500)
    const hash = await page.evaluate(() => location.hash)
    log('登录成功并跳转', !hash.includes('/login'), `hash=${hash}`)
    log('看板指标卡渲染', (await page.locator('.app-stat-card').count()) > 0,
      `cards=${await page.locator('.app-stat-card').count()}`)
    log('ECharts 图表渲染', (await page.locator('canvas').count()) > 0,
      `canvas=${await page.locator('canvas').count()}`)
  }

  // 遍历全部路由（每页强制整页重载，同时覆盖深链场景）
  // 注意：销毁文档会让 Vue 的异步渲染回调打到已卸载的节点上，
  // 因此把「跳走瞬间」的报错单独记为 TEARDOWN，避免误判为页面缺陷。
  for (const [name, hash] of routes) {
    ctxTag = 'TEARDOWN'
    await page.goto('about:blank')
    await page.waitForTimeout(200)
    ctxTag = hash
    await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1600)
    const info = await page.evaluate(() => {
      const app = document.getElementById('app')
      return {
        len: app?.innerHTML?.length ?? 0,
        cards: document.querySelectorAll('.app-card, .app-stat-card').length,
        tables: document.querySelectorAll('.el-table').length,
        err: document.querySelectorAll('.el-message--error').length
      }
    })
    log(`${name} ${hash}`, info.len > 500 && info.err === 0, `html=${info.len} cards=${info.cards} table=${info.tables}`)
  }

  const fs = await import('node:fs')
  fs.mkdirSync(OUT, { recursive: true })
  for (const [name, hash] of [['dashboard', '#/dashboard'], ['matrix', '#/terminal/matrix'], ['compat-analysis', '#/analysis/compat']]) {
    ctxTag = 'TEARDOWN'
    await page.goto('about:blank')
    await page.waitForTimeout(200)
    ctxTag = `shot:${name}`
    await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2200)
    await page.screenshot({ path: `${OUT}/${name}.png` })
    console.log(`SHOT ${OUT}/${name}.png`)
  }
} catch (e) {
  errors.push(`[${ctxTag}][harness] ${e.message}`)
  console.log('FAIL  harness :: ' + e.message)
} finally {
  console.log(`\n=== 页面用例失败 ${fails.length} 项 ===`)
  fails.forEach((f) => console.log(' - ' + f))
  console.log(`\n=== 控制台错误 ${errors.length} 条 ===`)
  ;[...new Set(errors)].slice(0, 40).forEach((e) => console.log(' - ' + e))
  const uniqWarn = [...new Set(warnings)].filter((w) => !w.includes('DevTools'))
  console.log(`\n=== 控制台警告 ${uniqWarn.length} 条（去重） ===`)
  uniqWarn.slice(0, 15).forEach((e) => console.log(' - ' + e))
  await browser.close()
  console.log(`\nRESULT=${errors.length === 0 && fails.length === 0 ? 'CLEAN' : 'HAS_ISSUES'}`)
}
