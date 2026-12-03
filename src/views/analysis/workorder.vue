<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader title="工单分析" subtitle="透视工单量、SLA 达成与响应解决时效，定位超时高发环节与重点客户">
      <template #actions>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData">
          <el-icon><Download /></el-icon>
          导出超时清单
        </el-button>
        <el-button type="primary" @click="router.push('/service/workorder')">
          <el-icon><Tickets /></el-icon>
          前往工单管理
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
            <span class="title">近 12 个月工单趋势</span>
            <span class="text-secondary">总量 / 已关闭（柱）与超时（线）</span>
          </div>
          <AppChart :option="trendOption" :height="300" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">工单状态分布</span>
            <span class="text-secondary">{{ formatNumber(overview.total) }} 单</span>
          </div>
          <AppChart :option="statusOption" :height="300" :loading="loading" :empty="!data?.byStatus.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">问题分类分布</span>
            <span class="text-secondary">按工单类型</span>
          </div>
          <AppChart :option="categoryOption" :height="280" :loading="loading" :empty="!data?.byCategory.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">优先级分布</span>
            <span class="text-secondary">紧急工单占比</span>
          </div>
          <AppChart :option="priorityOption" :height="280" :loading="loading" :empty="!data?.byPriority.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">来源渠道分布</span>
            <span class="text-secondary">报障入口</span>
          </div>
          <AppChart :option="sourceOption" :height="280" :loading="loading" :empty="!data?.bySource.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">响应与解决时效趋势</span>
            <span class="text-secondary">近 12 个月平均时长（分钟）</span>
          </div>
          <AppChart :option="durationOption" :height="320" :loading="loading" :empty="!data?.trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">超时工单 TOP10</span>
            <span class="text-secondary">按超时时长排序</span>
          </div>
          <el-table :data="data?.overdueTop || []" size="small" border max-height="320">
            <el-table-column prop="title" label="工单标题" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link type="primary" underline="never" @click="goWorkorder(row)">{{ row.title }}</el-link>
              </template>
            </el-table-column>
            <el-table-column prop="priority" label="优先级" width="90">
              <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
            </el-table-column>
            <el-table-column prop="customerName" label="客户" min-width="140" show-overflow-tooltip />
            <el-table-column prop="assigneeName" label="处理人" width="100" />
            <el-table-column prop="overdueMinutes" label="超时" width="110" align="right">
              <template #default="{ row }">
                <span class="tnum" style="color: var(--color-danger)">{{ formatMinutes(row.overdueMinutes) }}</span>
              </template>
            </el-table-column>
          </el-table>
          <AppEmpty v-if="!data?.overdueTop.length" description="暂无超时工单" />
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
import { WO_STATUS, WO_PRIORITY, WO_SOURCE, WO_CATEGORY, dictLabel, dictColor } from '@/types/enums'
import { formatNumber } from '@/utils/format'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AnalysisWorkorder' })

interface WorkorderOverview {
  total: number
  closed: number
  overdue: number
  warning: number
  slaRate: number
  avgResponse: number
  avgResolve: number
  avgSatisfaction: number
}

interface OverdueItem {
  id: string
  title: string
  customerName: string
  assigneeName: string
  priority: string
  overdueMinutes: number
}

interface WorkorderData {
  overview: WorkorderOverview
  trend: {
    month: string
    total: number
    closed: number
    overdue: number
    avgResponse: number
    avgResolve: number
  }[]
  byCategory: { category: string; value: number }[]
  byPriority: { priority: string; value: number }[]
  byStatus: { status: string; value: number }[]
  bySource: { source: string; value: number }[]
  overdueTop: OverdueItem[]
}

const PALETTE = ['#DC2626', '#F59E0B', '#2563EB', '#0EA5E9', '#8B5CF6', '#16A34A', '#64748B']

const router = useRouter()
const loading = ref(false)
const data = ref<WorkorderData | null>(null)

const overview = computed<WorkorderOverview>(
  () =>
    data.value?.overview || {
      total: 0,
      closed: 0,
      overdue: 0,
      warning: 0,
      slaRate: 0,
      avgResponse: 0,
      avgResolve: 0,
      avgSatisfaction: 0
    }
)

const metrics = computed(() => {
  const o = overview.value
  return [
    { label: '工单总量', value: o.total, icon: 'Tickets', color: 'var(--color-primary)', suffix: '单', decimals: 0, tip: '全部服务工单' },
    { label: 'SLA 达成率', value: o.slaRate, icon: 'Odometer', color: 'var(--color-success)', suffix: '%', decimals: 1, tip: '未超时工单占比' },
    { label: '平均响应时长', value: o.avgResponse, icon: 'Timer', color: '#0EA5E9', suffix: '分钟', decimals: 0, tip: '首次响应耗时均值' },
    { label: '平均解决时长', value: o.avgResolve, icon: 'Clock', color: '#8B5CF6', suffix: '分钟', decimals: 0, tip: '已关闭工单解决耗时均值' },
    { label: '平均满意度', value: o.avgSatisfaction, icon: 'Star', color: 'var(--color-warning)', suffix: '分', decimals: 2, tip: '客户回访评分均值' },
    { label: '超时工单', value: o.overdue, icon: 'Warning', color: 'var(--color-danger)', suffix: '单', decimals: 0, tip: '已超 SLA 时限的工单' }
  ]
})

function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes || 0))
  if (m < 60) return `${m} 分钟`
  const h = Math.floor(m / 60)
  const rest = m % 60
  if (h < 24) return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
  return `${Math.floor(h / 24)} 天 ${h % 24} 小时`
}

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 48, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: [
    { type: 'value', name: '工单量', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '超时数', min: 0, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '工单量',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: (data.value?.trend || []).map((t) => t.total)
    },
    {
      name: '已关闭',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#16A34A' },
      data: (data.value?.trend || []).map((t) => t.closed)
    },
    {
      name: '超时',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: '#DC2626' },
      itemStyle: { color: '#DC2626' },
      data: (data.value?.trend || []).map((t) => t.overdue)
    }
  ]
}))

const statusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 单 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.byStatus || []).map((s) => ({
        name: dictLabel(WO_STATUS, s.status),
        value: s.value,
        itemStyle: { color: dictColor(WO_STATUS, s.status) || undefined }
      }))
    }
  ]
}))

const categoryOption = computed(() => {
  const list = [...(data.value?.byCategory || [])].sort((a, b) => b.value - a.value)
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 单' },
    xAxis: { type: 'value', name: '工单量', nameTextStyle: { fontSize: 11 } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: list.map((c) => dictLabel(WO_CATEGORY, c.category)),
      axisLabel: { fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#0EA5E9' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((c) => c.value)
      }
    ]
  }
})

const priorityOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 单 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.byPriority || []).map((p) => ({
        name: dictLabel(WO_PRIORITY, p.priority),
        value: p.value,
        itemStyle: { color: dictColor(WO_PRIORITY, p.priority) || undefined }
      }))
    }
  ]
}))

const sourceOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 单 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['0%', '62%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: (data.value?.bySource || []).map((s, i) => ({
        name: dictLabel(WO_SOURCE, s.source),
        value: s.value,
        itemStyle: { color: PALETTE[i % PALETTE.length] }
      }))
    }
  ]
}))

const durationOption = computed(() => ({
  grid: { left: 8, right: 30, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', boundaryGap: false, data: (data.value?.trend || []).map((t) => t.month) },
  yAxis: { type: 'value', name: '分钟', nameTextStyle: { fontSize: 11 } },
  series: [
    {
      name: '平均响应',
      type: 'line',
      smooth: true,
      symbolSize: 5,
      lineStyle: { width: 2.5, color: '#0EA5E9' },
      itemStyle: { color: '#0EA5E9' },
      data: (data.value?.trend || []).map((t) => t.avgResponse)
    },
    {
      name: '平均解决',
      type: 'line',
      smooth: true,
      symbolSize: 5,
      lineStyle: { width: 2.5, color: '#8B5CF6' },
      itemStyle: { color: '#8B5CF6' },
      data: (data.value?.trend || []).map((t) => t.avgResolve)
    }
  ]
}))

// ---------------- 数据 ----------------
async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await analysisApi.workorder()
    data.value = res as unknown as WorkorderData
  } finally {
    loading.value = false
  }
}

function goWorkorder(row: unknown): void {
  const w = row as OverdueItem
  router.push({ path: `/service/workorder-detail/${w.id}` })
}

function exportData(): void {
  const rows = data.value?.overdueTop || []
  if (!rows.length) {
    ElMessage.warning('暂无超时工单可导出')
    return
  }
  const columns = [
    { key: 'id', label: '工单编号' },
    { key: 'title', label: '工单标题' },
    {
      key: 'priority',
      label: '优先级',
      formatter: (r: OverdueItem) => dictLabel(WO_PRIORITY, r.priority)
    },
    { key: 'customerName', label: '客户' },
    { key: 'assigneeName', label: '处理人' },
    { key: 'overdueMinutes', label: '超时(分钟)' }
  ]
  exportCsv(rows as unknown as Record<string, unknown>[], columns as never, '超时工单清单')
  ElMessage.success(`已导出 ${rows.length} 条超时工单`)
}

onMounted(load)
</script>

<style scoped lang="scss">
.strong {
  font-weight: 600;
  color: var(--text-primary);
}
</style>
