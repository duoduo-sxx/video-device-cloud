<template>
  <div class="page-container dashboard">
    <AppPageHeader title="工作台" :subtitle="subtitle">
      <template #actions>
        <el-select
          :model-value="appStore.productLineCode"
          placeholder="全部产品线"
          clearable
          style="width: 150px"
          @update:model-value="(v: string) => appStore.setProductLine(v || '')"
        >
          <el-option label="全部产品线" value="" />
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
        <el-button :loading="loading" @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :sm="12" :md="8" :lg="6" :xl="6">
        <AppStatCard
          :label="m.label"
          :value="m.value"
          :suffix="m.suffix"
          :icon="m.icon"
          :color="m.color"
          :trend="m.trend"
          :decimals="m.decimals"
          :tip="m.tip"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 30 天设备在线趋势</span>
            <span class="text-secondary">设备总数 {{ overview.deviceTotal }} 台</span>
          </div>
          <AppChart :option="onlineTrendOption" :height="300" :loading="loading" :empty="!charts.onlineTrend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">兼容性等级分布</span>
            <el-button link type="primary" size="small" @click="router.push('/terminal/matrix')">查看矩阵</el-button>
          </div>
          <AppChart :option="compatOption" :height="300" :loading="loading" :empty="!charts.compatDistribution.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 12 个月工单量趋势</span>
            <el-button link type="primary" size="small" @click="router.push('/analysis/workorder')">工单分析</el-button>
          </div>
          <AppChart :option="woTrendOption" :height="280" :loading="loading" :empty="!charts.woTrend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">OTA 升级成功率</span>
            <el-button link type="primary" size="small" @click="router.push('/analysis/ota')">OTA 分析</el-button>
          </div>
          <AppChart :option="otaOption" :height="280" :loading="loading" :empty="!charts.otaSuccess.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">我的待办</span>
            <el-tag size="small" type="warning" effect="light">共 {{ todoTotal }} 项</el-tag>
          </div>

          <el-tabs v-model="todoTab">
            <el-tab-pane :label="`待处理工单 (${todos.workorders.length})`" name="workorder">
              <div v-if="!todos.workorders.length" class="mini-empty">暂无待处理工单</div>
              <div
                v-for="w in todos.workorders"
                :key="w.id"
                class="todo-item"
                @click="router.push(`/service/workorder-detail/${w.id}`)"
              >
                <AppStatusTag dict="wo_priority" :value="w.priority" />
                <div class="todo-item__body">
                  <div class="t">{{ w.title }}</div>
                  <div class="m">
                    <span>{{ w.id }}</span>
                    <span>{{ w.customerName }}</span>
                    <span>解决时限 {{ formatDateTime(w.resolveDeadline, 'MM-DD HH:mm') }}</span>
                  </div>
                </div>
                <AppStatusTag dict="sla_state" :value="w.slaState" />
              </div>
            </el-tab-pane>

            <el-tab-pane :label="`待执行计划 (${todos.plans.length})`" name="plan">
              <div v-if="!todos.plans.length" class="mini-empty">暂无待执行测试计划</div>
              <div v-for="p in todos.plans" :key="p.id" class="todo-item" @click="router.push(`/test/plan-detail/${p.id}`)">
                <AppStatusTag dict="plan_status" :value="p.status" />
                <div class="todo-item__body">
                  <div class="t">{{ p.name }}</div>
                  <div class="m">
                    <span>{{ p.id }}</span>
                    <span>进度 {{ p.progress.executed }}/{{ p.progress.total }}</span>
                    <span>截止 {{ p.endDate }}</span>
                  </div>
                </div>
                <el-progress type="circle" :percentage="progressOf(p.progress)" :width="42" :stroke-width="4" />
              </div>
            </el-tab-pane>

            <el-tab-pane :label="`待执行 OTA (${todos.pendingOta.length})`" name="ota">
              <div v-if="!todos.pendingOta.length" class="mini-empty">暂无待执行 OTA 任务</div>
              <div
                v-for="t in todos.pendingOta"
                :key="t.id"
                class="todo-item"
                @click="router.push(`/firmware/ota-detail/${t.id}`)"
              >
                <AppStatusTag dict="ota_strategy" :value="t.strategy" />
                <div class="todo-item__body">
                  <div class="t">{{ t.name }}</div>
                  <div class="m">
                    <span>{{ t.id }}</span>
                    <span>覆盖 {{ t.deviceTotal }} 台</span>
                    <span>{{ formatDateTime(t.createdAt) }}</span>
                  </div>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
      </el-col>

      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">实时告警</span>
            <div class="alarm-counts">
              <el-tag size="small" type="danger" effect="light">错误 {{ alarmCounts.error }}</el-tag>
              <el-tag size="small" type="warning" effect="light">警告 {{ alarmCounts.warning }}</el-tag>
            </div>
          </div>
          <el-scrollbar max-height="360px">
            <div v-if="!alarmList.length" class="mini-empty">暂无告警</div>
            <div v-for="a in alarmList" :key="a.id" class="alarm-item" @click="gotoAlarm(a)">
              <el-icon :class="a.level === 'ERROR' ? 'text-danger' : 'text-warning'">
                <component :is="a.level === 'ERROR' ? 'CircleCloseFilled' : 'WarningFilled'" />
              </el-icon>
              <div class="alarm-item__body">
                <div class="t">{{ a.title }}</div>
                <div class="c">{{ a.content }}</div>
              </div>
              <span class="time">{{ fromNow(a.createdAt) }}</span>
            </div>
          </el-scrollbar>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">快捷入口</span></div>
          <div class="shortcut-grid">
            <div v-for="s in shortcuts" :key="s.label" class="shortcut" @click="router.push(s.path)">
              <el-icon :size="20" :style="{ color: s.color }"><component :is="s.icon" /></el-icon>
              <span>{{ s.label }}</span>
            </div>
          </div>
          <el-divider />
          <div class="quick-stats">
            <div class="qs-item">
              <span class="v tnum">{{ quick.firmwareTotal }}</span>
              <span class="l">固件版本</span>
            </div>
            <div class="qs-item">
              <span class="v tnum">{{ quick.compatRecords }}</span>
              <span class="l">兼容性记录</span>
            </div>
            <div class="qs-item">
              <span class="v tnum">{{ quick.knowledgeTotal }}</span>
              <span class="l">知识库文章</span>
            </div>
            <div class="qs-item">
              <span class="v tnum">{{ quick.defectOpen }}</span>
              <span class="l">未关闭缺陷</span>
            </div>
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header"><span class="title">最近动态</span></div>
          <el-scrollbar max-height="330px">
            <el-timeline>
              <el-timeline-item
                v-for="(act, i) in activities"
                :key="i"
                :timestamp="fromNow(act.time)"
                placement="top"
                :type="activityType(act.type)"
                size="normal"
              >
                <div class="activity">
                  <span class="a-tag">{{ activityLabel(act.type) }}</span>
                  <span class="a-title">{{ act.title }}</span>
                  <div class="a-desc">{{ act.desc }}</div>
                </div>
              </el-timeline-item>
            </el-timeline>
          </el-scrollbar>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { dashboardApi } from '@/api/modules/auth'
import { useAppStore } from '@/stores/modules/app'
import { PRODUCT_LINES, COMPAT_LEVEL } from '@/types/enums'
import { formatDateTime, fromNow } from '@/utils/date'

defineOptions({ name: 'DashboardPage' })

interface OverviewData {
  deviceTotal: number
  deviceOnline: number
  onlineRate: number
  compatCoverage: number
  runningOta: number
  pendingWorkorder: number
  runningPlan: number
  todayAlarm: number
  compare: Record<string, number>
}

interface ChartData {
  compatDistribution: { name: string; value: number; level: string }[]
  onlineTrend: { date: string; online: number; offline: number }[]
  otaSuccess: { name: string; taskId: string; success: number; failed: number; rate: number }[]
  woTrend: { month: string; total: number; closed: number; overdue: number }[]
  slaRate: number
  productLineDist: { name: string; code: string; value: number; color: string }[]
  deviceStatusDist: { status: string; value: number }[]
}

interface TodoData {
  pendingOta: { id: string; name: string; deviceTotal: number; createdAt: string; strategy: string }[]
  workorders: { id: string; title: string; priority: string; status: string; slaState: string; resolveDeadline: string; customerName: string }[]
  plans: { id: string; name: string; progress: { total: number; executed: number }; status: string; endDate: string }[]
  riskyOta: { id: string; name: string; successRate: number; progress: { success: number; total: number } }[]
  counts: { pendingOta: number; workorders: number; plans: number }
}

interface AlarmData {
  id: string
  type: string
  level: string
  title: string
  content: string
  bizId: string
  createdAt: string
}

interface QuickStats {
  firmwareTotal: number
  customerTotal: number
  knowledgeTotal: number
  defectOpen: number
  executionToday: number
  unreadNotice: number
  compatRecords: number
  upgradeRecordsToday: number
}

const router = useRouter()
const appStore = useAppStore()

const loading = ref(false)
const todoTab = ref('workorder')

const overview = reactive<OverviewData>({
  deviceTotal: 0,
  deviceOnline: 0,
  onlineRate: 0,
  compatCoverage: 0,
  runningOta: 0,
  pendingWorkorder: 0,
  runningPlan: 0,
  todayAlarm: 0,
  compare: {}
})

const charts = reactive<ChartData>({
  compatDistribution: [],
  onlineTrend: [],
  otaSuccess: [],
  woTrend: [],
  slaRate: 0,
  productLineDist: [],
  deviceStatusDist: []
})

const todos = reactive<TodoData>({
  pendingOta: [],
  workorders: [],
  plans: [],
  riskyOta: [],
  counts: { pendingOta: 0, workorders: 0, plans: 0 }
})

const alarmList = ref<AlarmData[]>([])
const alarmCounts = reactive({ error: 0, warning: 0, total: 0 })

const quick = reactive<QuickStats>({
  firmwareTotal: 0,
  customerTotal: 0,
  knowledgeTotal: 0,
  defectOpen: 0,
  executionToday: 0,
  unreadNotice: 0,
  compatRecords: 0,
  upgradeRecordsToday: 0
})

const activities = ref<{ type: string; title: string; desc: string; time: string; bizId: string }[]>([])

const subtitle = computed(
  () => `当前产品线：${PRODUCT_LINES.find((p) => p.value === appStore.productLineCode)?.label || '全部产品线'}`
)

const metrics = computed(() => [
  {
    label: '设备总数',
    value: overview.deviceTotal,
    suffix: '台',
    icon: 'Cpu',
    color: '#2563EB',
    trend: overview.compare.deviceTotal,
    decimals: 0,
    tip: '全部在管智能硬件设备数量'
  },
  {
    label: '在线率',
    value: overview.onlineRate,
    suffix: '%',
    icon: 'Connection',
    color: '#16A34A',
    trend: overview.compare.onlineRate,
    decimals: 1,
    tip: '在线设备数 / 设备总数'
  },
  {
    label: '兼容覆盖率',
    value: overview.compatCoverage,
    suffix: '%',
    icon: 'Grid',
    color: '#0EA5E9',
    trend: overview.compare.compatCoverage,
    decimals: 1,
    tip: '「完全兼容 + 兼容」记录占全部兼容性记录的比例'
  },
  {
    label: '进行中 OTA',
    value: overview.runningOta,
    suffix: '个',
    icon: 'Upload',
    color: '#8B5CF6',
    trend: overview.compare.runningOta,
    decimals: 0,
    tip: '状态为「进行中」的 OTA 升级任务'
  },
  {
    label: '待处理工单',
    value: overview.pendingWorkorder,
    suffix: '单',
    icon: 'Tickets',
    color: '#F59E0B',
    trend: overview.compare.pendingWorkorder,
    decimals: 0,
    tip: '待受理 / 已受理 / 处理中 的工单总数'
  },
  {
    label: '进行中测试计划',
    value: overview.runningPlan,
    suffix: '个',
    icon: 'Notebook',
    color: '#14B8A6',
    decimals: 0,
    tip: '状态为「进行中」的兼容性测试计划'
  },
  {
    label: '今日告警',
    value: overview.todayAlarm,
    suffix: '条',
    icon: 'Warning',
    color: '#DC2626',
    trend: overview.compare.todayAlarm,
    decimals: 0,
    tip: '当前处于告警状态的设备数量'
  },
  {
    label: '在线设备',
    value: overview.deviceOnline,
    suffix: '台',
    icon: 'Monitor',
    color: '#3B82F6',
    decimals: 0,
    tip: '当前心跳正常的设备数量'
  }
])

const todoTotal = computed(() => todos.workorders.length + todos.plans.length + todos.pendingOta.length)

const onlineTrendOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { right: 0, top: 0 },
  xAxis: { type: 'category', boundaryGap: false, data: charts.onlineTrend.map((i) => i.date) },
  yAxis: { type: 'value', name: '设备数' },
  series: [
    { name: '在线', type: 'line', smooth: true, showSymbol: false, areaStyle: { opacity: 0.18 }, data: charts.onlineTrend.map((i) => i.online) },
    { name: '离线', type: 'line', smooth: true, showSymbol: false, areaStyle: { opacity: 0.12 }, data: charts.onlineTrend.map((i) => i.offline) }
  ]
}))

const compatOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}<br/>{c} 条（{d}%）' },
  legend: { bottom: 0, left: 'center', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['45%', '68%'],
      center: ['50%', '44%'],
      itemStyle: { borderRadius: 6, borderColor: 'transparent', borderWidth: 2 },
      label: { show: false },
      data: charts.compatDistribution.map((i) => ({
        name: i.name,
        value: i.value,
        itemStyle: { color: COMPAT_LEVEL.find((c) => c.value === i.level)?.color }
      }))
    }
  ]
}))

const woTrendOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { right: 0, top: 0 },
  xAxis: { type: 'category', data: charts.woTrend.map((i) => i.month) },
  yAxis: { type: 'value', name: '工单数' },
  series: [
    { name: '新增', type: 'bar', barWidth: '42%', data: charts.woTrend.map((i) => i.total) },
    { name: '超时', type: 'line', smooth: true, data: charts.woTrend.map((i) => i.overdue) }
  ]
}))

const otaOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { right: 0, top: 0 },
  xAxis: { type: 'category', data: charts.otaSuccess.map((i) => i.name) },
  yAxis: [
    { type: 'value', name: '设备数' },
    { type: 'value', name: '成功率%', max: 100, min: 0 }
  ],
  series: [
    { name: '成功', type: 'bar', stack: 'total', barWidth: '42%', data: charts.otaSuccess.map((i) => i.success) },
    { name: '失败', type: 'bar', stack: 'total', barWidth: '42%', data: charts.otaSuccess.map((i) => i.failed) },
    { name: '成功率', type: 'line', yAxisIndex: 1, smooth: true, data: charts.otaSuccess.map((i) => i.rate) }
  ]
}))

const shortcuts = [
  { label: '新建设备', icon: 'Plus', path: '/device/list', color: '#2563EB' },
  { label: '新增固件', icon: 'DocumentAdd', path: '/firmware/version', color: '#16A34A' },
  { label: '创建 OTA 任务', icon: 'Upload', path: '/firmware/ota-create', color: '#8B5CF6' },
  { label: '兼容性矩阵', icon: 'Grid', path: '/terminal/matrix', color: '#0EA5E9' },
  { label: '新建工单', icon: 'Tickets', path: '/service/workorder', color: '#F59E0B' },
  { label: '测试计划', icon: 'Notebook', path: '/test/plan', color: '#14B8A6' }
]

const ACTIVITY_MAP: Record<string, { label: string; type: string }> = {
  WORKORDER: { label: '工单', type: 'warning' },
  OTA: { label: 'OTA', type: 'primary' },
  DEFECT: { label: '缺陷', type: 'danger' },
  KB: { label: '知识库', type: 'success' }
}

function activityLabel(type: string): string {
  return ACTIVITY_MAP[type]?.label || type
}

function activityType(type: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  return (ACTIVITY_MAP[type]?.type as 'primary' | 'success' | 'warning' | 'danger' | 'info') || 'info'
}

function progressOf(progress: { executed: number; total: number }): number {
  if (!progress?.total) return 0
  return Math.round((progress.executed / progress.total) * 100)
}

function gotoAlarm(a: AlarmData): void {
  if (a.type === 'DEVICE_OFFLINE') router.push(`/device/detail/${a.bizId}`)
  else if (a.type === 'OTA_FAIL_RATE') router.push(`/firmware/ota-detail/${a.bizId}`)
  else if (a.type === 'SLA_WARNING') router.push(`/service/workorder-detail/${a.bizId}`)
  else if (a.type === 'COMPAT_ABNORMAL') router.push('/terminal/record')
}

async function loadAll(): Promise<void> {
  loading.value = true
  try {
    const line = appStore.productLineCode || undefined
    const [ov, ch, td, al, qs, ac] = await Promise.all([
      dashboardApi.overview(line ? { productLineCode: line } : undefined),
      dashboardApi.charts(),
      dashboardApi.todos(),
      dashboardApi.alarms(),
      dashboardApi.quickStats(),
      dashboardApi.recentActivity()
    ])
    Object.assign(overview, ov as unknown as OverviewData)
    Object.assign(charts, ch as unknown as ChartData)
    Object.assign(todos, td as unknown as TodoData)
    alarmList.value = (al.list || []) as unknown as AlarmData[]
    Object.assign(alarmCounts, al.counts)
    Object.assign(quick, qs as unknown as QuickStats)
    activities.value = ac
  } finally {
    loading.value = false
  }
}

watch(() => appStore.productLineCode, () => loadAll())
onMounted(loadAll)
</script>

<style scoped lang="scss">
.metric-row .el-col,
.chart-row .el-col {
  margin-bottom: 16px;
}
.app-card {
  height: 100%;
}
.alarm-counts {
  display: flex;
  gap: 6px;
}
.mini-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}
.todo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;

  &:hover {
    background: var(--bg-hover);
  }
  &__body {
    flex: 1;
    min-width: 0;
  }
  .t {
    font-size: 13px;
    color: var(--text-primary);
    @include text-ellipsis(1);
  }
  .m {
    display: flex;
    gap: 12px;
    font-size: 12px;
    color: var(--text-secondary);
    margin-top: 3px;
    flex-wrap: wrap;
  }
}
.alarm-item {
  display: flex;
  gap: 10px;
  padding: 10px 8px;
  border-radius: 8px;
  cursor: pointer;
  align-items: flex-start;
  transition: background 0.2s;

  &:hover {
    background: var(--bg-hover);
  }
  &__body {
    flex: 1;
    min-width: 0;
  }
  .t {
    font-size: 13px;
    color: var(--text-primary);
    font-weight: 500;
  }
  .c {
    font-size: 12px;
    color: var(--text-secondary);
    margin-top: 3px;
    line-height: 1.5;
    @include text-ellipsis(2);
  }
  .time {
    font-size: 12px;
    color: var(--text-placeholder);
    flex-shrink: 0;
  }
}
.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.shortcut {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 6px;
  border: 1px solid var(--border-color-light);
  border-radius: 10px;
  cursor: pointer;
  font-size: 12.5px;
  color: var(--text-regular);
  transition: all 0.2s;

  &:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
    background: var(--color-primary-soft);
    transform: translateY(-2px);
  }
}
.quick-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;

  .qs-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    .v {
      font-size: 19px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .l {
      font-size: 12px;
      color: var(--text-secondary);
    }
  }
}
.activity {
  .a-tag {
    display: inline-block;
    font-size: 11px;
    padding: 1px 7px;
    border-radius: 4px;
    background: var(--bg-hover);
    color: var(--text-secondary);
    margin-right: 8px;
  }
  .a-title {
    font-size: 13px;
    color: var(--text-primary);
  }
  .a-desc {
    font-size: 12px;
    color: var(--text-secondary);
    margin-top: 3px;
  }
}
</style>
