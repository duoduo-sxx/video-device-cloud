<template>
  <div class="page-container">
    <AppPageHeader title="测试报告" subtitle="汇总测试计划的执行结果、通过率与缺陷分布，形成可归档的兼容性质量结论">
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="报告编号 / 标题 / 计划名称"
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="报告状态">
        <el-select v-model="searchForm.status" placeholder="全部状态" clearable style="width: 160px">
          <el-option label="草稿" value="DRAFT" />
          <el-option label="已发布" value="PUBLISHED" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <AppTable
      :data="filteredList"
      :loading="loading"
      :show-pagination="false"
      row-key="id"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ filteredList.length }}</b> 份报告</span>
      </template>
      <template #toolbar-right>
        <el-button @click="handleExport">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="报告编号" width="130" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="title" label="报告标题" min-width="300" show-overflow-tooltip />
      <el-table-column prop="planName" label="关联计划" min-width="240" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goPlan(row)">{{ row.planName }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="用例执行" width="150">
        <template #default="{ row }">
          <span class="tnum">{{ row.caseExecuted }} / {{ row.caseTotal }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="passRate" label="通过率" width="130" sortable>
        <template #default="{ row }">
          <div class="rate-cell">
            <el-progress :percentage="Math.min(100, row.passRate)" :stroke-width="6" :show-text="false" :color="rateColor(row.passRate)" />
            <span class="tnum" :style="{ color: rateColor(row.passRate) }">{{ formatPercent(row.passRate) }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="defectTotal" label="缺陷总数" width="110" align="center" sortable>
        <template #default="{ row }">
          <el-tag v-if="row.defectTotal" size="small" type="danger" effect="plain">{{ row.defectTotal }}</el-tag>
          <span v-else class="text-secondary">0</span>
        </template>
      </el-table-column>
      <el-table-column label="严重缺陷" width="110" align="center">
        <template #default="{ row }">
          <span class="tnum" :style="{ color: severeCount(row) ? 'var(--color-danger)' : 'var(--text-secondary)' }">
            {{ severeCount(row) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="generatedBy" label="生成人" width="110" />
      <el-table-column prop="generatedAt" label="生成时间" width="160" sortable />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === 'PUBLISHED' ? 'success' : 'info'" effect="light">
            {{ row.status === 'PUBLISHED' ? '已发布' : '草稿' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="140" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row)">查看报告</el-button>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">报告通过率对比</span>
            <span class="text-secondary">Top 12（按通过率降序）</span>
          </div>
          <AppChart :option="passRateOption" :height="320" :empty="!allReports.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">报告结论分布</span>
            <span class="text-secondary">按通过率区间归类</span>
          </div>
          <AppChart :option="conclusionOption" :height="320" :empty="!allReports.length" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { testApi } from '@/api/modules'
import { exportCsv } from '@/utils/download'
import { formatPercent } from '@/utils/format'
import type { TestReport } from '@/types/models'

defineOptions({ name: 'TestReport' })

const router = useRouter()

const loading = ref(false)
const allReports = ref<TestReport[]>([])
const searchForm = reactive({ keyword: '', status: '' })
const state = reactive({ page: 1, pageSize: 20 })

const filteredList = computed(() => {
  const kw = searchForm.keyword.trim().toLowerCase()
  return allReports.value.filter((r) => {
    const hitKw = !kw || [r.id, r.title, r.planName].some((v) => String(v).toLowerCase().includes(kw))
    const hitStatus = !searchForm.status || r.status === searchForm.status
    return hitKw && hitStatus
  })
})

const metrics = computed(() => {
  const all = allReports.value
  const published = all.filter((r) => r.status === 'PUBLISHED').length
  const avgRate = all.length ? Number((all.reduce((s, r) => s + r.passRate, 0) / all.length).toFixed(1)) : 0
  const defects = all.reduce((s, r) => s + r.defectTotal, 0)
  return [
    { label: '报告总数', value: all.length, icon: 'DataAnalysis', color: 'var(--color-primary)', suffix: '份', decimals: 0 },
    { label: '已发布报告', value: published, icon: 'Promotion', color: 'var(--color-success)', suffix: '份', decimals: 0 },
    { label: '平均通过率', value: avgRate, icon: 'CircleCheck', color: '#0EA5E9', suffix: '%', decimals: 1 },
    { label: '累计缺陷', value: defects, icon: 'WarningFilled', color: 'var(--color-danger)', suffix: '个', decimals: 0 }
  ]
})

function rateColor(rate: number): string {
  if (rate >= 92) return '#16A34A'
  if (rate >= 80) return '#F59E0B'
  return '#DC2626'
}

function severeCount(row: unknown): number {
  const r = row as TestReport
  return (r.defectBySeverity || [])
    .filter((s) => ['FATAL', 'CRITICAL'].includes(s.severity))
    .reduce((sum, s) => sum + s.count, 0)
}

const passRateOption = computed(() => {
  const top = [...allReports.value].sort((a, b) => b.passRate - a.passRate).slice(0, 12)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>通过率：{c}%' },
    grid: { left: 8, right: 30, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: 'value', max: 100 },
    yAxis: {
      type: 'category',
      inverse: true,
      data: top.map((r) => r.id),
      axisLabel: { fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 14,
        label: { show: true, position: 'right', fontSize: 11, formatter: '{c}%', color: 'inherit' },
        data: top.map((r) => ({
          value: r.passRate,
          itemStyle: { color: rateColor(r.passRate), borderRadius: [0, 4, 4, 0] }
        }))
      }
    ]
  }
})

const conclusionOption = computed(() => {
  const buckets = [
    { label: '良好（≥92%）', color: '#16A34A', test: (v: number) => v >= 92 },
    { label: '待修复（80%~92%）', color: '#F59E0B', test: (v: number) => v >= 80 && v < 92 },
    { label: '不建议发布（<80%）', color: '#DC2626', test: (v: number) => v < 80 }
  ]
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 份报告' },
    grid: { left: 8, right: 24, top: 16, bottom: 4, containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: {
      type: 'category',
      inverse: true,
      data: buckets.map((b) => b.label),
      axisLabel: { fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 22,
        label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
        data: buckets.map((b) => ({
          value: allReports.value.filter((r) => b.test(r.passRate)).length,
          itemStyle: { color: b.color, borderRadius: [0, 4, 4, 0] }
        }))
      }
    ]
  }
})

async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await testApi.reports({ page: 1, pageSize: 200 })
    allReports.value = res.list
  } finally {
    loading.value = false
  }
}

function handleSearch(): void {
  state.page = 1
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', status: '' })
  state.page = 1
}

function goDetail(row: unknown): void {
  const r = row as TestReport
  router.push({ path: `/test/report-detail/${r.id}` })
}

function goPlan(row: unknown): void {
  const r = row as TestReport
  router.push({ path: `/test/plan-detail/${r.planId}` })
}

function handleExport(): void {
  const columns = [
    { key: 'id', label: '报告编号' },
    { key: 'title', label: '报告标题' },
    { key: 'planName', label: '关联计划' },
    { key: 'caseTotal', label: '用例总数' },
    { key: 'caseExecuted', label: '已执行' },
    { key: 'passRate', label: '通过率(%)' },
    { key: 'defectTotal', label: '缺陷总数' },
    { key: 'conclusion', label: '测试结论' },
    { key: 'generatedBy', label: '生成人' },
    { key: 'generatedAt', label: '生成时间' },
    { key: 'status', label: '状态' }
  ]
  exportCsv(filteredList.value as unknown as Record<string, unknown>[], columns as never, '测试报告')
}

onMounted(load)
</script>

<style scoped lang="scss">
.chart-row {
  margin-top: 16px;
}
.rate-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  :deep(.el-progress) {
    width: 80px;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
