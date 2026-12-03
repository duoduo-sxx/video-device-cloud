<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="task?.name || 'OTA 任务详情'" :subtitle="task ? `${task.id} · ${task.deviceModel} ${task.firmwareVersion}` : ''" show-back>
      <template #badge>
        <AppStatusTag v-if="task" dict="ota_status" :value="task.status" dot />
      </template>
      <template #actions>
        <el-button :loading="loading" @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button
          v-if="task && ['RUNNING', 'PENDING'].includes(task.status)"
          type="warning"
          plain
          @click="handleAction('pause', '暂停')"
        >
          暂停任务
        </el-button>
        <el-button v-if="task?.status === 'PAUSED'" type="success" plain @click="handleAction('resume', '继续')">继续任务</el-button>
        <el-button
          v-if="task && ['PARTIAL_FAILED', 'TERMINATED'].includes(task.status)"
          type="primary"
          @click="handleAction('retry', '重试失败设备')"
        >
          重试失败设备
        </el-button>
        <el-dropdown v-if="task && ['RUNNING', 'PAUSED', 'PENDING'].includes(task.status)" trigger="click" @command="handleDropdown">
          <el-button>更多<el-icon><ArrowDown /></el-icon></el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="terminate">终止任务</el-dropdown-item>
              <el-dropdown-item command="rollback">回滚已升级设备</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col :xs="12" :md="6"><AppStatCard label="目标设备" :value="task?.deviceTotal ?? 0" icon="Cpu" color="var(--color-primary)" suffix="台" /></el-col>
      <el-col :xs="12" :md="6"><AppStatCard label="升级成功" :value="task?.progress.success ?? 0" icon="CircleCheck" color="var(--color-success)" suffix="台" /></el-col>
      <el-col :xs="12" :md="6"><AppStatCard label="升级失败" :value="task?.progress.failed ?? 0" icon="CircleClose" color="var(--color-danger)" suffix="台" /></el-col>
      <el-col :xs="12" :md="6"><AppStatCard label="待升级" :value="task?.progress.pending ?? 0" icon="Clock" color="var(--color-warning)" suffix="台" /></el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">任务进度</span>
            <span class="text-secondary">{{ task?.successRate ?? 0 }}% 成功率</span>
          </div>
          <AppChart :option="progressOption" :height="230" :empty="!task" />
          <div class="progress-bar">
            <el-progress
              :percentage="donePercent"
              :stroke-width="10"
              :status="task?.status === 'PARTIAL_FAILED' ? 'warning' : task?.status === 'SUCCESS' ? 'success' : undefined"
            />
            <div class="bar-desc text-secondary">
              已完成 {{ (task?.progress.success ?? 0) + (task?.progress.failed ?? 0) }} / {{ task?.deviceTotal ?? 0 }} 台
            </div>
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">失败原因 Top</span></div>
          <AppChart :option="failOption" :height="290" :empty="!failReasons.length" empty-text="暂无失败记录" />
        </div>
      </el-col>

      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">任务配置</span></div>
          <el-descriptions v-if="task" :column="1" border size="small">
            <el-descriptions-item label="升级策略">
              <AppStatusTag dict="ota_strategy" :value="task.strategy" />
            </el-descriptions-item>
            <el-descriptions-item label="目标固件">{{ task.deviceModel }} {{ task.firmwareVersion }}</el-descriptions-item>
            <el-descriptions-item label="设备范围">
              {{ task.deviceScope.type === 'GROUP' ? '按分组' : task.deviceScope.type === 'MANUAL' ? '手动选择' : '按条件筛选' }}
              <span v-if="task.deviceScope.filterText" class="text-secondary">（{{ task.deviceScope.filterText }}）</span>
            </el-descriptions-item>
            <el-descriptions-item label="在线设备">{{ task.deviceOnline }} 台</el-descriptions-item>
            <el-descriptions-item label="分批配置">
              <el-tag v-for="b in task.batchConfig.batches" :key="b" size="small" class="batch-tag">{{ b }}%</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="失败率熔断">{{ task.batchConfig.pauseOnFailRate }}%</el-descriptions-item>
            <el-descriptions-item label="单设备超时">{{ task.batchConfig.timeoutMinutes }} 分钟</el-descriptions-item>
            <el-descriptions-item label="失败自动回滚">{{ task.batchConfig.allowRollback ? '开启' : '关闭' }}</el-descriptions-item>
            <el-descriptions-item label="创建人">{{ task.createdBy }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatDateTime(task.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="计划执行">{{ task.scheduledAt || '立即执行' }}</el-descriptions-item>
            <el-descriptions-item label="开始时间">{{ task.startedAt ? formatDateTime(task.startedAt) : '-' }}</el-descriptions-item>
            <el-descriptions-item label="完成时间">{{ task.finishedAt ? formatDateTime(task.finishedAt) : '-' }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">设备升级明细</span>
        <div class="head-actions">
          <el-radio-group v-model="resultFilter" size="small" @change="handleSearch">
            <el-radio-button value="">全部</el-radio-button>
            <el-radio-button value="SUCCESS">成功</el-radio-button>
            <el-radio-button value="FAILED">失败</el-radio-button>
            <el-radio-button value="PENDING">待升级</el-radio-button>
          </el-radio-group>
          <el-button size="small" @click="exportData(EXPORT_COLUMNS, `升级记录_${task?.id || ''}`)">
            <el-icon><Download /></el-icon>
            导出
          </el-button>
        </div>
      </div>

      <AppTable
        :data="records"
        :loading="recordLoading"
        :total="recordTotal"
        :page="recordState.page"
        :page-size="recordState.pageSize"
        row-key="id"
        @update:page="handlePageChange"
        @update:page-size="handleSizeChange"
      >
        <el-table-column prop="deviceSn" label="设备 SN" width="180" />
        <el-table-column prop="deviceName" label="设备名称" min-width="200" show-overflow-tooltip />
        <el-table-column label="版本变化" width="220">
          <template #default="{ row }">
            <span class="version-change">
              <el-tag size="small" effect="plain">{{ row.fromVersion }}</el-tag>
              <el-icon><Right /></el-icon>
              <el-tag size="small" type="success" effect="plain">{{ row.toVersion }}</el-tag>
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="result" label="升级结果" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.result === 'SUCCESS' ? 'success' : row.result === 'FAILED' ? 'danger' : 'info'">
              {{ row.result === 'SUCCESS' ? '成功' : row.result === 'FAILED' ? '失败' : '待升级' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="failReason" label="失败原因" min-width="200">
          <template #default="{ row }">
            <span v-if="row.failReason" class="text-danger">{{ failReasonLabel(row.failReason) }}</span>
            <span v-else class="text-secondary">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="duration" label="耗时" width="110">
          <template #default="{ row }">{{ row.duration ? formatSeconds(row.duration) : '-' }}</template>
        </el-table-column>
        <el-table-column prop="startedAt" label="开始时间" width="170" />
        <el-table-column prop="finishedAt" label="完成时间" width="170">
          <template #default="{ row }">{{ row.finishedAt ? formatDateTime(row.finishedAt) : '-' }}</template>
        </el-table-column>
      </AppTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { otaApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { formatDateTime, formatSeconds } from '@/utils/date'
import { dictLabel, OTA_FAIL_REASON } from '@/types/enums'
import type { OtaTask, UpgradeRecord } from '@/types/models'

defineOptions({ name: 'OtaDetail' })

const route = useRoute()

const loading = ref(false)
const recordLoading = ref(false)
const task = ref<OtaTask>()
const failReasons = ref<{ reason: string; value: number }[]>([])
const resultFilter = ref('')

let timer: ReturnType<typeof setInterval> | null = null

const donePercent = computed(() => {
  const t = task.value
  if (!t || !t.deviceTotal) return 0
  return Math.round(((t.progress.success + t.progress.failed) / t.deviceTotal) * 100)
})

const progressOption = computed(() => {
  const t = task.value
  const success = t?.progress.success ?? 0
  const failed = t?.progress.failed ?? 0
  const pending = t?.progress.pending ?? 0
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} 台' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['52%', '74%'],
        center: ['50%', '44%'],
        itemStyle: { borderWidth: 0 },
        label: {
          show: true,
          position: 'center',
          formatter: `{a|${donePercent.value}%}\n{b|整体进度}`,
          rich: {
            a: { fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 26 },
            b: { fontSize: 12, color: 'var(--text-secondary)' }
          }
        },
        data: [
          { name: '升级成功', value: success, itemStyle: { color: 'var(--color-success)' } },
          { name: '升级失败', value: failed, itemStyle: { color: 'var(--color-danger)' } },
          { name: '待升级', value: pending, itemStyle: { color: 'var(--color-info)' } }
        ]
      }
    ]
  }
})

const failOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  grid: { left: 8, right: 24, top: 16, bottom: 4, containLabel: true },
  xAxis: { type: 'value' },
  yAxis: {
    type: 'category',
    inverse: true,
    data: failReasons.value.map((f) => failReasonLabel(f.reason))
  },
  series: [
    {
      type: 'bar',
      barMaxWidth: 16,
      itemStyle: { color: 'var(--color-danger)', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: failReasons.value.map((f) => f.value)
    }
  ]
}))

function failReasonLabel(reason: string): string {
  return dictLabel(OTA_FAIL_REASON, reason)
}

const {
  list: records,
  total: recordTotal,
  query: recordQuery,
  load: loadRecords,
  search,
  handlePageChange: rawPageChange,
  handleSizeChange: rawSizeChange,
  exportData
} = useTable<UpgradeRecord>({
  fetcher: (params) => otaApi.records(params),
  initialQuery: { otaTaskId: String(route.params.id), result: [] as string[] },
  defaultSort: { field: 'startedAt', order: 'desc' }
})

const recordState = recordQuery as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(recordQuery, { result: resultFilter.value ? [resultFilter.value] : [], page: 1 })
  search()
}

function handlePageChange(p: number): void {
  rawPageChange(p)
}

function handleSizeChange(s: number): void {
  rawSizeChange(s)
}

async function loadTask(): Promise<void> {
  const id = String(route.params.id)
  loading.value = true
  try {
    task.value = await otaApi.detail(id)
  } finally {
    loading.value = false
  }
}

async function loadProgress(): Promise<void> {
  const t = task.value
  if (!t) return
  const res = await otaApi.progress(t.id)
  t.status = res.status
  t.progress = res.progress
  t.successRate = res.successRate
  failReasons.value = res.failReasonTop.map((f) => ({ reason: f.reason, value: f.count }))
}

async function loadAll(): Promise<void> {
  await loadTask()
  recordLoading.value = true
  try {
    const [reasons] = await Promise.all([otaApi.failReasons(String(route.params.id)), loadRecords(), loadProgress()])
    failReasons.value = reasons
  } finally {
    recordLoading.value = false
  }
}

async function handleAction(action: string, label: string): Promise<void> {
  const t = task.value
  if (!t) return
  await ElMessageBox.confirm(`确认对任务「${t.name}」执行${label}操作？`, '操作确认', { type: 'info' })
  const res = await otaApi.action(t.id, action)
  ElMessage.success(res.actionMessage || `${label}操作已执行`)
  loadAll()
}

function handleDropdown(cmd: string): void {
  handleAction(cmd, cmd === 'terminate' ? '终止' : '回滚')
}

function startPolling(): void {
  stopPolling()
  timer = setInterval(async () => {
    if (task.value?.status === 'RUNNING') {
      await loadProgress()
      loadRecords()
    }
  }, 5000)
}

function stopPolling(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

const EXPORT_COLUMNS = [
  { key: 'deviceSn', label: '设备SN' },
  { key: 'deviceName', label: '设备名称' },
  { key: 'fromVersion', label: '原版本' },
  { key: 'toVersion', label: '目标版本' },
  { key: 'result', label: '升级结果' },
  { key: 'failReason', label: '失败原因', formatter: (row: UpgradeRecord) => (row.failReason ? failReasonLabel(row.failReason) : '-') },
  { key: 'duration', label: '耗时(秒)' },
  { key: 'startedAt', label: '开始时间', formatter: (row: UpgradeRecord) => formatDateTime(row.startedAt) },
  { key: 'finishedAt', label: '完成时间', formatter: (row: UpgradeRecord) => formatDateTime(row.finishedAt) }
]

onMounted(async () => {
  await loadAll()
  startPolling()
})

onBeforeUnmount(stopPolling)

watch(
  () => route.params.id,
  async () => {
    Object.assign(recordQuery, { otaTaskId: String(route.params.id) })
    await loadAll()
  }
)
</script>

<style scoped lang="scss">
.metric-row {
  margin-bottom: 16px;
  :deep(.el-col) {
    margin-bottom: 16px;
  }
}
.progress-bar {
  margin-top: 8px;
  .bar-desc {
    margin-top: 6px;
    font-size: 12px;
    text-align: right;
  }
}
.batch-tag {
  margin-right: 4px;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.version-change {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
}
</style>
