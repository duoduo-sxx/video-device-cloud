<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader title="兼容性分析" subtitle="从平台、机型、终端类型多维度透视兼容性覆盖情况，定位不兼容高风险组合">
      <template #actions>
        <el-select v-model="productLine" clearable placeholder="全部产品线" style="width: 150px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData">
          <el-icon><Download /></el-icon>
          导出机型明细
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="8" :lg="4">
        <AppStatCard
          :label="m.label"
          :value="m.value"
          :icon="m.icon"
          :color="m.color"
          :suffix="m.suffix"
          :decimals="m.decimals"
          :tip="m.tip"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 12 个月覆盖趋势</span>
            <span class="text-secondary">验证量（柱）与主流程兼容率（线）</span>
          </div>
          <AppChart :option="trendOption" :height="300" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">兼容等级分布</span>
            <span class="text-secondary">{{ formatNumber(overview.total) }} 条记录</span>
          </div>
          <AppChart :option="levelOption" :height="300" :loading="loading" :empty="!overview.total" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">各平台兼容率</span>
            <span class="text-secondary">记录量（柱）与兼容率（线）</span>
          </div>
          <AppChart :option="platformOption" :height="290" :loading="loading" :empty="!data?.byPlatform.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">终端类型等级构成</span>
            <span class="text-secondary">按兼容等级堆叠</span>
          </div>
          <AppChart :option="terminalTypeOption" :height="290" :loading="loading" :empty="!data?.byTerminalType.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">机型兼容率排行</span>
            <span class="text-secondary">记录数最多的 15 款机型</span>
          </div>
          <AppChart :option="modelRateOption" :height="360" :loading="loading" :empty="!filteredModels.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">不兼容组合 TOP10</span>
            <span class="text-secondary">机型 × 终端</span>
          </div>
          <AppChart :option="incompatibleTopOption" :height="360" :loading="loading" :empty="!data?.incompatibleTop.length" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">机型兼容性明细</span>
        <span class="text-secondary">共 {{ filteredModels.length }} 款机型</span>
      </div>
      <el-table :data="filteredModels" size="default" border max-height="520">
        <el-table-column prop="model" label="机型" min-width="160" fixed="left">
          <template #default="{ row }">
            <el-link type="primary" underline="never" @click="goRecords(row)">
              <span class="mono">{{ row.model }}</span>
            </el-link>
          </template>
        </el-table-column>
        <el-table-column prop="productLineCode" label="产品线" width="120">
          <template #default="{ row }"><AppStatusTag dict="product_line" :value="row.productLineCode" /></template>
        </el-table-column>
        <el-table-column prop="total" label="记录数" width="100" align="right" sortable>
          <template #default="{ row }"><span class="tnum">{{ row.total }}</span></template>
        </el-table-column>
        <el-table-column prop="full" label="完全兼容" width="105" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #16a34a">{{ row.full }}</span></template>
        </el-table-column>
        <el-table-column prop="compatible" label="兼容" width="90" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #2563eb">{{ row.compatible }}</span></template>
        </el-table-column>
        <el-table-column prop="partial" label="部分兼容" width="105" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #f59e0b">{{ row.partial }}</span></template>
        </el-table-column>
        <el-table-column prop="incompatible" label="不兼容" width="95" align="right" sortable>
          <template #default="{ row }">
            <span class="tnum" :style="{ color: row.incompatible ? '#dc2626' : 'var(--text-secondary)' }">
              {{ row.incompatible }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="untested" label="待测" width="90" align="right" sortable>
          <template #default="{ row }"><span class="tnum">{{ row.untested }}</span></template>
        </el-table-column>
        <el-table-column prop="rate" label="兼容率" min-width="180" sortable>
          <template #default="{ row }">
            <div class="rate-cell">
              <el-progress
                :percentage="Number(row.rate.toFixed(1))"
                :stroke-width="8"
                :color="usageColor(row.rate)"
                :show-text="false"
              />
              <span class="tnum" :style="{ color: usageColor(row.rate) }">{{ row.rate.toFixed(1) }}%</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { analysisApi } from '@/api/modules'
import { PRODUCT_LINES, COMPAT_LEVEL, dictLabel, dictColor } from '@/types/enums'
import { formatNumber, usageColor } from '@/utils/format'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AnalysisCompat' })

interface CompatOverview {
  total: number
  tested: number
  full: number
  compatible: number
  partial: number
  incompatible: number
  untested: number
  na: number
  coverageRate: number
}

interface CompatByModel {
  model: string
  productLineCode: string
  total: number
  full: number
  compatible: number
  partial: number
  incompatible: number
  untested: number
  rate: number
}

interface CompatData {
  overview: CompatOverview
  trend: { month: string; total: number; full: number; incompatible: number; rate: number }[]
  byModel: CompatByModel[]
  byPlatform: { platform: string; total: number; incompatible: number; rate: number }[]
  incompatibleTop: { name: string; value: number }[]
  byTerminalType: {
    name: string
    total: number
    full: number
    compatible: number
    partial: number
    incompatible: number
  }[]
}

const router = useRouter()
const loading = ref(false)
const data = ref<CompatData | null>(null)
const productLine = ref('')

const overview = computed<CompatOverview>(
  () =>
    data.value?.overview || {
      total: 0,
      tested: 0,
      full: 0,
      compatible: 0,
      partial: 0,
      incompatible: 0,
      untested: 0,
      na: 0,
      coverageRate: 0
    }
)

const filteredModels = computed(() => {
  const list = data.value?.byModel || []
  const filtered = productLine.value ? list.filter((m) => m.productLineCode === productLine.value) : list
  return [...filtered].sort((a, b) => b.total - a.total)
})

const validRate = computed(() =>
  overview.value.total
    ? Number((((overview.value.full + overview.value.compatible) / overview.value.total) * 100).toFixed(1))
    : 0
)

const metrics = computed(() => [
  { label: '记录总数', value: overview.value.total, icon: 'Document', color: 'var(--color-primary)', suffix: '条', decimals: 0, tip: '全部兼容性验证记录' },
  { label: '已通过验证', value: overview.value.tested, icon: 'CircleCheck', color: '#0EA5E9', suffix: '条', decimals: 0, tip: '状态为「已通过」的记录' },
  { label: '覆盖完成率', value: overview.value.coverageRate, icon: 'Odometer', color: '#8B5CF6', suffix: '%', decimals: 1, tip: '已通过记录 ÷ 记录总数' },
  { label: '主流程兼容率', value: validRate.value, icon: 'TrendCharts', color: 'var(--color-success)', suffix: '%', decimals: 1, tip: '完全兼容 + 兼容 占比' },
  { label: '不兼容记录', value: overview.value.incompatible, icon: 'CircleClose', color: 'var(--color-danger)', suffix: '条', decimals: 0, tip: '需推动整改的高风险记录' },
  { label: '待测缺口', value: overview.value.untested + overview.value.na, icon: 'Warning', color: 'var(--color-warning)', suffix: '条', decimals: 0, tip: '待测 + 不适用记录' }
])

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 44, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: [
    { type: 'value', name: '记录数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '兼容率(%)', min: 50, max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '验证量',
      type: 'bar',
      barWidth: 14,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: (data.value?.trend || []).map((t) => t.total)
    },
    {
      name: '不兼容',
      type: 'bar',
      barWidth: 14,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#DC2626' },
      data: (data.value?.trend || []).map((t) => t.incompatible)
    },
    {
      name: '兼容率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5 },
      data: (data.value?.trend || []).map((t) => t.rate)
    }
  ]
}))

const levelOption = computed(() => {
  const o = overview.value
  const items = [
    { name: 'FULL', value: o.full },
    { name: 'COMPATIBLE', value: o.compatible },
    { name: 'PARTIAL', value: o.partial },
    { name: 'INCOMPATIBLE', value: o.incompatible },
    { name: 'UNTESTED', value: o.untested }
  ].filter((i) => i.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      {
        type: 'pie',
        radius: ['44%', '68%'],
        center: ['50%', '42%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data: items.map((i) => ({
          name: dictLabel(COMPAT_LEVEL, i.name),
          value: i.value,
          itemStyle: { color: dictColor(COMPAT_LEVEL, i.name) }
        }))
      }
    ]
  }
})

const platformOption = computed(() => ({
  grid: { left: 8, right: 48, top: 30, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: {
    type: 'category',
    data: (data.value?.byPlatform || []).map((p) => p.platform),
    axisLabel: { fontSize: 11, interval: 0, rotate: 24 }
  },
  yAxis: [
    { type: 'value', name: '记录数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '兼容率(%)', min: 40, max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '记录数',
      type: 'bar',
      barWidth: 18,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#0EA5E9' },
      data: (data.value?.byPlatform || []).map((p) => p.total)
    },
    {
      name: '兼容率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: 'var(--color-warning)' },
      itemStyle: { color: 'var(--color-warning)' },
      data: (data.value?.byPlatform || []).map((p) => p.rate)
    }
  ]
}))

const terminalTypeOption = computed(() => {
  const list = data.value?.byTerminalType || []
  const legends = [
    { key: 'full', level: 'FULL' },
    { key: 'compatible', level: 'COMPATIBLE' },
    { key: 'partial', level: 'PARTIAL' },
    { key: 'incompatible', level: 'INCOMPATIBLE' }
  ] as const
  return {
    grid: { left: 8, right: 30, top: 30, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
    xAxis: { type: 'value', name: '记录数', nameTextStyle: { fontSize: 11 } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: list.map((t) => t.name),
      axisLabel: { fontSize: 11 }
    },
    series: legends.map((l) => ({
      name: dictLabel(COMPAT_LEVEL, l.level),
      type: 'bar',
      stack: 'total',
      barWidth: 14,
      itemStyle: { color: dictColor(COMPAT_LEVEL, l.level) },
      data: list.map((t) => t[l.key])
    }))
  }
})

const modelRateOption = computed(() => {
  const list = [...filteredModels.value].slice(0, 15).reverse()
  return {
    grid: { left: 8, right: 60, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c}%' },
    xAxis: { type: 'value', max: 100, name: '兼容率(%)', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((m) => m.model), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: {
          borderRadius: [0, 4, 4, 0],
          color: (p: { value: number }) => usageColor(p.value)
        },
        label: { show: true, position: 'right', fontSize: 11, formatter: '{c}%' },
        data: list.map((m) => Number(m.rate.toFixed(1)))
      }
    ]
  }
})

const incompatibleTopOption = computed(() => {
  const list = [...(data.value?.incompatibleTop || [])].reverse()
  return {
    grid: { left: 12, right: 44, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条' },
    xAxis: { type: 'value', name: '不兼容记录', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((i) => i.name), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#DC2626' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((i) => i.value)
      }
    ]
  }
})

// ---------------- 数据 ----------------
async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await analysisApi.compat()
    data.value = res as unknown as CompatData
  } finally {
    loading.value = false
  }
}

function goRecords(row: unknown): void {
  const m = row as CompatByModel
  router.push({ path: '/terminal/record', query: { keyword: m.model } })
}

function exportData(): void {
  if (!filteredModels.value.length) {
    ElMessage.warning('暂无可导出的机型数据')
    return
  }
  const columns = [
    { key: 'model', label: '机型' },
    {
      key: 'productLineCode',
      label: '产品线',
      formatter: (r: CompatByModel) => dictLabel(PRODUCT_LINES, r.productLineCode)
    },
    { key: 'total', label: '记录数' },
    { key: 'full', label: '完全兼容' },
    { key: 'compatible', label: '兼容' },
    { key: 'partial', label: '部分兼容' },
    { key: 'incompatible', label: '不兼容' },
    { key: 'untested', label: '待测' },
    { key: 'rate', label: '兼容率(%)' }
  ]
  exportCsv(filteredModels.value as unknown as Record<string, unknown>[], columns as never, '兼容性机型明细')
  ElMessage.success(`已导出 ${filteredModels.value.length} 款机型`)
}

onMounted(load)
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.rate-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 6px;

  :deep(.el-progress) {
    flex: 1;
  }
  .tnum {
    width: 48px;
    text-align: right;
    font-size: 12px;
  }
}
</style>
