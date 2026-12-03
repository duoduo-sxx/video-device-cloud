<template>
  <div class="page-container">
    <AppPageHeader title="远程协助" subtitle="技术支持工程师远程接管客户设备、下发诊断命令并全程留痕，形成可追溯的协助记录">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'service:remote:create'" @click="openDialog">
          <el-icon><Plus /></el-icon>
          发起远程会话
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
          placeholder="会话编号 / 客户 / 设备SN / 工程师"
          clearable
          style="width: 270px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="会话状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 220px">
          <el-option v-for="s in REMOTE_SESSION_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="开始时间">
        <el-date-picker
          v-model="searchForm.dateRange"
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
      :default-sort="{ prop: 'startAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个远程会话</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '远程协助会话')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="会话编号" width="170" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="openDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="customerName" label="客户" min-width="170" show-overflow-tooltip />
      <el-table-column prop="deviceSn" label="设备 SN" width="170">
        <template #default="{ row }"><span class="mono">{{ row.deviceSn }}</span></template>
      </el-table-column>
      <el-table-column prop="workorderId" label="关联工单" width="170">
        <template #default="{ row }">
          <el-link v-if="row.workorderId" type="primary" underline="never" @click="goWorkorder(row)">
            <span class="mono">{{ row.workorderId }}</span>
          </el-link>
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="engineerName" label="工程师" width="120" />
      <el-table-column prop="startAt" label="开始时间" width="160" sortable="custom" />
      <el-table-column prop="endAt" label="结束时间" width="160">
        <template #default="{ row }">
          <span class="tnum text-secondary">{{ row.endAt || '进行中' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="durationMinutes" label="时长" width="110" align="right" sortable="custom">
        <template #default="{ row }">
          <span class="tnum">{{ row.durationMinutes ? `${row.durationMinutes} 分钟` : '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="命令数" width="100" align="right">
        <template #default="{ row }"><span class="tnum">{{ row.commands.length }}</span></template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="120">
        <template #default="{ row }"><AppStatusTag dict="remote_session_status" :value="row.status" dot /></template>
      </el-table-column>

      <el-table-column label="操作" width="220" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
          <el-button
            v-for="a in nextActions(row)"
            :key="a.action"
            link
            type="primary"
            size="small"
            @click="doAction(row, a.action, a.label)"
          >
            {{ a.label }}
          </el-button>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">会话状态分布</span>
            <span class="text-secondary">全量数据统计</span>
          </div>
          <AppChart :option="statusPieOption" :height="300" :empty="!allSessions.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">工程师远程支持量</span>
            <span class="text-secondary">Top 10（按会话数）</span>
          </div>
          <AppChart :option="engineerOption" :height="300" :empty="!engineerStats.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 会话详情 -->
    <el-drawer v-model="detailVisible" title="远程会话详情" size="600px" :destroy-on-close="true">
      <div v-if="current" class="rs-detail">
        <div class="rs-detail__head">
          <div class="rs-detail__title">
            <span class="mono">{{ current.id }}</span>
            <AppStatusTag dict="remote_session_status" :value="current.status" dot />
          </div>
          <div class="rs-detail__sub">{{ current.customerName }} · {{ current.engineerName }}</div>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="设备 SN"><span class="mono">{{ current.deviceSn }}</span></el-descriptions-item>
          <el-descriptions-item label="关联工单">{{ current.workorderId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="开始时间">{{ current.startAt }}</el-descriptions-item>
          <el-descriptions-item label="结束时间">{{ current.endAt || '进行中' }}</el-descriptions-item>
          <el-descriptions-item label="会话时长">
            {{ current.durationMinutes ? `${current.durationMinutes} 分钟` : '—' }}
          </el-descriptions-item>
          <el-descriptions-item label="会话录制">
            <el-link v-if="current.recordUrl" type="primary" underline="never" @click="openRecord">
              查看录制
            </el-link>
            <span v-else class="text-secondary">未生成</span>
          </el-descriptions-item>
        </el-descriptions>

        <div class="rs-detail__block">
          <div class="rs-detail__block-title">命令执行记录（{{ current.commands.length }}）</div>
          <el-table :data="current.commands" size="small" border max-height="260">
            <el-table-column type="index" label="#" width="50" align="center" />
            <el-table-column prop="command" label="命令" min-width="200">
              <template #default="{ row }"><span class="mono">{{ row.command }}</span></template>
            </el-table-column>
            <el-table-column prop="at" label="执行时间" width="160" />
            <el-table-column prop="result" label="结果" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="row.result === 'SUCCESS' ? 'success' : 'danger'" effect="light">
                  {{ row.result === 'SUCCESS' ? '成功' : '失败' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div v-if="current.status === 'ONGOING'" class="rs-detail__composer">
          <div class="rs-detail__block-title">下发诊断命令</div>
          <div class="composer-row">
            <el-select v-model="commandValue" filterable allow-create default-first-option placeholder="选择或输入命令" style="flex: 1">
              <el-option v-for="c in COMMAND_PRESET" :key="c" :label="c" :value="c" />
            </el-select>
            <el-button type="primary" :loading="commanding" :disabled="!commandValue" @click="sendCommand">下发</el-button>
          </div>
          <p class="text-secondary hint">命令将记录到会话日志中，请避免执行高危操作。</p>
        </div>

        <div class="rs-detail__footer">
          <el-button v-if="current.workorderId" @click="goWorkorder(current)">查看关联工单</el-button>
          <el-button v-if="current.status !== 'ENDED'" type="danger" @click="doAction(current, 'end', '结束会话')">结束会话</el-button>
        </div>
      </div>
    </el-drawer>

    <!-- 发起会话 -->
    <AppDialog v-model="dialogVisible" title="发起远程会话" :confirm-loading="submitting" width="560px" @confirm="submit">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-form-item label="目标设备" prop="deviceId">
          <el-select
            v-model="form.deviceId"
            filterable
            remote
            reserve-keyword
            :remote-method="searchDevices"
            :loading="deviceSearching"
            placeholder="输入 SN / 名称搜索设备"
            style="width: 100%"
          >
            <el-option v-for="d in deviceOptions" :key="d.id" :label="`${d.sn}｜${d.name}`" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联工单">
          <el-select v-model="form.workorderId" filterable clearable placeholder="可选，关联到工单便于追溯" style="width: 100%">
            <el-option
              v-for="w in workorderOptions"
              :key="w.id"
              :label="`${w.id}｜${w.title}`"
              :value="w.id"
            />
          </el-select>
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="会话将自动分配给在线技术支持工程师"
          description="发起后需等待工程师建立连接，全程操作会记录在会话日志中。"
        />
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { remoteApi, deviceApi, workorderApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { REMOTE_SESSION_STATUS, dictLabel } from '@/types/enums'
import { requiredSelect } from '@/utils/validate'
import type { RemoteSession, Workorder } from '@/types/models'

defineOptions({ name: 'RemoteAssist' })

const COMMAND_PRESET = [
  'device.info',
  'device.status',
  'device.logs --tail 200',
  'network.diagnose',
  'firmware.check',
  'config.dump',
  'storage.clean',
  'service.restart',
  'diagnose.full'
]

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  dateRange: [] as string[]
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
} = useTable<RemoteSession>({
  fetcher: (params) => remoteApi.page(params),
  initialQuery: { keyword: '', status: [], dateRange: [] },
  defaultSort: { field: 'startAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', status: [], dateRange: [] })
  reset()
}

// ---------------- 统计 ----------------
const allSessions = ref<RemoteSession[]>([])

const metrics = computed(() => {
  const all = allSessions.value
  const ongoing = all.filter((s) => ['CONNECTING', 'ONGOING'].includes(s.status)).length
  const ended = all.filter((s) => s.status === 'ENDED')
  const avg = ended.length ? Math.round(ended.reduce((sum, s) => sum + s.durationMinutes, 0) / ended.length) : 0
  const totalCommands = all.reduce((sum, s) => sum + s.commands.length, 0)
  return [
    { label: '会话总数', value: all.length, icon: 'Monitor', color: 'var(--color-primary)', suffix: '次', decimals: 0 },
    { label: '进行中会话', value: ongoing, icon: 'Connection', color: 'var(--color-warning)', suffix: '次', decimals: 0 },
    { label: '平均会话时长', value: avg, icon: 'Timer', color: '#0EA5E9', suffix: '分钟', decimals: 0 },
    { label: '累计命令数', value: totalCommands, icon: 'Operation', color: 'var(--color-success)', suffix: '条', decimals: 0 }
  ]
})

const statusStats = computed(() =>
  REMOTE_SESSION_STATUS.map((s) => ({
    name: s.label,
    value: allSessions.value.filter((x) => x.status === s.value).length,
    color: s.color
  })).filter((d) => d.value > 0)
)

const engineerStats = computed(() => {
  const map: Record<string, number> = {}
  allSessions.value.forEach((s) => {
    map[s.engineerName] = (map[s.engineerName] || 0) + 1
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
})

const statusPieOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: statusStats.value.map((s) => ({ name: s.name, value: s.value, itemStyle: { color: s.color } }))
    }
  ]
}))

const engineerOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 次' },
  grid: { left: 8, right: 30, top: 12, bottom: 4, containLabel: true },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: { type: 'category', inverse: true, data: engineerStats.value.map((e) => e.name), axisLabel: { fontSize: 11 } },
  series: [
    {
      type: 'bar',
      barMaxWidth: 14,
      itemStyle: { color: 'var(--color-primary)', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: engineerStats.value.map((e) => e.value)
    }
  ]
}))

async function loadAll(): Promise<void> {
  const res = await remoteApi.page({ page: 1, pageSize: 300 })
  allSessions.value = res.list
}

function reloadAll(): void {
  load()
  loadAll()
}

// ---------------- 行内动作 ----------------
interface RowAction {
  action: string
  label: string
}

function nextActions(row: unknown): RowAction[] {
  const s = row as RemoteSession
  const map: Record<string, RowAction[]> = {
    REQUESTING: [{ action: 'connect', label: '建立连接' }],
    CONNECTING: [{ action: 'start', label: '开始会话' }],
    ONGOING: [{ action: 'end', label: '结束' }]
  }
  return map[s.status] || []
}

async function doAction(row: unknown, action: string, label: string): Promise<void> {
  const s = row as RemoteSession
  if (action === 'end') {
    await ElMessageBox.confirm(`确认结束会话「${s.id}」？结束后将生成本次协助记录。`, '结束会话', { type: 'warning' })
  }
  const updated = await remoteApi.action(s.id, action)
  if (current.value?.id === s.id) current.value = updated
  ElMessage.success(`${label}成功`)
  reloadAll()
}

// ---------------- 详情 ----------------
const detailVisible = ref(false)
const current = ref<RemoteSession | null>(null)
const commandValue = ref('')
const commanding = ref(false)

function openDetail(row: unknown): void {
  current.value = row as RemoteSession
  commandValue.value = ''
  detailVisible.value = true
}

function openRecord(): void {
  ElMessage.info('会话录制功能在演示环境中以占位链接呈现')
}

async function sendCommand(): Promise<void> {
  const s = current.value
  if (!s || !commandValue.value) return
  commanding.value = true
  try {
    const updated = await remoteApi.action(s.id, 'command', { command: commandValue.value })
    current.value = updated
    commandValue.value = ''
    ElMessage.success('命令已下发')
    loadAll()
  } finally {
    commanding.value = false
  }
}

function goWorkorder(row: unknown): void {
  const s = row as RemoteSession
  if (s.workorderId) router.push({ path: `/service/workorder-detail/${s.workorderId}` })
}

// ---------------- 发起会话 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const deviceOptions = ref<{ id: string; sn: string; name: string; model: string }[]>([])
const deviceSearching = ref(false)
const workorderOptions = ref<Workorder[]>([])

const form = reactive({ deviceId: '', workorderId: '' })

const rules: FormRules = {
  deviceId: [requiredSelect('目标设备')]
}

async function searchDevices(keyword: string): Promise<void> {
  if (!keyword) {
    deviceOptions.value = []
    return
  }
  deviceSearching.value = true
  try {
    const res = await deviceApi.page({ keyword, page: 1, pageSize: 20 })
    deviceOptions.value = res.list.map((d) => ({ id: d.id, sn: d.sn, name: d.name, model: d.model }))
  } finally {
    deviceSearching.value = false
  }
}

function openDialog(): void {
  form.deviceId = ''
  form.workorderId = ''
  deviceOptions.value = []
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await remoteApi.create({ ...form })
    ElMessage.success('远程会话已发起，等待工程师建立连接')
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '会话编号' },
  { key: 'customerName', label: '客户' },
  { key: 'deviceSn', label: '设备 SN' },
  { key: 'workorderId', label: '关联工单' },
  { key: 'engineerName', label: '工程师' },
  { key: 'startAt', label: '开始时间' },
  { key: 'endAt', label: '结束时间' },
  { key: 'durationMinutes', label: '时长(分钟)' },
  { key: 'commands', label: '命令数', formatter: (row: RemoteSession) => row.commands.length },
  {
    key: 'status',
    label: '状态',
    formatter: (row: RemoteSession) => dictLabel(REMOTE_SESSION_STATUS, row.status)
  }
]

onMounted(async () => {
  loadAll()
  const res = await workorderApi.page({ page: 1, pageSize: 200 })
  workorderOptions.value = res.list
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
.rs-detail {
  &__head {
    padding-bottom: 14px;
    border-bottom: 1px solid var(--border-color);
    margin-bottom: 16px;
  }
  &__title {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }
  &__sub {
    font-size: 12.5px;
    color: var(--text-secondary);
    margin-top: 6px;
  }
  &__block {
    margin-top: 18px;
  }
  &__block-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 8px;
    padding-left: 8px;
    border-left: 3px solid var(--color-primary);
  }
  &__composer {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px dashed var(--border-color);
  }
  &__footer {
    display: flex;
    gap: 10px;
    margin-top: 22px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
.composer-row {
  display: flex;
  gap: 8px;
}
.hint {
  font-size: 11.5px;
  margin: 8px 0 0;
}
</style>
