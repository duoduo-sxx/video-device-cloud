<template>
  <div class="page-container">
    <AppPageHeader title="OTA 任务" subtitle="管理固件批量升级任务的分批策略、执行进度与失败重试">
      <template #actions>
        <el-button @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'firmware:ota:create'" @click="router.push('/firmware/ota-create')">
          <el-icon><Plus /></el-icon>
          创建 OTA 任务
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6" :lg="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input v-model="searchForm.keyword" placeholder="任务编号 / 名称 / 固件版本 / 型号" clearable style="width: 240px" @keyup.enter="handleSearch" />
      </el-form-item>
      <el-form-item label="任务状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 210px">
          <el-option v-for="s in OTA_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="升级策略">
        <el-select v-model="searchForm.strategy" multiple collapse-tags placeholder="全部策略" clearable style="width: 200px">
          <el-option v-for="s in OTA_STRATEGY" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 190px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="searchForm.deviceModel" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 200px">
          <el-option v-for="m in modelOptions" :key="m.model" :label="m.model" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="searchForm.createdRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 240px"
        />
      </el-form-item>
    </AppSearchBar>

    <AppTable
      :data="list"
      :loading="loading"
      :total="total"
      :page="state.page"
      :page-size="state.pageSize"
      :default-sort="{ prop: 'createdAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个任务</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, 'OTA任务列表')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="任务编号" width="190" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row.id)">{{ row.id }}</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="name" label="任务名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="deviceModel" label="设备型号" width="140" />
      <el-table-column prop="firmwareVersion" label="目标版本" width="120" />
      <el-table-column prop="strategy" label="升级策略" width="130">
        <template #default="{ row }"><AppStatusTag dict="ota_strategy" :value="row.strategy" /></template>
      </el-table-column>
      <el-table-column label="目标设备" width="130">
        <template #default="{ row }">
          <div class="device-cell">
            <span class="tnum">{{ row.deviceTotal }}</span>
            <span class="text-secondary">台（在线 {{ row.deviceOnline }}）</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="执行进度" min-width="220">
        <template #default="{ row }">
          <div class="progress-cell">
            <el-progress
              :percentage="taskProgress(row)"
              :stroke-width="8"
              :show-text="false"
              :status="row.status === 'PARTIAL_FAILED' ? 'warning' : undefined"
            />
            <span class="tnum text-secondary">
              {{ row.progress.success }}/{{ row.deviceTotal }} 成功 · {{ row.progress.failed }} 失败
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="successRate" label="成功率" width="110" sortable="custom">
        <template #default="{ row }">
          <span class="tnum" :style="{ color: rateColor(row.successRate) }">{{ formatPercent(row.successRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="120">
        <template #default="{ row }"><AppStatusTag dict="ota_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="createdBy" label="创建人" width="110" />
      <el-table-column prop="createdAt" label="创建时间" width="170" sortable="custom" />
      <el-table-column prop="scheduledAt" label="计划执行" width="170">
        <template #default="{ row }">{{ row.scheduledAt || '立即执行' }}</template>
      </el-table-column>

      <el-table-column label="操作" width="230" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row.id)">详情</el-button>
          <el-button
            v-if="['RUNNING', 'PENDING'].includes(row.status)"
            link
            type="warning"
            size="small"
            @click="handleAction('pause', row, '暂停')"
          >
            暂停
          </el-button>
          <el-button v-else-if="row.status === 'PAUSED'" link type="success" size="small" @click="handleAction('resume', row, '继续')">
            继续
          </el-button>
          <el-button
            v-else-if="['PARTIAL_FAILED', 'TERMINATED'].includes(row.status)"
            link
            type="primary"
            size="small"
            @click="handleAction('retry', row, '重试失败设备')"
          >
            重试
          </el-button>
          <el-dropdown v-if="['RUNNING', 'PAUSED', 'PENDING'].includes(row.status)" trigger="click" @command="(cmd: string) => handleAction(cmd, row, cmd === 'terminate' ? '终止' : '回滚')">
            <el-button link type="primary" size="small">更多<el-icon><ArrowDown /></el-icon></el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="terminate">终止任务</el-dropdown-item>
                <el-dropdown-item command="rollback">回滚已升级设备</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </el-table-column>
    </AppTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { firmwareApi, otaApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { PRODUCT_LINES, OTA_STATUS, OTA_STRATEGY } from '@/types/enums'
import { formatDateTime } from '@/utils/date'
import { formatNumber, formatPercent } from '@/utils/format'
import type { OtaTask } from '@/types/models'

defineOptions({ name: 'OtaList' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  strategy: [] as string[],
  productLineCode: [] as string[],
  deviceModel: [] as string[],
  createdRange: undefined as string[] | undefined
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
} = useTable<OtaTask>({
  fetcher: (params) => otaApi.page(params),
  initialQuery: { keyword: '', status: [], strategy: [], productLineCode: [], deviceModel: [] },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

const summary = ref<Record<string, number>>({})
const modelOptions = ref<{ model: string; productLineCode: string }[]>([])

const metrics = computed(() => [
  { label: '任务总数', value: summary.value.total ?? 0, icon: 'Upload', color: 'var(--color-primary)', suffix: '个' },
  { label: '进行中', value: summary.value.running ?? 0, icon: 'Loading', color: 'var(--color-warning)', suffix: '个' },
  { label: '累计升级设备', value: summary.value.totalDevices ?? 0, icon: 'Cpu', color: 'var(--color-info)', suffix: '台' },
  {
    label: '整体成功率',
    value: summary.value.successDevices && summary.value.totalDevices
      ? Number(((summary.value.successDevices / summary.value.totalDevices) * 100).toFixed(1))
      : 0,
    icon: 'CircleCheck',
    color: 'var(--color-success)',
    suffix: '%'
  }
])

function rateColor(rate: number): string {
  if (rate >= 98) return 'var(--color-success)'
  if (rate >= 92) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function taskProgress(row: unknown): number {
  const t = row as OtaTask
  if (!t.deviceTotal) return 0
  return Math.round(((t.progress.success + t.progress.failed) / t.deviceTotal) * 100)
}

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, {
    keyword: '',
    status: [],
    strategy: [],
    productLineCode: [],
    deviceModel: [],
    createdRange: undefined
  })
  reset()
}

async function loadSummary(): Promise<void> {
  const [s, models] = await Promise.all([otaApi.summary(), firmwareApi.models()])
  summary.value = s
  modelOptions.value = models
}

async function loadAll(): Promise<void> {
  await Promise.all([load(), loadSummary()])
}

function goDetail(id: string): void {
  router.push(`/firmware/ota-detail/${id}`)
}

async function handleAction(action: string, row: unknown, label: string): Promise<void> {
  const t = row as OtaTask
  await ElMessageBox.confirm(`确认对任务「${t.name}」执行${label}操作？`, '操作确认', { type: 'info' })
  const res = await otaApi.action(t.id, action)
  ElMessage.success(res.actionMessage || `${label}操作已下发`)
  loadAll()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '任务编号' },
  { key: 'name', label: '任务名称' },
  { key: 'deviceModel', label: '设备型号' },
  { key: 'firmwareVersion', label: '目标版本' },
  { key: 'strategy', label: '升级策略' },
  { key: 'deviceTotal', label: '目标设备数' },
  { key: 'deviceOnline', label: '在线设备数' },
  { key: 'successRate', label: '成功率(%)' },
  { key: 'status', label: '状态' },
  { key: 'createdBy', label: '创建人' },
  { key: 'createdAt', label: '创建时间', formatter: (row: OtaTask) => formatDateTime(row.createdAt) },
  { key: 'progress', label: '成功/失败', formatter: (row: OtaTask) => `${formatNumber(row.progress.success)} / ${formatNumber(row.progress.failed)}` }
]

onMounted(loadSummary)
</script>

<style scoped lang="scss">
.metric-row {
  margin-bottom: 16px;
  :deep(.el-col) {
    margin-bottom: 16px;
  }
}
.device-cell {
  display: flex;
  flex-direction: column;
  font-size: 12px;
}
.progress-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
</style>
