<template>
  <div class="page-container">
    <AppPageHeader title="执行记录" subtitle="全量记录每条用例在各终端机型上的执行结果、耗时与执行人，是质量追溯的原始数据">
      <template #actions>
        <el-button @click="reloadAll">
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
          placeholder="用例编号 / 标题 / 机型"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="所属计划">
        <el-select v-model="searchForm.planId" placeholder="全部计划" clearable filterable style="width: 260px">
          <el-option v-for="p in planOptions" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="执行结果">
        <el-select v-model="searchForm.result" multiple collapse-tags placeholder="全部结果" clearable style="width: 220px">
          <el-option v-for="r in CASE_RESULT" :key="r.value" :label="r.label" :value="r.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="执行人">
        <el-select v-model="searchForm.executorId" placeholder="全部执行人" clearable filterable style="width: 180px">
          <el-option v-for="u in userOptions" :key="u.id" :label="u.label" :value="u.id" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <AppTable
      :data="list"
      :loading="loading"
      :total="total"
      :page="state.page"
      :page-size="state.pageSize"
      :default-sort="{ prop: 'executedAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条执行记录</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '执行记录')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="执行编号" width="140" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="openDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="planName" label="所属计划" min-width="220" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goPlan(row)">{{ row.planName }}</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="caseId" label="用例编号" width="170">
        <template #default="{ row }"><span class="mono">{{ row.caseId }}</span></template>
      </el-table-column>
      <el-table-column prop="caseTitle" label="用例标题" min-width="240" show-overflow-tooltip />
      <el-table-column prop="terminalModel" label="终端机型" min-width="170" show-overflow-tooltip />
      <el-table-column prop="osVersion" label="系统版本" width="130" />
      <el-table-column prop="result" label="结果" width="100">
        <template #default="{ row }"><AppStatusTag dict="case_result" :value="row.result" /></template>
      </el-table-column>
      <el-table-column prop="duration" label="耗时" width="100" align="right" sortable="custom">
        <template #default="{ row }"><span class="tnum">{{ row.duration }}s</span></template>
      </el-table-column>
      <el-table-column prop="executorName" label="执行人" width="110" />
      <el-table-column prop="executedAt" label="执行时间" width="160" sortable="custom" />
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'text-secondary': !row.remark }">{{ row.remark || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="100" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">执行结果分布</span>
            <span class="text-secondary">全量数据统计</span>
          </div>
          <AppChart :option="resultPieOption" :height="300" :empty="!byResult.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">执行人产能与通过率</span>
            <span class="text-secondary">Top 10</span>
          </div>
          <AppChart :option="executorOption" :height="300" :empty="!executors.length" />
        </div>
      </el-col>
    </el-row>

    <el-drawer v-model="detailVisible" title="执行记录详情" size="520px" :destroy-on-close="true">
      <div v-if="current" class="exec-detail">
        <div class="exec-detail__head">
          <AppStatusTag dict="case_result" :value="current.result" />
          <span class="mono">{{ current.id }}</span>
        </div>
        <div class="exec-detail__title">{{ current.caseTitle }}</div>

        <el-descriptions :column="1" border>
          <el-descriptions-item label="用例编号">{{ current.caseId }}</el-descriptions-item>
          <el-descriptions-item label="所属计划">{{ current.planName }}</el-descriptions-item>
          <el-descriptions-item label="终端机型">{{ current.terminalModel }}</el-descriptions-item>
          <el-descriptions-item label="系统版本">{{ current.osVersion }}</el-descriptions-item>
          <el-descriptions-item label="执行结果">
            <AppStatusTag dict="case_result" :value="current.result" />
          </el-descriptions-item>
          <el-descriptions-item label="执行耗时">{{ current.duration }} 秒</el-descriptions-item>
          <el-descriptions-item label="执行人">{{ current.executorName }}</el-descriptions-item>
          <el-descriptions-item label="执行时间">{{ current.executedAt }}</el-descriptions-item>
        </el-descriptions>

        <div class="exec-detail__block">
          <div class="exec-detail__block-title">执行备注</div>
          <p class="exec-detail__text">{{ current.remark || '无' }}</p>
        </div>

        <div class="exec-detail__footer">
          <el-button @click="goPlan(current)">查看所属计划</el-button>
          <el-button type="primary" @click="goDefect">查看相关缺陷</el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { testApi, systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { CASE_RESULT, dictLabel } from '@/types/enums'
import type { TestExecution, TestPlan } from '@/types/models'

defineOptions({ name: 'TestExecution' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  planId: '',
  result: [] as string[],
  executorId: ''
})

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange,
  exportData
} = useTable<TestExecution>({
  fetcher: (params) => testApi.executions(params),
  initialQuery: { keyword: '', planId: '', result: [], executorId: '' },
  defaultSort: { field: 'executedAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', planId: '', result: [], executorId: '' })
  reset()
}

// ---------------- 统计 ----------------
const stat = ref<Record<string, unknown> | null>(null)
const byResult = computed<{ result: string; value: number }[]>(() => (stat.value?.byResult as { result: string; value: number }[]) || [])
const executors = ref<{ name: string; total: number; passRate: number }[]>([])

function resultCount(result: string): number {
  return byResult.value.find((r) => r.result === result)?.value ?? 0
}

const metrics = computed(() => [
  {
    label: '执行记录总数',
    value: Number(stat.value?.executionTotal ?? 0),
    icon: 'Finished',
    color: 'var(--color-primary)',
    suffix: '条',
    decimals: 0
  },
  { label: '整体通过率', value: Number(stat.value?.passRate ?? 0), icon: 'CircleCheck', color: 'var(--color-success)', suffix: '%', decimals: 1 },
  { label: '失败执行', value: resultCount('FAIL'), icon: 'CircleClose', color: 'var(--color-danger)', suffix: '条', decimals: 0 },
  { label: '阻塞执行', value: resultCount('BLOCKED'), icon: 'Warning', color: 'var(--color-warning)', suffix: '条', decimals: 0 }
])

const resultPieOption = computed(() => {
  const data = CASE_RESULT.map((r) => ({
    name: r.label,
    value: resultCount(r.value),
    itemStyle: { color: r.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      { type: 'pie', radius: ['44%', '68%'], center: ['50%', '42%'], itemStyle: { borderWidth: 0 }, label: { show: false }, data }
    ]
  }
})

const executorOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  legend: { bottom: 0, textStyle: { fontSize: 11 } },
  grid: { left: 8, right: 8, top: 24, bottom: 36, containLabel: true },
  xAxis: {
    type: 'category',
    data: executors.value.map((e) => e.name),
    axisLabel: { fontSize: 11, interval: 0, rotate: 24 }
  },
  yAxis: [
    { type: 'value', name: '执行数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '通过率(%)', max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '执行数',
      type: 'bar',
      barMaxWidth: 26,
      itemStyle: { color: 'var(--color-primary)', borderRadius: [4, 4, 0, 0] },
      data: executors.value.map((e) => e.total)
    },
    {
      name: '通过率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 7,
      lineStyle: { width: 2, color: '#16A34A' },
      itemStyle: { color: '#16A34A' },
      data: executors.value.map((e) => e.passRate)
    }
  ]
}))

// ---------------- 选项与加载 ----------------
const planOptions = ref<TestPlan[]>([])
const userOptions = ref<{ id: string; label: string; deptName: string; roleNames: string[] }[]>([])

async function loadOptions(): Promise<void> {
  const [plans, users] = await Promise.all([testApi.plans({ page: 1, pageSize: 200 }), systemApi.userOptions()])
  planOptions.value = plans.list
  userOptions.value = users
}

async function loadStats(): Promise<void> {
  const [s, e] = await Promise.all([testApi.statistics(), testApi.executors()])
  stat.value = s
  executors.value = e
}

function reloadAll(): void {
  load()
  loadStats()
}

// ---------------- 详情 ----------------
const detailVisible = ref(false)
const current = ref<TestExecution | null>(null)

function openDetail(row: unknown): void {
  current.value = row as TestExecution
  detailVisible.value = true
}

function goPlan(row: unknown): void {
  const e = row as TestExecution
  router.push({ path: `/test/plan-detail/${e.planId}` })
}

function goDefect(): void {
  router.push({ path: '/test/defect', query: { keyword: current.value?.terminalModel || '' } })
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '执行编号' },
  { key: 'planName', label: '所属计划' },
  { key: 'caseId', label: '用例编号' },
  { key: 'caseTitle', label: '用例标题' },
  { key: 'terminalModel', label: '终端机型' },
  { key: 'osVersion', label: '系统版本' },
  { key: 'result', label: '执行结果', formatter: (row: TestExecution) => dictLabel(CASE_RESULT, row.result) },
  { key: 'duration', label: '耗时(秒)' },
  { key: 'executorName', label: '执行人' },
  { key: 'executedAt', label: '执行时间' },
  { key: 'remark', label: '备注' }
]

onMounted(() => {
  loadOptions()
  loadStats()
})
</script>

<style scoped lang="scss">
.chart-row {
  margin-top: 16px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.exec-detail {
  &__head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
  }
  &__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.5;
    margin-bottom: 16px;
  }
  &__block {
    margin-top: 16px;
  }
  &__block-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 8px;
    padding-left: 8px;
    border-left: 3px solid var(--color-primary);
  }
  &__text {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.75;
    color: var(--text-regular);
    white-space: pre-wrap;
  }
  &__footer {
    display: flex;
    gap: 10px;
    margin-top: 22px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
</style>
