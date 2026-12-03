<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader title="OTA 分析" subtitle="跟踪固件升级成功率、失败原因与耗时分布，支撑灰度策略与升级体验优化">
      <template #actions>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData">
          <el-icon><Download /></el-icon>
          导出版本明细
        </el-button>
        <el-button type="primary" @click="router.push('/firmware/ota')">
          <el-icon><Upload /></el-icon>
          前往 OTA 任务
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
            <span class="title">近 12 个月升级趋势</span>
            <span class="text-secondary">成功 / 失败（堆叠柱）与成功率（线）</span>
          </div>
          <AppChart :option="trendOption" :height="300" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">任务状态分布</span>
            <span class="text-secondary">{{ overview.taskTotal }} 个 OTA 任务</span>
          </div>
          <AppChart :option="taskStatusOption" :height="300" :loading="loading" :empty="!data?.taskStatusDist.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">失败原因分布</span>
            <span class="text-secondary">共 {{ overview.failed }} 条失败记录</span>
          </div>
          <AppChart :option="failReasonOption" :height="300" :loading="loading" :empty="!data?.failReasons.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">升级耗时分布</span>
            <span class="text-secondary">平均 {{ formatDuration(overview.avgDuration) }}</span>
          </div>
          <AppChart :option="durationOption" :height="300" :loading="loading" :empty="!data?.durationBuckets.length" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">版本升级成功率</span>
        <span class="text-secondary">升级量 TOP12 版本</span>
      </div>
      <AppChart :option="versionOption" :height="420" :loading="loading" :empty="!data?.byVersion.length" />
    </div>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">版本升级明细</span>
        <span class="text-secondary">按升级量排序</span>
      </div>
      <el-table :data="data?.byVersion || []" size="default" border max-height="420">
        <el-table-column prop="version" label="目标版本" width="150" fixed="left">
          <template #default="{ row }"><span class="mono">{{ row.version }}</span></template>
        </el-table-column>
        <el-table-column prop="total" label="升级记录" width="120" align="right" sortable>
          <template #default="{ row }"><span class="tnum strong">{{ row.total }}</span></template>
        </el-table-column>
        <el-table-column prop="success" label="成功" width="110" align="right" sortable>
          <template #default="{ row }"><span class="tnum" style="color: #16a34a">{{ row.success }}</span></template>
        </el-table-column>
        <el-table-column label="失败" width="110" align="right">
          <template #default="{ row }">
            <span class="tnum" :style="{ color: row.total - row.success ? '#dc2626' : 'var(--text-secondary)' }">
              {{ row.total - row.success }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="rate" label="成功率" min-width="220" sortable>
          <template #default="{ row }">
            <div class="rate-cell">
              <el-progress
                :percentage="Number(row.rate.toFixed(1))"
                :stroke-width="8"
                :color="rateColor(row.rate)"
                :show-text="false"
              />
              <span class="tnum" :style="{ color: rateColor(row.rate) }">{{ row.rate.toFixed(1) }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="风险" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.rate < 80" type="danger" size="small" effect="light">高风险</el-tag>
            <el-tag v-else-if="row.rate < 92" type="warning" size="small" effect="light">需关注</el-tag>
            <el-tag v-else type="success" size="small" effect="light">健康</el-tag>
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
import { OTA_STATUS, OTA_FAIL_REASON, dictLabel, dictColor } from '@/types/enums'
import { formatNumber } from '@/utils/format'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AnalysisOta' })

interface OtaOverview {
  taskTotal: number
  recordTotal: number
  success: number
  failed: number
  pending: number
  overallRate: number
  avgDuration: number
}

interface OtaByVersion {
  version: string
  total: number
  success: number
  rate: number
}

interface OtaData {
  overview: OtaOverview
  trend: { month: string; success: number; failed: number; rate: number }[]
  byVersion: OtaByVersion[]
  failReasons: { reason: string; value: number }[]
  durationBuckets: { name: string; value: number }[]
  taskStatusDist: { status: string; value: number }[]
}

const PALETTE = ['#DC2626', '#F59E0B', '#2563EB', '#0EA5E9', '#8B5CF6', '#16A34A', '#64748B', '#94A3B8']

const router = useRouter()
const loading = ref(false)
const data = ref<OtaData | null>(null)

const overview = computed<OtaOverview>(
  () =>
    data.value?.overview || {
      taskTotal: 0,
      recordTotal: 0,
      success: 0,
      failed: 0,
      pending: 0,
      overallRate: 0,
      avgDuration: 0
    }
)

const metrics = computed(() => {
  const o = overview.value
  return [
    { label: 'OTA 任务数', value: o.taskTotal, icon: 'Upload', color: 'var(--color-primary)', suffix: '个', decimals: 0, tip: '全部 OTA 升级任务' },
    { label: '升级记录数', value: o.recordTotal, icon: 'Document', color: '#0EA5E9', suffix: '条', decimals: 0, tip: '逐台设备的升级记录' },
    { label: '整体成功率', value: o.overallRate, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '%', decimals: 1, tip: '成功 ÷（成功 + 失败）' },
    { label: '失败记录', value: o.failed, icon: 'CircleClose', color: 'var(--color-danger)', suffix: '条', decimals: 0, tip: '需排查的失败升级' },
    { label: '待升级记录', value: o.pending, icon: 'Clock', color: 'var(--color-warning)', suffix: '条', decimals: 0, tip: '已下发未完成' },
    { label: '平均升级耗时', value: o.avgDuration, icon: 'Timer', color: '#8B5CF6', suffix: '秒', decimals: 0, tip: '成功升级的平均耗时' }
  ]
})

function rateColor(rate: number): string {
  if (rate >= 92) return 'var(--color-success)'
  if (rate >= 80) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0))
  if (s < 60) return `${s} 秒`
  const m = Math.floor(s / 60)
  const rest = s % 60
  if (m < 60) return rest ? `${m} 分 ${rest} 秒` : `${m} 分钟`
  return `${Math.floor(m / 60)} 小时 ${m % 60} 分`
}

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 48, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: [
    { type: 'value', name: '记录数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '成功率(%)', min: 60, max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '成功',
      type: 'bar',
      stack: 'total',
      barWidth: 16,
      itemStyle: { color: '#16A34A' },
      data: (data.value?.trend || []).map((t) => t.success)
    },
    {
      name: '失败',
      type: 'bar',
      stack: 'total',
      barWidth: 16,
      itemStyle: { color: '#DC2626', borderRadius: [4, 4, 0, 0] },
      data: (data.value?.trend || []).map((t) => t.failed)
    },
    {
      name: '成功率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#2563EB' },
      itemStyle: { color: '#2563EB' },
      data: (data.value?.trend || []).map((t) => t.rate)
    }
  ]
}))

const taskStatusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.taskStatusDist || []).map((s) => ({
        name: dictLabel(OTA_STATUS, s.status),
        value: s.value,
        itemStyle: { color: dictColor(OTA_STATUS, s.status) || undefined }
      }))
    }
  ]
}))

const failReasonOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['42%', '66%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.failReasons || []).map((f, i) => ({
        name: dictLabel(OTA_FAIL_REASON, f.reason),
        value: f.value,
        itemStyle: { color: PALETTE[i % PALETTE.length] }
      }))
    }
  ]
}))

const durationOption = computed(() => {
  const list = data.value?.durationBuckets || []
  return {
    grid: { left: 8, right: 30, top: 20, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条' },
    xAxis: { type: 'category', data: list.map((d) => d.name), axisLabel: { fontSize: 11, interval: 0 } },
    yAxis: { type: 'value', name: '记录数', nameTextStyle: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 32,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: '#0EA5E9' },
        label: { show: true, position: 'top', fontSize: 11 },
        data: list.map((d) => d.value)
      }
    ]
  }
})

const versionOption = computed(() => {
  const list = [...(data.value?.byVersion || [])].slice(0, 12).reverse()
  return {
    grid: { left: 12, right: 64, top: 20, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'value', name: '升级记录数', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((v) => v.version), axisLabel: { fontSize: 11 } },
    series: [
      {
        name: '升级量',
        type: 'bar',
        barWidth: 16,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#2563EB' },
        label: {
          show: true,
          position: 'right',
          fontSize: 11,
          formatter: (p: { dataIndex: number }) => `${list[p.dataIndex].total} 次 · ${list[p.dataIndex].rate.toFixed(1)}%`
        },
        data: list.map((v) => v.total)
      }
    ]
  }
})

// ---------------- 数据 ----------------
async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await analysisApi.ota()
    data.value = res as unknown as OtaData
  } finally {
    loading.value = false
  }
}

function exportData(): void {
  const rows = data.value?.byVersion || []
  if (!rows.length) {
    ElMessage.warning('暂无可导出的版本数据')
    return
  }
  const columns = [
    { key: 'version', label: '目标版本' },
    { key: 'total', label: '升级记录数' },
    { key: 'success', label: '成功数' },
    { key: 'failed', label: '失败数', formatter: (r: OtaByVersion) => r.total - r.success },
    { key: 'rate', label: '成功率(%)' }
  ]
  exportCsv(rows as unknown as Record<string, unknown>[], columns as never, 'OTA 版本升级明细')
  ElMessage.success(`已导出 ${rows.length} 个版本`)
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
