<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader title="设备分析" subtitle="跟踪设备在线率、故障率与区域分布，识别高危机型与长时间离线设备">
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
            <span class="title">在线率与故障率趋势</span>
            <span class="text-secondary">近 12 个月</span>
          </div>
          <AppChart :option="trendOption" :height="300" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">产品线设备分布</span>
            <span class="text-secondary">{{ formatNumber(overview.total) }} 台</span>
          </div>
          <AppChart :option="productLineOption" :height="300" :loading="loading" :empty="!data?.productLineDist.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">区域设备分布</span>
            <span class="text-secondary">设备量 TOP12（柱）与在线率（线）</span>
          </div>
          <AppChart :option="regionOption" :height="320" :loading="loading" :empty="!data?.byRegion.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">设备状态分布</span>
            <span class="text-secondary">按运行状态</span>
          </div>
          <AppChart :option="statusOption" :height="320" :loading="loading" :empty="!data?.statusDist.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">机型在线率排行</span>
            <span class="text-secondary">设备量最多的 15 款机型</span>
          </div>
          <AppChart :option="modelOption" :height="360" :loading="loading" :empty="!filteredModels.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">长时间离线设备</span>
            <span class="text-secondary">TOP10 · 需优先外呼核实</span>
          </div>
          <el-table :data="data?.offlineTop || []" size="small" border max-height="360">
            <el-table-column prop="name" label="设备名称" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link type="primary" underline="never" @click="goDevice(row)">{{ row.name }}</el-link>
              </template>
            </el-table-column>
            <el-table-column prop="model" label="型号" width="130" show-overflow-tooltip />
            <el-table-column prop="customerName" label="所属客户" min-width="150" show-overflow-tooltip />
            <el-table-column prop="lastHeartbeat" label="最近心跳" width="160" />
          </el-table>
          <AppEmpty v-if="!data?.offlineTop.length" description="暂无离线设备" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">机型运行质量明细</span>
        <span class="text-secondary">共 {{ filteredModels.length }} 款机型</span>
      </div>
      <el-table :data="sortedModels" size="default" border max-height="520">
        <el-table-column prop="model" label="机型" min-width="160" fixed="left">
          <template #default="{ row }"><span class="mono">{{ row.model }}</span></template>
        </el-table-column>
        <el-table-column prop="productLineCode" label="产品线" width="120">
          <template #default="{ row }"><AppStatusTag dict="product_line" :value="row.productLineCode" /></template>
        </el-table-column>
        <el-table-column prop="total" label="设备总数" width="105" align="right" sortable>
          <template #default="{ row }"><span class="tnum strong">{{ row.total }}</span></template>
        </el-table-column>
        <el-table-column prop="online" label="在线" width="90" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #16a34a">{{ row.online }}</span></template>
        </el-table-column>
        <el-table-column prop="alarm" label="告警" width="90" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #f59e0b">{{ row.alarm }}</span></template>
        </el-table-column>
        <el-table-column prop="offline" label="离线" width="90" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #dc2626">{{ row.offline }}</span></template>
        </el-table-column>
        <el-table-column prop="onlineRate" label="在线率" min-width="180" sortable>
          <template #default="{ row }">
            <div class="rate-cell">
              <el-progress
                :percentage="Number(row.onlineRate.toFixed(1))"
                :stroke-width="8"
                :color="usageColor(row.onlineRate)"
                :show-text="false"
              />
              <span class="tnum" :style="{ color: usageColor(row.onlineRate) }">{{ row.onlineRate.toFixed(1) }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="faultRate" label="故障率" width="110" align="right" sortable>
          <template #default="{ row }">
            <span class="tnum" :style="{ color: row.faultRate > 15 ? 'var(--color-danger)' : 'var(--text-regular)' }">
              {{ row.faultRate.toFixed(1) }}%
            </span>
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
import { PRODUCT_LINES, DEVICE_STATUS, dictLabel, dictColor } from '@/types/enums'
import { formatNumber, usageColor } from '@/utils/format'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AnalysisDevice' })

interface DeviceOverview {
  total: number
  online: number
  onlineRate: number
  faultRate: number
  alarm: number
  offline: number
}

interface DeviceByModel {
  model: string
  productLineCode: string
  total: number
  online: number
  alarm: number
  offline: number
  onlineRate: number
  faultRate: number
}

interface DeviceData {
  overview: DeviceOverview
  trend: { month: string; onlineRate: number; faultRate: number }[]
  byModel: DeviceByModel[]
  byRegion: { region: string; count: number; online: number; alarm: number; onlineRate: number }[]
  offlineTop: { id: string; name: string; model: string; customerName: string; lastHeartbeat: string }[]
  productLineDist: { name: string; value: number; color?: string }[]
  statusDist: { status: string; value: number }[]
}

const router = useRouter()
const loading = ref(false)
const data = ref<DeviceData | null>(null)
const productLine = ref('')

const overview = computed<DeviceOverview>(
  () => data.value?.overview || { total: 0, online: 0, onlineRate: 0, faultRate: 0, alarm: 0, offline: 0 }
)

const filteredModels = computed(() => {
  const list = data.value?.byModel || []
  return productLine.value ? list.filter((m) => m.productLineCode === productLine.value) : list
})

const sortedModels = computed(() => [...filteredModels.value].sort((a, b) => b.total - a.total))

const metrics = computed(() => [
  { label: '设备总数', value: overview.value.total, icon: 'Cpu', color: 'var(--color-primary)', suffix: '台', decimals: 0, tip: '纳入平台管理的全部设备' },
  { label: '在线设备', value: overview.value.online, icon: 'Link', color: 'var(--color-success)', suffix: '台', decimals: 0, tip: '心跳正常的设备' },
  { label: '在线率', value: overview.value.onlineRate, icon: 'Odometer', color: '#0EA5E9', suffix: '%', decimals: 1, tip: '在线设备 ÷ 设备总数' },
  { label: '故障率', value: overview.value.faultRate, icon: 'TrendCharts', color: 'var(--color-warning)', suffix: '%', decimals: 1, tip: '告警 + 离线 占比' },
  { label: '告警设备', value: overview.value.alarm, icon: 'Warning', color: 'var(--color-danger)', suffix: '台', decimals: 0, tip: '触发告警阈值的设备' },
  { label: '离线设备', value: overview.value.offline, icon: 'CircleClose', color: '#8B5CF6', suffix: '台', decimals: 0, tip: '超过心跳周期未上报' }
])

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 44, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', boundaryGap: false, data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: [
    { type: 'value', name: '在线率(%)', min: 40, max: 80, nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '故障率(%)', min: 0, max: 15, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '在线率',
      type: 'line',
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#16A34A' },
      itemStyle: { color: '#16A34A' },
      areaStyle: { opacity: 0.1, color: '#16A34A' },
      data: (data.value?.trend || []).map((t) => t.onlineRate)
    },
    {
      name: '故障率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#DC2626' },
      itemStyle: { color: '#DC2626' },
      data: (data.value?.trend || []).map((t) => t.faultRate)
    }
  ]
}))

const productLineOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 台 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.productLineDist || []).map((p) => ({
        name: p.name,
        value: p.value,
        itemStyle: { color: p.color || undefined }
      }))
    }
  ]
}))

const regionOption = computed(() => ({
  grid: { left: 8, right: 48, top: 30, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: {
    type: 'category',
    data: (data.value?.byRegion || []).map((r) => r.region),
    axisLabel: { fontSize: 11, interval: 0, rotate: 30 }
  },
  yAxis: [
    { type: 'value', name: '设备数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '在线率(%)', min: 40, max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '设备数',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: (data.value?.byRegion || []).map((r) => r.count)
    },
    {
      name: '在线率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: 'var(--color-warning)' },
      itemStyle: { color: 'var(--color-warning)' },
      data: (data.value?.byRegion || []).map((r) => r.onlineRate)
    }
  ]
}))

const statusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 台 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.statusDist || []).map((s) => ({
        name: dictLabel(DEVICE_STATUS, s.status),
        value: s.value,
        itemStyle: { color: dictColor(DEVICE_STATUS, s.status) }
      }))
    }
  ]
}))

const modelOption = computed(() => {
  const list = [...sortedModels.value].slice(0, 15).reverse()
  return {
    grid: { left: 8, right: 60, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c}%' },
    xAxis: { type: 'value', max: 100, name: '在线率(%)', nameTextStyle: { fontSize: 11 } },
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
        data: list.map((m) => Number(m.onlineRate.toFixed(1)))
      }
    ]
  }
})

// ---------------- 数据 ----------------
async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await analysisApi.device()
    data.value = res as unknown as DeviceData
  } finally {
    loading.value = false
  }
}

function goDevice(row: unknown): void {
  const d = row as { id: string }
  router.push({ path: `/device/detail/${d.id}` })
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
      formatter: (r: DeviceByModel) => dictLabel(PRODUCT_LINES, r.productLineCode)
    },
    { key: 'total', label: '设备总数' },
    { key: 'online', label: '在线' },
    { key: 'alarm', label: '告警' },
    { key: 'offline', label: '离线' },
    { key: 'onlineRate', label: '在线率(%)' },
    { key: 'faultRate', label: '故障率(%)' }
  ]
  exportCsv(filteredModels.value as unknown as Record<string, unknown>[], columns as never, '设备机型运行质量')
  ElMessage.success(`已导出 ${filteredModels.value.length} 款机型`)
}

onMounted(load)
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.strong {
  font-weight: 600;
  color: var(--text-primary);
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
