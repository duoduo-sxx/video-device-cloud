<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader title="缺陷分析" subtitle="分析缺陷严重程度、模块聚集与重开情况，识别质量短板与修复效率瓶颈">
      <template #actions>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData">
          <el-icon><Download /></el-icon>
          导出机型明细
        </el-button>
        <el-button type="primary" @click="router.push('/test/defect')">
          <el-icon><Warning /></el-icon>
          前往缺陷管理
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
            <span class="title">近 12 个月缺陷趋势</span>
            <span class="text-secondary">新增 / 关闭（柱）与重开（线）</span>
          </div>
          <AppChart :option="trendOption" :height="300" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">严重程度分布</span>
            <span class="text-secondary">致命 {{ overview.fatal }} 个</span>
          </div>
          <AppChart :option="severityOption" :height="300" :loading="loading" :empty="!data?.bySeverity.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">模块缺陷分布</span>
            <span class="text-secondary">按功能模块</span>
          </div>
          <AppChart :option="moduleOption" :height="300" :loading="loading" :empty="!data?.byModule.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">缺陷状态分布</span>
            <span class="text-secondary">流转阶段</span>
          </div>
          <AppChart :option="statusOption" :height="300" :loading="loading" :empty="!data?.byStatus.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">用例执行结果</span>
            <span class="text-secondary">关联测试执行</span>
          </div>
          <AppChart :option="executionOption" :height="300" :loading="loading" :empty="!data?.executionResult.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">机型缺陷分布</span>
            <span class="text-secondary">帕累托分析 · TOP15</span>
          </div>
          <AppChart :option="modelOption" :height="380" :loading="loading" :empty="!modelRows.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">机型缺陷明细</span>
            <span class="text-secondary">按缺陷数排序</span>
          </div>
          <el-table :data="modelRows.slice(0, 15)" size="small" border max-height="380">
            <el-table-column prop="model" label="机型" min-width="140" show-overflow-tooltip>
              <template #default="{ row }"><span class="mono">{{ row.model }}</span></template>
            </el-table-column>
            <el-table-column prop="value" label="缺陷数" width="90" align="right" sortable>
              <template #default="{ row }"><span class="tnum strong">{{ row.value }}</span></template>
            </el-table-column>
            <el-table-column label="占比" width="90" align="right">
              <template #default="{ row }"><span class="tnum">{{ row.share.toFixed(1) }}%</span></template>
            </el-table-column>
            <el-table-column label="累计占比" width="105" align="right">
              <template #default="{ row }">
                <span class="tnum" :style="{ color: row.cumulative > 80 ? 'var(--color-danger)' : 'var(--text-regular)' }">
                  {{ row.cumulative.toFixed(1) }}%
                </span>
              </template>
            </el-table-column>
          </el-table>
          <AppEmpty v-if="!modelRows.length" description="暂无缺陷数据" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { analysisApi } from '@/api/modules'
import {
  DEFECT_SEVERITY, DEFECT_STATUS, DEFECT_MODULE, CASE_RESULT,
  dictLabel, dictColor
} from '@/types/enums'
import { formatNumber } from '@/utils/format'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AnalysisDefect' })

interface DefectOverview {
  total: number
  open: number
  closed: number
  reopenRate: number
  avgFixHours: number
  fatal: number
}

interface DefectData {
  overview: DefectOverview
  trend: { month: string; found: number; closed: number; reopen: number }[]
  bySeverity: { severity: string; value: number }[]
  byStatus: { status: string; value: number }[]
  byModule: { module: string; value: number }[]
  byModel: { model: string; value: number }[]
  executionResult: { result: string; value: number }[]
  firmwares: { model: string; version: string }[]
}

interface ModelRow {
  model: string
  value: number
  share: number
  cumulative: number
}

const router = useRouter()
const loading = ref(false)
const data = ref<DefectData | null>(null)

const overview = computed<DefectOverview>(
  () =>
    data.value?.overview || {
      total: 0,
      open: 0,
      closed: 0,
      reopenRate: 0,
      avgFixHours: 0,
      fatal: 0
    }
)

const metrics = computed(() => {
  const o = overview.value
  return [
    { label: '缺陷总数', value: o.total, icon: 'Warning', color: 'var(--color-primary)', suffix: '个', decimals: 0, tip: '全部测试缺陷' },
    { label: '未关闭缺陷', value: o.open, icon: 'Clock', color: 'var(--color-danger)', suffix: '个', decimals: 0, tip: '仍在流转中的缺陷' },
    { label: '已关闭缺陷', value: o.closed, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '个', decimals: 0, tip: '验证通过并关闭' },
    { label: '重开率', value: o.reopenRate, icon: 'RefreshLeft', color: 'var(--color-warning)', suffix: '%', decimals: 1, tip: '至少重开过一次的比例' },
    { label: '平均修复时长', value: o.avgFixHours, icon: 'Timer', color: '#8B5CF6', suffix: '小时', decimals: 1, tip: '发现到关闭的平均耗时' },
    { label: '致命缺陷', value: o.fatal, icon: 'CircleClose', color: '#991B1B', suffix: '个', decimals: 0, tip: '严重程度最高等级' }
  ]
})

const modelRows = computed<ModelRow[]>(() => {
  const list = [...(data.value?.byModel || [])].sort((a, b) => b.value - a.value)
  const total = list.reduce((s, i) => s + i.value, 0) || 1
  let acc = 0
  return list.map((i) => {
    const share = (i.value / total) * 100
    acc += share
    return { model: i.model, value: i.value, share, cumulative: acc }
  })
})

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 48, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: [
    { type: 'value', name: '缺陷数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '重开数', min: 0, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '新增',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#DC2626' },
      data: (data.value?.trend || []).map((t) => t.found)
    },
    {
      name: '已关闭',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#16A34A' },
      data: (data.value?.trend || []).map((t) => t.closed)
    },
    {
      name: '重开',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#F59E0B' },
      itemStyle: { color: '#F59E0B' },
      data: (data.value?.trend || []).map((t) => t.reopen)
    }
  ]
}))

const severityOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['0%', '64%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.bySeverity || []).map((s) => ({
        name: dictLabel(DEFECT_SEVERITY, s.severity),
        value: s.value,
        itemStyle: { color: dictColor(DEFECT_SEVERITY, s.severity) || undefined }
      }))
    }
  ]
}))

const moduleOption = computed(() => {
  const list = [...(data.value?.byModule || [])].slice(0, 10).reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个' },
    xAxis: { type: 'value', name: '缺陷数', nameTextStyle: { fontSize: 11 } },
    yAxis: {
      type: 'category',
      data: list.map((m) => dictLabel(DEFECT_MODULE, m.module)),
      axisLabel: { fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#8B5CF6' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((m) => m.value)
      }
    ]
  }
})

const statusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.byStatus || []).map((s) => ({
        name: dictLabel(DEFECT_STATUS, s.status),
        value: s.value,
        itemStyle: { color: dictColor(DEFECT_STATUS, s.status) || undefined }
      }))
    }
  ]
}))

const executionOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['0%', '64%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.executionResult || []).map((e) => ({
        name: dictLabel(CASE_RESULT, e.result),
        value: e.value,
        itemStyle: { color: dictColor(CASE_RESULT, e.result) || undefined }
      }))
    }
  ]
}))

const modelOption = computed(() => {
  const list = [...modelRows.value.slice(0, 15)].reverse()
  return {
    grid: { left: 12, right: 60, top: 40, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
    xAxis: [
      { type: 'value', name: '缺陷数', nameTextStyle: { fontSize: 11 } },
      { type: 'value', name: '累计占比(%)', min: 0, max: 100, nameTextStyle: { fontSize: 11 } }
    ],
    yAxis: { type: 'category', data: list.map((m) => m.model), axisLabel: { fontSize: 11 } },
    series: [
      {
        name: '缺陷数',
        type: 'bar',
        barWidth: 14,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#DC2626' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((m) => m.value)
      },
      {
        name: '累计占比',
        type: 'line',
        xAxisIndex: 1,
        smooth: true,
        symbolSize: 5,
        lineStyle: { width: 2, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        data: list.map((m) => Number(m.cumulative.toFixed(1)))
      }
    ]
  }
})

// ---------------- 数据 ----------------
async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await analysisApi.defect()
    data.value = res as unknown as DefectData
  } finally {
    loading.value = false
  }
}

function exportData(): void {
  if (!modelRows.value.length) {
    ElMessage.warning('暂无可导出的机型数据')
    return
  }
  const columns = [
    { key: 'model', label: '机型' },
    { key: 'value', label: '缺陷数' },
    { key: 'share', label: '占比(%)', formatter: (r: ModelRow) => r.share.toFixed(2) },
    { key: 'cumulative', label: '累计占比(%)', formatter: (r: ModelRow) => r.cumulative.toFixed(2) }
  ]
  exportCsv(modelRows.value as unknown as Record<string, unknown>[], columns as never, '机型缺陷分布')
  ElMessage.success(`已导出 ${modelRows.value.length} 款机型`)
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
</style>
