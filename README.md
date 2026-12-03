# 智能硬件多终端兼容管理系统与技术服务

面向智能硬件厂商的一体化研发与交付平台：覆盖**设备资产 → 固件与 OTA → 终端兼容性 → 兼容性测试 → 技术服务工单 → 客户与合作方 → 数据分析 → 系统管理**的全链路业务闭环。

- **形态**：Web 应用，架构上已预留桌面端（Electron / Tauri）打包能力
- **数据**：纯前端 + 全量 Mock，零后端依赖，开箱即跑
- **技术栈**：Vue 3.5 + TypeScript 5.6 + Vite 5 + Element Plus 2.8 + Pinia 2 + ECharts 5

---

## 一、快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器（默认 http://127.0.0.1:5173）
npm run dev

# 3. 生产构建（产物输出到 dist/）
npm run build

# 4. 本地预览构建产物
npm run preview

# 5. 类型检查
npm run type-check

# 6. Mock 接口冒烟测试（Node 直跑，不依赖浏览器）
node scripts/smoke-mock.cjs
```

### 演示账号

登录仅校验**账号是否存在**与账号状态（Mock 层不校验密码，任意密码可通过）。

| 账号 | 角色 | 可访问范围 |
| --- | --- | --- |
| `admin` | 超级管理员 | 全部功能与配置 |
| `sysadmin` | 系统管理员 | 组织 / 用户 / 角色 / 字典 / 日志 |
| `tester` | 兼容性测试工程师 | 终端机型库 / 兼容性矩阵 / 兼容性测试 |
| `firmware` | 固件研发工程师 | 固件版本库 / OTA / 远程配置 |
| `support` | 技术支持工程师 | 工单 / 远程协助 / 知识库 |
| `operator` | 产品运营 | 看板与报表（只读） |
| `customer` | 客户 | 名下设备 / 提交工单 |

> 切换账号可直观验证「菜单权限（`meta.roles`）+ 按钮权限（`v-permission`）」两级权限模型。

---

## 二、功能模块

| 模块 | 页面 | 说明 |
| --- | --- | --- |
| 工作台 | 1 | 总览指标、趋势图、待办、实时告警、快捷入口 |
| 设备资产管理 | 5 | 设备台账、设备详情、实时监控、分组与标签、远程配置 |
| 固件与 OTA | 7 | 固件版本库、版本详情、版本对比、OTA 任务、创建任务、任务详情、升级记录 |
| 终端与兼容性 | 5 | 终端类型、终端机型库、系统版本库、兼容性矩阵、兼容性记录 |
| 兼容性测试 | 8 | 测试计划、计划详情、用例执行、测试用例库、执行记录、缺陷管理、测试报告、报告详情 |
| 技术服务与工单 | 6 | 工单管理、工单详情、SLA 管理、远程协助、服务知识库、文章详情 |
| 客户与合作方 | 5 | 客户管理、客户详情、服务网点、工程师管理、工程师详情 |
| 数据分析 | 5 | 兼容性分析、设备分析、OTA 分析、工单分析、缺陷分析 |
| 系统管理 | 8 | 组织架构、用户管理、角色权限、数据字典、操作日志、登录日志、消息通知、系统设置 |
| 个人中心 | 2 | 个人资料 / 我的权限、修改密码 |

共 **56** 个页面组件。

---

## 三、目录结构

```
smart-hardware-compat-system/
├── index.html
├── vite.config.ts              # base:'./' + Hash 路由，保证 file:// 可用
├── tsconfig.json
├── public/favicon.svg
├── scripts/smoke-mock.cjs      # Mock 接口冒烟测试（Node 环境）
└── src/
    ├── api/
    │   ├── request.ts          # Axios 实例 + 自定义 Mock adapter + 统一拦截器
    │   └── modules/            # auth / asset / compat / service / system 五个域
    ├── assets/styles/          # variables / mixins / index（全局类与主题变量）
    ├── components/             # AppTable / AppSearchBar / AppPageHeader / AppDialog /
    │                           # AppStatCard / AppStatusTag / AppChart / AppEmpty /
    │                           # AppUpload / AppExportButton / AppThemeSwitch
    ├── composables/            # useTable / useDict / usePermission / useTheme
    ├── directives/permission.ts# v-permission 按钮级权限指令
    ├── layouts/                # 主框架：侧边菜单 / 面包屑 / 标签页 / 消息中心 / 产品线切换
    ├── mock/
    │   ├── db/                 # 8 个数据集，可复现伪随机生成（seed 固定）
    │   ├── handlers/           # 与 api/modules 一一对应的接口处理器
    │   └── helper.ts           # queryList：筛选 + 排序 + 分页一体化
    ├── platform/               # 桌面端适配层（IPlatformAdapter 接口 + web 实现）
    ├── router/                 # routes/index.ts（含 meta.roles 权限） + guard.ts
    ├── stores/modules/         # user / app / dict / tagsView / notification
    ├── types/                  # models / enums（字典） / 自动生成的 d.ts
    ├── utils/                  # request 辅助 / date / download / format / storage / tree / validate
    └── views/                  # 56 个业务页面
```

---

## 四、关键设计说明

### 1. 纯前端 Mock，但完全走真实 HTTP 语义

不使用 MSW / vite-plugin-mock / Service Worker —— 因为 Service Worker 在桌面端 `file://` 协议下不可用。

本项目采用**自研 Axios 自定义 adapter**：请求被 `request.ts` 中的 adapter 拦截，按 `method + url pattern` 匹配 `src/mock/handlers/*` 并直接返回数据。

- 业务代码写的是 `axios.get('/api/devices')`，与接入真实后端时的写法**完全一致**，替换 adapter 即可切换真后端
- 支持 URL 参数（`/devices/:id`）、query 解析、body 解析、统一延迟与错误抛出

### 2. 数据可复现

`src/mock/random.ts` 实现 mulberry32 伪随机引擎，seed 固定为 `20261013`。同一份代码每次生成的设备、工单、日志、图表数据完全一致，便于演示与回归。

### 3. 桌面端打包预留

- Vite `base: './'`（相对路径资源）
- 路由使用 `createWebHashHistory()`（`file://` 下无服务端无法处理 history 路由）
- `src/platform/` 定义 `IPlatformAdapter` 接口（打开外链 / 保存文件 / 窗口标题 / 系统通知 / 全屏等），当前由 `webAdapter` 实现；接入 Electron 时新增 `electron.ts` 并在 `platform/index.ts` 按环境分支即可，**业务代码零改动**
- 文件导出统一走 `utils/download.ts`，桌面端可替换为原生保存对话框

### 4. 权限模型

- **菜单权限**：路由 `meta.roles` 声明可访问角色，侧边菜单按此过滤
- **按钮权限**：`v-permission="'device:list:create'"` 指令，无权限时直接移除 DOM
- 超级管理员（`SUPER_ADMIN`）直接放行全部权限

### 5. 字典体系

`src/types/enums.ts` 内置 30+ 套业务字典（`product_line` / `device_status` / `compat_level` / `wo_status` / `sla_state` / `notification_level` …），配套：

```ts
dictLabel(dict, value)   // 取文案
dictColor(dict, value)   // 取颜色
dictType(dict, value)    // 取 Element Plus tag type
```

模板中直接用 `<AppStatusTag dict="device_status" :value="row.status" />` 渲染状态标签，颜色风格全站统一。

### 6. 列表页统一范式

所有列表页基于 `useTable<T>`：

```ts
const { loading, list, total, query, load, search, reset,
        handlePageChange, handleSizeChange, handleSortChange,
        exportData, reloadAfterDelete } = useTable<Device>({
  fetcher: (params) => deviceApi.page(params),
  initialQuery: { keyword: '', status: [] },
  defaultSort: { field: 'createdAt', order: 'desc' }
})
```

查询表单为独立强类型 `searchForm`，提交时 `Object.assign(query, searchForm, { page: 1 })` 后调 `search()`，导出统一用 `exportData(columns, filename)`。

### 7. 图表统一封装

`<AppChart :option="option" :height="280" />` 自动注入当前主题的 tooltip 背景、坐标轴与分割线颜色，深浅色主题切换时图表无需各自适配。

---

## 五、编码约定

| 约定 | 说明 |
| --- | --- |
| 组件命名 | 页面级 `defineOptions({ name })` 必须与路由 `name` **完全一致**，否则 keep-alive 缓存失效 |
| 表格插槽 | 行操作处理函数签名统一 `row: unknown`，函数体首行 `const x = row as XxxType` |
| 分页 | 用显式 `:page` / `:page-size` + `@update:page` / `@update:page-size`，不用 `v-model:page` |
| 日期区间 | `searchForm.dateRange: [] as string[]`，提交时 `join(',')`（Mock 的 `matchDateRange` 只认字符串） |
| 模板内联事件 | 不写参数类型标注，如 `(cmd) => onCommand(cmd, row)` |
| 校验规则 | 统一从 `utils/validate.ts` 取（`required` / `requiredSelect` / `phoneRule` / `snRule` / `passwordStrength` …） |
| 样式 | 优先用全局类 `.page-container` / `.app-card` / `.metric-row` / `.chart-row` / `.tnum` / `.mono` |

---

## 六、构建产物与桌面端

```bash
npm run build      # → dist/
```

因 `base: './'` + Hash 路由，`dist/index.html` 可直接用浏览器以 `file://` 打开验证。

接入 Electron 的推荐路径：

1. 新增 `src/platform/electron.ts` 实现 `IPlatformAdapter`（调用 preload 暴露的 `window.electronAPI`）
2. `src/platform/index.ts` 中按 `window.electronAPI` 是否存在切换实现
3. 用 Electron Builder / Tauri 将 `dist/` 作为静态资源加载

---

## 七、需求文档

完整的**功能清单、需求规格、技术规范、UI/UX 规范、数据模型规范与 AI 生成提示词**见同级目录：

```
../智能硬件多终端兼容管理系统/
├── README.md
├── 01-需求规格说明书.md
├── 02-技术规范与工程规范.md
├── 03-UI-UX设计规范.md
├── 04-数据模型与Mock数据规范.md
└── 05-AI生成提示词-完整版.md
```
