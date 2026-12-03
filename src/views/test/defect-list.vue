<template>
  <div class="page-container">
    <AppPageHeader title="缺陷管理" subtitle="记录兼容性测试中发现的缺陷，跟踪指派、修复、验证与关闭的完整生命周期">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'test:defect:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          提交缺陷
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
          placeholder="编号 / 标题 / 型号 / 指派给"
          clearable
          style="width: 250px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="严重程度">
        <el-select v-model="searchForm.severity" multiple collapse-tags placeholder="全部" clearable style="width: 200px">
          <el-option v-for="s in DEFECT_SEVERITY" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="缺陷状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部" clearable style="width: 210px">
          <el-option v-for="s in DEFECT_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属模块">
        <el-select v-model="searchForm.module" multiple collapse-tags placeholder="全部模块" clearable style="width: 210px">
          <el-option v-for="m in DEFECT_MODULE" :key="m.value" :label="m.label" :value="m.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="searchForm.deviceModel" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 200px">
          <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="发现时间">
        <el-date-picker
          v-model="searchForm.foundRange"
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
      :default-sort="{ prop: 'foundAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个缺陷</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '缺陷列表')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="缺陷编号" width="160" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="openDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="title" label="缺陷标题" min-width="260" show-overflow-tooltip />
      <el-table-column prop="module" label="模块" width="110" />
      <el-table-column prop="severity" label="严重程度" width="110">
        <template #default="{ row }"><AppStatusTag dict="defect_severity" :value="row.severity" /></template>
      </el-table-column>
      <el-table-column prop="priority" label="优先级" width="90" align="center">
        <template #default="{ row }"><AppStatusTag dict="case_priority" :value="row.priority" /></template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="110">
        <template #default="{ row }"><AppStatusTag dict="defect_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="deviceModel" label="设备型号" width="140" show-overflow-tooltip />
      <el-table-column prop="firmwareVersion" label="固件版本" width="110" />
      <el-table-column prop="terminalModel" label="终端机型" min-width="170" show-overflow-tooltip />
      <el-table-column prop="osVersion" label="系统版本" width="130" />
      <el-table-column prop="assigneeName" label="指派给" width="110" />
      <el-table-column prop="reporterName" label="报告人" width="110" />
      <el-table-column prop="foundAt" label="发现时间" width="160" sortable="custom" />
      <el-table-column label="重开" width="80" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.reopenCount" size="small" type="danger" effect="plain">{{ row.reopenCount }}</el-tag>
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="130" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
          <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="13">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">缺陷模块分布</span>
            <span class="text-secondary">全量数据统计</span>
          </div>
          <AppChart :option="moduleBarOption" :height="300" :empty="!moduleStats.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="6">
        <div class="app-card">
          <div class="app-card__header"><span class="title">严重程度分布</span></div>
          <AppChart :option="severityPieOption" :height="300" :empty="!severityStats.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="5">
        <div class="app-card">
          <div class="app-card__header"><span class="title">状态分布</span></div>
          <AppChart :option="statusPieOption" :height="300" :empty="!statusStats.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 缺陷详情 -->
    <el-drawer v-model="detailVisible" title="缺陷详情" size="620px" :destroy-on-close="true">
      <div v-if="current" class="defect-detail">
        <div class="defect-detail__head">
          <div class="defect-detail__title">{{ current.title }}</div>
          <div class="defect-detail__meta">
            <span class="mono">{{ current.id }}</span>
            <AppStatusTag dict="defect_severity" :value="current.severity" />
            <AppStatusTag dict="case_priority" :value="current.priority" />
            <AppStatusTag dict="defect_status" :value="current.status" />
          </div>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="所属模块">{{ current.module }}</el-descriptions-item>
          <el-descriptions-item label="产品线">
            <AppStatusTag dict="product_line" :value="current.productLineCode" />
          </el-descriptions-item>
          <el-descriptions-item label="设备型号">{{ current.deviceModel }}</el-descriptions-item>
          <el-descriptions-item label="固件版本">{{ current.firmwareVersion }}</el-descriptions-item>
          <el-descriptions-item label="终端机型">{{ current.terminalModel }}</el-descriptions-item>
          <el-descriptions-item label="系统版本">{{ current.osVersion }}</el-descriptions-item>
          <el-descriptions-item label="关联用例">{{ current.caseId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="关联计划">
            <el-link v-if="current.planId" type="primary" underline="never" @click="goPlan">
              {{ current.planId }}
            </el-link>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="指派给">{{ current.assigneeName || '未指派' }}</el-descriptions-item>
          <el-descriptions-item label="报告人">{{ current.reporterName }}</el-descriptions-item>
          <el-descriptions-item label="发现时间">{{ current.foundAt }}</el-descriptions-item>
          <el-descriptions-item label="重开次数">{{ current.reopenCount }}</el-descriptions-item>
          <el-descriptions-item label="修复时间">{{ current.fixedAt || '—' }}</el-descriptions-item>
          <el-descriptions-item label="关闭时间">{{ current.closedAt || '—' }}</el-descriptions-item>
        </el-descriptions>

        <div class="defect-detail__block">
          <div class="defect-detail__block-title">复现步骤</div>
          <p class="defect-detail__text">{{ current.reproduceSteps || '—' }}</p>
        </div>
        <div class="defect-detail__grid">
          <div class="defect-detail__block">
            <div class="defect-detail__block-title">预期结果</div>
            <p class="defect-detail__text">{{ current.expectResult || '—' }}</p>
          </div>
          <div class="defect-detail__block">
            <div class="defect-detail__block-title">实际结果</div>
            <p class="defect-detail__text">{{ current.actualResult || '—' }}</p>
          </div>
        </div>

        <div class="defect-detail__block">
          <div class="defect-detail__block-title">处理动作</div>
          <div class="defect-detail__actions">
            <el-select v-model="actionStatus" placeholder="流转状态" style="width: 150px">
              <el-option v-for="s in DEFECT_STATUS" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
            <el-select v-model="actionAssignee" placeholder="指派给" filterable style="width: 170px">
              <el-option v-for="u in userOptions" :key="u.id" :label="u.label" :value="u.id" />
            </el-select>
            <el-button type="primary" :loading="acting" @click="applyAction">执行</el-button>
          </div>
        </div>

        <div class="defect-detail__block">
          <div class="defect-detail__block-title">评论（{{ current.comments.length }}）</div>
          <div v-if="current.comments.length" class="comment-list">
            <div v-for="(c, i) in current.comments" :key="i" class="comment-item">
              <div class="comment-item__head">
                <span class="user">{{ c.user }}</span>
                <span class="time">{{ c.at }}</span>
              </div>
              <div class="comment-item__content">{{ c.content }}</div>
            </div>
          </div>
          <p v-else class="defect-detail__text text-secondary">暂无评论</p>

          <div class="comment-editor">
            <el-input v-model="commentText" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="补充复现信息或处理说明…" />
            <el-button type="primary" :disabled="!commentText.trim()" :loading="commenting" @click="submitComment">发表评论</el-button>
          </div>
        </div>

        <div class="defect-detail__footer">
          <el-button @click="goPlan">查看测试计划</el-button>
          <el-button type="primary" @click="openDialog(current)">编辑缺陷</el-button>
        </div>
      </div>
    </el-drawer>

    <!-- 提交 / 编辑缺陷 -->
    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑缺陷' : '提交缺陷'"
      :confirm-loading="submitting"
      width="760px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="缺陷标题" prop="title">
              <el-input v-model="form.title" placeholder="一句话描述问题现象" maxlength="80" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="所属模块" prop="module">
              <el-select v-model="form.module" style="width: 100%">
                <el-option v-for="m in DEFECT_MODULE" :key="m.value" :label="m.label" :value="m.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="严重程度" prop="severity">
              <el-select v-model="form.severity" style="width: 100%">
                <el-option v-for="s in DEFECT_SEVERITY" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="优先级" prop="priority">
              <el-select v-model="form.priority" style="width: 100%">
                <el-option v-for="p in CASE_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="产品线" prop="productLineCode">
              <el-select v-model="form.productLineCode" style="width: 100%">
                <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="设备型号" prop="deviceModel">
              <el-select v-model="form.deviceModel" filterable style="width: 100%">
                <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="固件版本" prop="firmwareVersion">
              <el-select v-model="form.firmwareVersion" filterable style="width: 100%">
                <el-option v-for="v in firmwareVersions" :key="v" :label="v" :value="v" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="终端机型" prop="terminalModel">
              <el-select v-model="form.terminalModelId" filterable style="width: 100%" @change="onTerminalChange">
                <el-option v-for="t in terminalModelOptions" :key="t.id" :label="`${t.label}（${t.osVersion}）`" :value="t.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="系统版本" prop="osVersion">
              <el-input v-model="form.osVersion" placeholder="选择终端机型后自动带入" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="指派给" prop="assigneeId">
              <el-select v-model="form.assigneeId" filterable style="width: 100%">
                <el-option v-for="u in userOptions" :key="u.id" :label="u.label" :value="u.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="缺陷状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="s in DEFECT_STATUS" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="复现步骤" prop="reproduceSteps">
              <el-input v-model="form.reproduceSteps" type="textarea" :rows="3" maxlength="300" show-word-limit placeholder="1. 打开… 2. 点击… 3. 观察…" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="预期结果" prop="expectResult">
              <el-input v-model="form.expectResult" type="textarea" :rows="3" maxlength="200" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="实际结果" prop="actualResult">
              <el-input v-model="form.actualResult" type="textarea" :rows="3" maxlength="200" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { testApi, deviceApi, systemApi, terminalApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import {
  PRODUCT_LINES, DEFECT_SEVERITY, DEFECT_STATUS, DEFECT_MODULE, CASE_PRIORITY, dictLabel
} from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { Defect } from '@/types/models'

defineOptions({ name: 'TestDefect' })

const router = useRouter()

const routeKeyword = new URLSearchParams(window.location.hash.split('?')[1] || '').get('keyword') || ''

const searchForm = reactive({
  keyword: routeKeyword,
  severity: [] as string[],
  status: [] as string[],
  module: [] as string[],
  deviceModel: [] as string[],
  foundRange: [] as string[]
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
} = useTable<Defect>({
  fetcher: (params) => testApi.defects(params),
  initialQuery: {
    keyword: routeKeyword,
    severity: [],
    status: [],
    module: [],
    deviceModel: [],
    foundRange: []
  },
  defaultSort: { field: 'foundAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, {
    keyword: '',
    severity: [],
    status: [],
    module: [],
    deviceModel: [],
    foundRange: []
  })
  reset()
}

// ---------------- 统计 ----------------
const allDefects = ref<Defect[]>([])

const metrics = computed(() => {
  const all = allDefects.value
  const open = all.filter((d) => d.status !== 'CLOSED').length
  const severe = all.filter((d) => ['FATAL', 'CRITICAL'].includes(d.severity)).length
  const closedRate = all.length ? Number((((all.length - open) / all.length) * 100).toFixed(1)) : 0
  return [
    { label: '缺陷总数', value: all.length, icon: 'Warning', color: 'var(--color-primary)', suffix: '个', decimals: 0 },
    { label: '未关闭缺陷', value: open, icon: 'WarningFilled', color: 'var(--color-danger)', suffix: '个', decimals: 0 },
    { label: '致命 / 严重', value: severe, icon: 'CircleClose', color: '#F59E0B', suffix: '个', decimals: 0 },
    { label: '关闭率', value: closedRate, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '%', decimals: 1 }
  ]
})

function tally<T extends string>(items: T[]): { name: string; value: number }[] {
  const map: Record<string, number> = {}
  items.forEach((i) => {
    map[i] = (map[i] || 0) + 1
  })
  return Object.entries(map).map(([name, value]) => ({ name, value }))
}

const moduleStats = computed(() =>
  tally(allDefects.value.map((d) => d.module))
    .map((m) => ({ module: m.name, value: m.value }))
    .sort((a, b) => b.value - a.value)
)

const severityStats = computed(() =>
  DEFECT_SEVERITY.map((s) => ({
    name: s.label,
    value: allDefects.value.filter((d) => d.severity === s.value).length,
    color: s.color
  })).filter((d) => d.value > 0)
)

const statusStats = computed(() =>
  DEFECT_STATUS.map((s) => ({
    name: s.label,
    value: allDefects.value.filter((d) => d.status === s.value).length,
    color: s.color
  })).filter((d) => d.value > 0)
)

const moduleBarOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个缺陷' },
  grid: { left: 4, right: 30, top: 12, bottom: 4, containLabel: true },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: { type: 'category', inverse: true, data: moduleStats.value.map((m) => m.module), axisLabel: { fontSize: 11 } },
  series: [
    {
      type: 'bar',
      barMaxWidth: 14,
      itemStyle: { color: 'var(--color-warning)', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: moduleStats.value.map((m) => m.value)
    }
  ]
}))

const severityPieOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: severityStats.value.map((s) => ({ name: s.name, value: s.value, itemStyle: { color: s.color } }))
    }
  ]
}))

const statusPieOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['42%', '66%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: statusStats.value.map((s) => ({ name: s.name, value: s.value, itemStyle: { color: s.color } }))
    }
  ]
}))

async function loadAllDefects(): Promise<void> {
  const res = await testApi.defects({ page: 1, pageSize: 500 })
  allDefects.value = res.list
}

function reloadAll(): void {
  load()
  loadAllDefects()
}

// ---------------- 选项 ----------------
const deviceModelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])
const firmwareVersions = ref<string[]>([])
const terminalModelOptions = ref<{ id: string; label: string; osVersion: string; terminalTypeCode: string; platform: string }[]>([])
const userOptions = ref<{ id: string; label: string; deptName: string; roleNames: string[] }[]>([])

async function loadOptions(): Promise<void> {
  const [models, versions, terminals, users] = await Promise.all([
    deviceApi.models(),
    deviceApi.firmwareVersions(),
    terminalApi.modelOptions(),
    systemApi.userOptions()
  ])
  deviceModelOptions.value = models
  firmwareVersions.value = versions
  terminalModelOptions.value = terminals
  userOptions.value = users
}

// ---------------- 详情与动作 ----------------
const detailVisible = ref(false)
const current = ref<Defect | null>(null)
const actionStatus = ref('')
const actionAssignee = ref('')
const acting = ref(false)
const commentText = ref('')
const commenting = ref(false)

function openDetail(row: unknown): void {
  const d = row as Defect
  current.value = d
  actionStatus.value = d.status
  actionAssignee.value = d.assigneeId
  commentText.value = ''
  detailVisible.value = true
}

async function applyAction(): Promise<void> {
  const d = current.value
  if (!d) return
  acting.value = true
  try {
    let next = d
    if (actionStatus.value && actionStatus.value !== d.status) {
      next = await testApi.defectAction(d.id, 'status', { status: actionStatus.value })
    }
    if (actionAssignee.value && actionAssignee.value !== d.assigneeId) {
      const user = userOptions.value.find((u) => u.id === actionAssignee.value)
      next = await testApi.defectAction(d.id, 'assign', { assigneeId: actionAssignee.value, assigneeName: user?.label || '' })
    }
    current.value = next
    ElMessage.success('缺陷已更新')
    reloadAll()
  } finally {
    acting.value = false
  }
}

async function submitComment(): Promise<void> {
  const d = current.value
  if (!d || !commentText.value.trim()) return
  commenting.value = true
  try {
    const next = await testApi.defectAction(d.id, 'comment', { content: commentText.value.trim() })
    current.value = next
    commentText.value = ''
    ElMessage.success('评论已发表')
  } finally {
    commenting.value = false
  }
}

function goPlan(): void {
  if (current.value?.planId) router.push({ path: `/test/plan-detail/${current.value.planId}` })
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  title: '',
  module: '',
  severity: 'MAJOR',
  priority: 'P2',
  status: 'NEW',
  productLineCode: '',
  deviceModel: '',
  firmwareVersion: '',
  terminalModelId: '',
  terminalModel: '',
  osVersion: '',
  assigneeId: '',
  assigneeName: '',
  reproduceSteps: '',
  expectResult: '',
  actualResult: ''
})

const rules: FormRules = {
  title: [required('缺陷标题')],
  module: [requiredSelect('所属模块')],
  severity: [requiredSelect('严重程度')],
  priority: [requiredSelect('优先级')],
  productLineCode: [requiredSelect('产品线')],
  deviceModel: [requiredSelect('设备型号')],
  firmwareVersion: [requiredSelect('固件版本')],
  terminalModel: [requiredSelect('终端机型')],
  osVersion: [required('系统版本')],
  assigneeId: [requiredSelect('指派给')],
  status: [requiredSelect('缺陷状态')],
  reproduceSteps: [required('复现步骤')],
  expectResult: [required('预期结果')],
  actualResult: [required('实际结果')]
}

function onTerminalChange(id: string): void {
  const t = terminalModelOptions.value.find((x) => x.id === id)
  if (t) {
    form.terminalModel = t.label
    form.osVersion = t.osVersion
  }
}

function openDialog(row?: unknown): void {
  const d = row as Defect | undefined
  Object.assign(form, {
    id: d?.id || '',
    title: d?.title || '',
    module: d?.module || DEFECT_MODULE[0].value,
    severity: d?.severity || 'MAJOR',
    priority: d?.priority || 'P2',
    status: d?.status || 'NEW',
    productLineCode: d?.productLineCode || PRODUCT_LINES[0].value,
    deviceModel: d?.deviceModel || '',
    firmwareVersion: d?.firmwareVersion || '',
    terminalModelId: d?.terminalModelId || '',
    terminalModel: d?.terminalModel || '',
    osVersion: d?.osVersion || '',
    assigneeId: d?.assigneeId || '',
    assigneeName: d?.assigneeName || '',
    reproduceSteps: d?.reproduceSteps || '',
    expectResult: d?.expectResult || '',
    actualResult: d?.actualResult || ''
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const user = userOptions.value.find((u) => u.id === form.assigneeId)
    const payload = { ...form, assigneeName: user?.label || form.assigneeName }
    if (form.id) {
      await testApi.updateDefect(form.id, payload)
      ElMessage.success('缺陷已更新')
    } else {
      await testApi.createDefect(payload)
      ElMessage.success('缺陷已提交')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '缺陷编号' },
  { key: 'title', label: '缺陷标题' },
  { key: 'module', label: '模块' },
  { key: 'severity', label: '严重程度', formatter: (row: Defect) => dictLabel(DEFECT_SEVERITY, row.severity) },
  { key: 'priority', label: '优先级' },
  { key: 'status', label: '状态', formatter: (row: Defect) => dictLabel(DEFECT_STATUS, row.status) },
  { key: 'productLineCode', label: '产品线', formatter: (row: Defect) => dictLabel(PRODUCT_LINES, row.productLineCode) },
  { key: 'deviceModel', label: '设备型号' },
  { key: 'firmwareVersion', label: '固件版本' },
  { key: 'terminalModel', label: '终端机型' },
  { key: 'osVersion', label: '系统版本' },
  { key: 'assigneeName', label: '指派给' },
  { key: 'reporterName', label: '报告人' },
  { key: 'foundAt', label: '发现时间' },
  { key: 'fixedAt', label: '修复时间' },
  { key: 'closedAt', label: '关闭时间' },
  { key: 'reopenCount', label: '重开次数' }
]

onMounted(() => {
  loadOptions()
  loadAllDefects()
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
.defect-detail {
  &__head {
    padding-bottom: 14px;
    border-bottom: 1px solid var(--border-color);
    margin-bottom: 16px;
  }
  &__title {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.5;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 8px;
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
    word-break: break-word;
  }
  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  &__actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  &__footer {
    display: flex;
    gap: 10px;
    margin-top: 22px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
.comment-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.comment-item {
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--bg-hover);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    margin-bottom: 4px;
    .user {
      color: var(--color-primary);
      font-weight: 600;
    }
    .time {
      color: var(--text-placeholder);
    }
  }
  &__content {
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--text-regular);
    white-space: pre-wrap;
  }
}
.comment-editor {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-top: 12px;
  :deep(.el-textarea) {
    flex: 1;
  }
}
</style>
