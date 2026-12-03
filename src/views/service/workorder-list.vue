<template>
  <div class="page-container">
    <AppPageHeader title="工单管理" subtitle="从受理、处理、客户确认到关闭的全流程跟踪，并实时监控 SLA 履约情况">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'service:workorder:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建工单
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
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

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="工单号 / 标题 / 客户 / SN"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="工单状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 200px">
          <el-option v-for="s in WO_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="工单分类">
        <el-select v-model="searchForm.category" multiple collapse-tags placeholder="全部分类" clearable style="width: 200px">
          <el-option v-for="c in WO_CATEGORY" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级">
        <el-select v-model="searchForm.priority" multiple collapse-tags placeholder="全部" clearable style="width: 180px">
          <el-option v-for="p in WO_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="SLA 状态">
        <el-select v-model="searchForm.slaState" multiple collapse-tags placeholder="全部" clearable style="width: 180px">
          <el-option v-for="s in SLA_STATE" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="来源">
        <el-select v-model="searchForm.source" multiple collapse-tags placeholder="全部来源" clearable style="width: 180px">
          <el-option v-for="s in WO_SOURCE" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="处理人">
        <el-select v-model="searchForm.assigneeId" placeholder="全部处理人" clearable filterable style="width: 180px">
          <el-option v-for="a in assignees" :key="a.id" :label="`${a.name}（${a.deptName}）`" :value="a.id" />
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
      show-selection
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 张工单</span>
        <el-tag v-if="selection.length" size="small" type="primary">已选 {{ selection.length }} 张</el-tag>
      </template>
      <template #toolbar-right>
        <el-button :disabled="!selection.length" @click="batchAssignDialog = true">批量指派</el-button>
        <el-button :disabled="!selection.length" @click="batchClose">批量关闭</el-button>
        <el-button @click="exportData(EXPORT_COLUMNS, '工单列表')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="工单编号" width="170" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="title" label="工单标题" min-width="240" show-overflow-tooltip />
      <el-table-column prop="source" label="来源" width="110">
        <template #default="{ row }"><AppStatusTag dict="wo_source" :value="row.source" /></template>
      </el-table-column>
      <el-table-column prop="category" label="分类" width="110">
        <template #default="{ row }"><AppStatusTag dict="wo_category" :value="row.category" /></template>
      </el-table-column>
      <el-table-column prop="priority" label="优先级" width="90" align="center">
        <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="120">
        <template #default="{ row }"><AppStatusTag dict="wo_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="slaState" label="SLA" width="130">
        <template #default="{ row }">
          <div class="sla-cell">
            <AppStatusTag dict="sla_state" :value="row.slaState" />
            <span class="remain tnum" :style="{ color: slaColor(row) }">{{ slaRemainText(row) }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="customerName" label="客户" min-width="160" show-overflow-tooltip />
      <el-table-column prop="contactName" label="联系人" width="100" />
      <el-table-column prop="deviceModel" label="设备型号" width="140" show-overflow-tooltip />
      <el-table-column prop="deviceSn" label="设备 SN" width="160">
        <template #default="{ row }"><span class="mono">{{ row.deviceSn }}</span></template>
      </el-table-column>
      <el-table-column prop="assigneeName" label="处理人" width="110">
        <template #default="{ row }">
          <span :class="{ 'text-secondary': !row.assigneeName }">{{ row.assigneeName || '未指派' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="满意度" width="140">
        <template #default="{ row }">
          <el-rate v-if="row.satisfaction" :model-value="row.satisfaction" disabled size="small" allow-half />
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" width="160" sortable="custom" />

      <el-table-column label="操作" width="190" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row)">详情</el-button>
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
      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 12 个月工单趋势</span>
            <span class="text-secondary">新增 / 关闭 / 超时 / 平均解决时长</span>
          </div>
          <AppChart :option="trendOption" :height="300" :empty="!trend.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">工单分类分布</span></div>
          <AppChart :option="categoryOption" :height="300" :empty="!byCategory.length" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">超时工单 Top 10</span>
            <span class="text-secondary">按超时时长排序</span>
          </div>
          <AppChart :option="overdueOption" :height="320" :empty="!overdueTop.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">处理人服务质量排行</span>
            <span class="text-secondary">按已关闭工单数排序</span>
          </div>
          <AppTable :data="engineerRanking" :loading="loading" :show-pagination="false" row-key="name" empty-text="暂无排行数据">
            <el-table-column type="index" label="#" width="60" align="center" />
            <el-table-column prop="name" label="处理人" min-width="110" />
            <el-table-column prop="total" label="已关闭" width="100" align="right" sortable>
              <template #default="{ row }"><span class="tnum">{{ row.total }}</span></template>
            </el-table-column>
            <el-table-column prop="slaRate" label="SLA 达成率" width="140" sortable>
              <template #default="{ row }">
                <span class="tnum" :style="{ color: slaColor2(row.slaRate) }">{{ formatPercent(row.slaRate) }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="avgScore" label="平均满意度" width="130" align="center" sortable>
              <template #default="{ row }">
                <el-tag size="small" :type="row.avgScore >= 4.5 ? 'success' : row.avgScore >= 4 ? 'primary' : 'warning'" effect="light">
                  {{ row.avgScore }}
                </el-tag>
              </template>
            </el-table-column>
          </AppTable>
        </div>
      </el-col>
    </el-row>

    <!-- 新建工单 -->
    <AppDialog
      v-model="dialogVisible"
      title="新建工单"
      :confirm-loading="submitting"
      width="760px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="工单标题" prop="title">
              <el-input v-model="form.title" placeholder="简要描述问题现象" maxlength="60" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="工单来源" prop="source">
              <el-select v-model="form.source" style="width: 100%">
                <el-option v-for="s in WO_SOURCE" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="工单分类" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option v-for="c in WO_CATEGORY" :key="c.value" :label="c.label" :value="c.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="优先级" prop="priority">
              <el-select v-model="form.priority" style="width: 100%">
                <el-option v-for="p in WO_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属客户" prop="customerId">
              <el-select v-model="form.customerId" filterable placeholder="请选择客户" style="width: 100%" @change="onCustomerChange">
                <el-option v-for="c in customerOptions" :key="c.id" :label="`${c.label}（${c.deviceCount} 台）`" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="关联设备">
              <el-select
                v-model="form.deviceId"
                filterable
                remote
                reserve-keyword
                clearable
                :remote-method="searchDevices"
                :loading="deviceSearching"
                placeholder="输入 SN / 名称搜索设备"
                style="width: 100%"
                @change="onDeviceChange"
              >
                <el-option v-for="d in deviceOptions" :key="d.id" :label="`${d.sn}｜${d.name}`" :value="d.id">
                  <span>{{ d.sn }}</span>
                  <span class="option-sub">{{ d.model }}</span>
                </el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系人" prop="contactName">
              <el-input v-model="form.contactName" placeholder="客户联系人姓名" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="contactPhone">
              <el-input v-model="form.contactPhone" placeholder="手机号" maxlength="11" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="指派处理人">
              <el-select v-model="form.assigneeId" filterable clearable placeholder="可稍后指派" style="width: 100%" @change="onAssigneeChange">
                <el-option v-for="a in assignees" :key="a.id" :label="`${a.name}（${a.deptName}）`" :value="a.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="问题描述" prop="description">
              <el-input v-model="form.description" type="textarea" :rows="4" maxlength="400" show-word-limit placeholder="故障现象、发生时间、影响范围等" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>

    <!-- 批量指派 -->
    <AppDialog v-model="batchAssignDialog" title="批量指派处理人" :confirm-loading="batchLoading" width="440px" @confirm="submitBatchAssign">
      <el-form label-width="90px">
        <el-form-item label="处理人">
          <el-select v-model="batchAssigneeId" filterable placeholder="请选择处理人" style="width: 100%">
            <el-option v-for="a in assignees" :key="a.id" :label="`${a.name}（${a.deptName}）`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-alert type="info" :closable="false" show-icon :title="`将把 ${selection.length} 张工单指派给所选处理人`" />
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { workorderApi, customerApi, deviceApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { WO_SOURCE, WO_CATEGORY, WO_PRIORITY, WO_STATUS, SLA_STATE, dictLabel } from '@/types/enums'
import { formatPercent } from '@/utils/format'
import { required, requiredSelect, phoneRule } from '@/utils/validate'
import type { Workorder } from '@/types/models'

defineOptions({ name: 'WorkorderList' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  category: [] as string[],
  priority: [] as string[],
  slaState: [] as string[],
  source: [] as string[],
  assigneeId: '',
  createdRange: [] as string[]
})

const {
  loading,
  list,
  total,
  selection,
  query,
  load,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSelectionChange,
  handleSortChange,
  exportData
} = useTable<Workorder>({
  fetcher: (params) => workorderApi.page(params),
  initialQuery: {
    keyword: '',
    status: [],
    category: [],
    priority: [],
    slaState: [],
    source: [],
    assigneeId: '',
    createdRange: []
  },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, {
    keyword: '',
    status: [],
    category: [],
    priority: [],
    slaState: [],
    source: [],
    assigneeId: '',
    createdRange: []
  })
  reset()
}

// ---------------- 统计 ----------------
const stat = ref<Record<string, unknown> | null>(null)
const trend = ref<{ month: string; total: number; closed: number; overdue: number; avgResolve: number }[]>([])
const overdueTop = ref<{ id: string; title: string; customerName: string; assigneeName: string; overdueMinutes: number; priority: string }[]>([])
const engineerRanking = ref<{ name: string; total: number; slaRate: number; avgScore: number }[]>([])
const assignees = ref<{ id: string; name: string; deptName: string }[]>([])

const metrics = computed(() => {
  const s = stat.value || {}
  return [
    {
      label: '工单总数',
      value: Number(s.total ?? 0),
      icon: 'Tickets',
      color: 'var(--color-primary)',
      suffix: '张',
      decimals: 0,
      tip: '全部工单数量'
    },
    {
      label: '待受理 / 处理中',
      value: Number(s.pending ?? 0) + Number(s.processing ?? 0),
      icon: 'Loading',
      color: 'var(--color-warning)',
      suffix: '张',
      decimals: 0,
      tip: '待受理 + 已受理与处理中'
    },
    {
      label: 'SLA 达成率',
      value: Number(s.slaRate ?? 0),
      icon: 'Timer',
      color: 'var(--color-success)',
      suffix: '%',
      decimals: 1,
      tip: '未超时工单占全部工单比例'
    },
    {
      label: '已超时工单',
      value: Number(s.overdue ?? 0),
      icon: 'WarningFilled',
      color: 'var(--color-danger)',
      suffix: '张',
      decimals: 0,
      tip: '已超过解决时限的工单数'
    }
  ]
})

const byCategory = computed<{ category: string; value: number }[]>(
  () => (stat.value?.byCategory as { category: string; value: number }[]) || []
)

const trendOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { bottom: 0, textStyle: { fontSize: 11 } },
  grid: { left: 8, right: 12, top: 28, bottom: 36, containLabel: true },
  xAxis: { type: 'category', data: trend.value.map((t) => t.month), axisLabel: { fontSize: 11 } },
  yAxis: [
    { type: 'value', name: '工单数', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '平均时长(分)', nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    { name: '新增', type: 'bar', barMaxWidth: 16, itemStyle: { color: 'var(--color-primary)', borderRadius: [3, 3, 0, 0] }, data: trend.value.map((t) => t.total) },
    { name: '关闭', type: 'bar', barMaxWidth: 16, itemStyle: { color: '#16A34A', borderRadius: [3, 3, 0, 0] }, data: trend.value.map((t) => t.closed) },
    { name: '超时', type: 'bar', barMaxWidth: 16, itemStyle: { color: '#DC2626', borderRadius: [3, 3, 0, 0] }, data: trend.value.map((t) => t.overdue) },
    {
      name: '平均解决时长',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2, color: '#F59E0B' },
      itemStyle: { color: '#F59E0B' },
      data: trend.value.map((t) => Math.round(t.avgResolve))
    }
  ]
}))

const categoryOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 张 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: byCategory.value.map((c) => ({ name: dictLabel(WO_CATEGORY, c.category), value: c.value }))
    }
  ]
}))

const overdueOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>已超时：{c} 小时' },
  grid: { left: 4, right: 40, top: 12, bottom: 4, containLabel: true },
  xAxis: { type: 'value' },
  yAxis: {
    type: 'category',
    inverse: true,
    data: overdueTop.value.map((o) => o.title),
    axisLabel: { width: 130, overflow: 'truncate', fontSize: 11 }
  },
  series: [
    {
      type: 'bar',
      barMaxWidth: 14,
      itemStyle: { color: '#DC2626', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11, formatter: '{c}h' },
      data: overdueTop.value.map((o) => Number((o.overdueMinutes / 60).toFixed(1)))
    }
  ]
}))

function slaColor2(rate: number): string {
  if (rate >= 95) return 'var(--color-success)'
  if (rate >= 85) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

// ---------------- SLA 展示 ----------------
function slaColor(row: unknown): string {
  const w = row as Workorder
  if (w.slaState === 'OVERDUE') return 'var(--color-danger)'
  if (w.slaState === 'WARNING') return 'var(--color-warning)'
  return 'var(--color-success)'
}

function slaRemainText(row: unknown): string {
  const w = row as Workorder
  if (w.status === 'CLOSED') return '已完成'
  const m = w.overdueMinutes
  if (m > 0) return `超时 ${formatMinutes(m)}`
  return `剩余 ${formatMinutes(-m)}`
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`
  if (minutes < 1440) return `${(minutes / 60).toFixed(1)}h`
  return `${(minutes / 1440).toFixed(1)}d`
}

// ---------------- 行内动作 ----------------
interface RowAction {
  action: string
  label: string
}

function nextActions(row: unknown): RowAction[] {
  const w = row as Workorder
  const map: Record<string, RowAction[]> = {
    PENDING: [{ action: 'accept', label: '受理' }],
    ACCEPTED: [
      { action: 'start', label: '开始处理' },
      { action: 'close', label: '关闭' }
    ],
    PROCESSING: [
      { action: 'confirm', label: '提交确认' },
      { action: 'suspend', label: '挂起' }
    ],
    WAIT_CONFIRM: [{ action: 'close', label: '关闭' }],
    SUSPENDED: [{ action: 'resume', label: '恢复处理' }]
  }
  return map[w.status] || []
}

async function doAction(row: unknown, action: string, label: string): Promise<void> {
  const w = row as Workorder
  await ElMessageBox.confirm(`确认对工单「${w.id}」执行「${label}」操作？`, '操作确认', { type: 'info' })
  await workorderApi.action(w.id, action)
  ElMessage.success(`${label}成功`)
  reloadAll()
}

// ---------------- 批量 ----------------
const batchAssignDialog = ref(false)
const batchAssigneeId = ref('')
const batchLoading = ref(false)

async function submitBatchAssign(): Promise<void> {
  if (!batchAssigneeId.value) {
    ElMessage.warning('请选择处理人')
    return
  }
  batchLoading.value = true
  try {
    const user = assignees.value.find((a) => a.id === batchAssigneeId.value)
    const res = await workorderApi.batchAssign(
      selection.value.map((s) => s.id),
      batchAssigneeId.value,
      user?.name || ''
    )
    ElMessage.success(`已指派 ${res.updated} 张工单`)
    batchAssignDialog.value = false
    batchAssigneeId.value = ''
    reloadAll()
  } finally {
    batchLoading.value = false
  }
}

async function batchClose(): Promise<void> {
  await ElMessageBox.confirm(`确认批量关闭 ${selection.value.length} 张工单？`, '批量关闭', {
    type: 'warning',
    confirmButtonText: '关闭工单'
  })
  const res = await workorderApi.batchClose(selection.value.map((s) => s.id))
  ElMessage.success(`已关闭 ${res.updated} 张工单`)
  reloadAll()
}

// ---------------- 新建 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const customerOptions = ref<{ id: string; label: string; level: string; region: string; deviceCount: number }[]>([])
const deviceOptions = ref<{ id: string; sn: string; name: string; model: string }[]>([])
const deviceSearching = ref(false)

const form = reactive({
  title: '',
  source: 'CUSTOMER',
  category: 'FAULT',
  priority: 'MEDIUM',
  customerId: '',
  customerName: '',
  contactName: '',
  contactPhone: '',
  deviceId: '',
  assigneeId: '',
  assigneeName: '',
  description: ''
})

const rules: FormRules = {
  title: [required('工单标题')],
  source: [requiredSelect('工单来源')],
  category: [requiredSelect('工单分类')],
  priority: [requiredSelect('优先级')],
  customerId: [requiredSelect('所属客户')],
  contactName: [required('联系人')],
  contactPhone: [required('联系电话'), phoneRule],
  description: [required('问题描述')]
}

function onCustomerChange(id: string): void {
  const c = customerOptions.value.find((x) => x.id === id)
  if (c) form.customerName = c.label
}

function onAssigneeChange(id: string): void {
  const a = assignees.value.find((x) => x.id === id)
  form.assigneeName = a?.name || ''
}

function onDeviceChange(id: string): void {
  const d = deviceOptions.value.find((x) => x.id === id)
  if (d && !form.title) form.title = `${d.model} 设备异常处理`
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
  Object.assign(form, {
    title: '',
    source: 'CUSTOMER',
    category: 'FAULT',
    priority: 'MEDIUM',
    customerId: '',
    customerName: '',
    contactName: '',
    contactPhone: '',
    deviceId: '',
    assigneeId: '',
    assigneeName: '',
    description: ''
  })
  deviceOptions.value = []
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await workorderApi.create({ ...form })
    ElMessage.success('工单已创建')
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

function goDetail(row: unknown): void {
  const w = row as Workorder
  router.push({ path: `/service/workorder-detail/${w.id}` })
}

// ---------------- 加载 ----------------
async function loadStat(): Promise<void> {
  const [s, t, o, r, a, c] = await Promise.all([
    workorderApi.statistics(),
    workorderApi.trend(12),
    workorderApi.overdueTop(),
    workorderApi.engineerRanking(),
    workorderApi.assignees(),
    customerApi.options()
  ])
  stat.value = s
  trend.value = t
  overdueTop.value = o
  engineerRanking.value = r
  assignees.value = a
  customerOptions.value = c
}

function reloadAll(): void {
  load()
  loadStat()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '工单编号' },
  { key: 'title', label: '工单标题' },
  { key: 'source', label: '来源', formatter: (row: Workorder) => dictLabel(WO_SOURCE, row.source) },
  { key: 'category', label: '分类', formatter: (row: Workorder) => dictLabel(WO_CATEGORY, row.category) },
  { key: 'priority', label: '优先级', formatter: (row: Workorder) => dictLabel(WO_PRIORITY, row.priority) },
  { key: 'status', label: '状态', formatter: (row: Workorder) => dictLabel(WO_STATUS, row.status) },
  { key: 'slaState', label: 'SLA 状态', formatter: (row: Workorder) => dictLabel(SLA_STATE, row.slaState) },
  { key: 'customerName', label: '客户' },
  { key: 'contactName', label: '联系人' },
  { key: 'contactPhone', label: '联系电话' },
  { key: 'deviceModel', label: '设备型号' },
  { key: 'deviceSn', label: '设备 SN' },
  { key: 'assigneeName', label: '处理人' },
  { key: 'satisfaction', label: '满意度' },
  { key: 'createdAt', label: '创建时间' },
  { key: 'closedAt', label: '关闭时间' }
]

onMounted(loadStat)
</script>

<style scoped lang="scss">
.chart-row {
  margin-top: 16px;
}
.sla-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  .remain {
    font-size: 11px;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.option-sub {
  float: right;
  color: var(--text-placeholder);
  font-size: 12px;
  margin-left: 12px;
}
</style>
