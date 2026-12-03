<template>
  <div class="page-container">
    <AppPageHeader title="兼容性记录" subtitle="逐条沉淀设备与终端组合的验证结论、问题描述与规避方案，是矩阵单元格的数据来源">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'terminal:record:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增记录
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="设备型号 / 终端机型 / 结论"
          clearable
          style="width: 230px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 190px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="终端类型">
        <el-select v-model="searchForm.terminalTypeCode" multiple collapse-tags placeholder="全部类型" clearable style="width: 190px">
          <el-option v-for="t in TERMINAL_TYPES" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="兼容等级">
        <el-select v-model="searchForm.level" multiple collapse-tags placeholder="全部等级" clearable style="width: 210px">
          <el-option v-for="l in COMPAT_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="记录状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 180px">
          <el-option v-for="s in COMPAT_RECORD_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="系统版本">
        <el-input v-model="searchForm.osVersion" placeholder="如 Android 16" clearable style="width: 170px" />
      </el-form-item>
    </AppSearchBar>

    <AppTable
      :data="list"
      :loading="loading"
      :total="total"
      :page="state.page"
      :page-size="state.pageSize"
      :default-sort="{ prop: 'verifiedAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条记录</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '兼容性记录')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="记录编号" width="116" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="openDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="deviceModel" label="设备型号" min-width="150" show-overflow-tooltip />
      <el-table-column prop="firmwareVersion" label="固件版本" width="110">
        <template #default="{ row }"><span class="tnum">{{ row.firmwareVersion }}</span></template>
      </el-table-column>
      <el-table-column prop="productLineCode" label="产品线" width="110">
        <template #default="{ row }"><AppStatusTag dict="product_line" :value="row.productLineCode" /></template>
      </el-table-column>
      <el-table-column prop="terminalTypeCode" label="终端类型" width="110">
        <template #default="{ row }"><AppStatusTag dict="terminal_type" :value="row.terminalTypeCode" /></template>
      </el-table-column>
      <el-table-column prop="terminalModel" label="终端机型" min-width="180" show-overflow-tooltip />
      <el-table-column prop="osVersion" label="系统版本" width="140" show-overflow-tooltip />
      <el-table-column prop="level" label="兼容等级" width="110">
        <template #default="{ row }"><AppStatusTag dict="compat_level" :value="row.level" /></template>
      </el-table-column>
      <el-table-column prop="conclusion" label="验证结论" min-width="220" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'text-secondary': !row.conclusion }">{{ row.conclusion || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="缺陷" width="90" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.defectIds.length" size="small" type="danger" effect="plain">{{ row.defectIds.length }}</el-tag>
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="记录状态" width="110">
        <template #default="{ row }"><AppStatusTag dict="compat_record_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="verifiedBy" label="验证人" width="110" />
      <el-table-column prop="verifiedAt" label="验证时间" width="160" sortable="custom">
        <template #default="{ row }"><span class="tnum text-secondary">{{ row.verifiedAt }}</span></template>
      </el-table-column>

      <el-table-column label="操作" width="180" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
          <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="9">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">不兼容组合 Top 10</span>
            <span class="text-secondary">按记录条数排序</span>
          </div>
          <AppChart :option="incompatibleOption" :height="300" :empty="!incompatibleTop.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="9">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">各终端类型兼容分布</span>
            <span class="text-secondary">堆叠对比</span>
          </div>
          <AppChart :option="byTerminalOption" :height="300" :empty="!byTerminal.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="6">
        <div class="app-card">
          <div class="app-card__header"><span class="title">等级占比</span></div>
          <AppChart :option="levelPieOption" :height="300" :empty="!levelDistribution.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="兼容性记录详情" size="560px" :destroy-on-close="true">
      <div v-if="current" class="record-detail">
        <div class="record-detail__head">
          <div class="record-detail__id mono">{{ current.id }}</div>
          <div class="record-detail__tags">
            <AppStatusTag dict="compat_level" :value="current.level" />
            <AppStatusTag dict="compat_record_status" :value="current.status" />
          </div>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="设备型号">{{ current.deviceModel }}</el-descriptions-item>
          <el-descriptions-item label="固件版本">{{ current.firmwareVersion }}</el-descriptions-item>
          <el-descriptions-item label="产品线">
            <AppStatusTag dict="product_line" :value="current.productLineCode" />
          </el-descriptions-item>
          <el-descriptions-item label="终端类型">
            <AppStatusTag dict="terminal_type" :value="current.terminalTypeCode" />
          </el-descriptions-item>
          <el-descriptions-item label="终端机型" :span="2">{{ current.terminalModel }}</el-descriptions-item>
          <el-descriptions-item label="系统版本" :span="2">{{ current.osVersion }}</el-descriptions-item>
          <el-descriptions-item label="验证人">{{ current.verifiedBy }}</el-descriptions-item>
          <el-descriptions-item label="验证时间">{{ current.verifiedAt }}</el-descriptions-item>
          <el-descriptions-item label="关联测试计划" :span="2">
            {{ current.testPlanId || '未关联' }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="record-detail__block">
          <div class="record-detail__block-title">验证结论</div>
          <p class="record-detail__text">{{ current.conclusion || '—' }}</p>
        </div>
        <div class="record-detail__block">
          <div class="record-detail__block-title">问题描述</div>
          <p class="record-detail__text">{{ current.issueDesc || '无已知问题' }}</p>
        </div>
        <div class="record-detail__block">
          <div class="record-detail__block-title">规避方案</div>
          <p class="record-detail__text">{{ current.solution || '无需特殊处理' }}</p>
        </div>

        <div v-if="relatedDefects.length" class="record-detail__block">
          <div class="record-detail__block-title">关联缺陷（{{ relatedDefects.length }}）</div>
          <div class="record-detail__defects">
            <div v-for="d in relatedDefects" :key="d.id" class="defect-item">
              <div class="defect-item__title">
                <span class="mono">{{ d.id }}</span>
                {{ d.title }}
              </div>
              <div class="defect-item__meta">
                <AppStatusTag dict="defect_severity" :value="d.severity" />
                <AppStatusTag dict="defect_status" :value="d.status" />
                <span class="text-secondary">{{ d.module }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="record-detail__footer">
          <el-button @click="goMatrix(current)">
            <el-icon><Grid /></el-icon>
            在矩阵中定位
          </el-button>
          <el-button type="primary" @click="openDialog(current)">编辑记录</el-button>
        </div>
      </div>
    </el-drawer>

    <!-- 新增 / 编辑 -->
    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑兼容性记录' : '新增兼容性记录'"
      :confirm-loading="submitting"
      width="700px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="产品线" prop="productLineCode">
              <el-select v-model="form.productLineCode" placeholder="请选择产品线" style="width: 100%">
                <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备型号" prop="deviceModel">
              <el-select v-model="form.deviceModel" placeholder="请选择设备型号" filterable style="width: 100%">
                <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="固件版本" prop="firmwareVersion">
              <el-select v-model="form.firmwareVersion" placeholder="请选择固件版本" filterable style="width: 100%">
                <el-option v-for="v in firmwareVersions" :key="v" :label="v" :value="v" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="终端机型" prop="terminalModelId">
              <el-select v-model="form.terminalModelId" placeholder="请选择终端机型" filterable style="width: 100%" @change="onTerminalChange">
                <el-option
                  v-for="t in terminalModelOptions"
                  :key="t.id"
                  :label="`${t.label}（${t.osVersion}）`"
                  :value="t.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="系统版本" prop="osVersion">
              <el-input v-model="form.osVersion" placeholder="选择终端机型后自动带入" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="兼容等级" prop="level">
              <el-select v-model="form.level" placeholder="请选择兼容等级" style="width: 100%">
                <el-option v-for="l in COMPAT_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="记录状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="s in COMPAT_RECORD_STATUS" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="验证结论" prop="conclusion">
              <el-input v-model="form.conclusion" type="textarea" :rows="2" maxlength="120" show-word-limit placeholder="一句话总结适配结果" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="问题描述">
              <el-input v-model="form.issueDesc" type="textarea" :rows="3" maxlength="300" show-word-limit placeholder="如无问题可留空" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="规避方案">
              <el-input v-model="form.solution" type="textarea" :rows="3" maxlength="300" show-word-limit placeholder="如无需特殊处理可留空" />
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
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { compatApi, deviceApi, terminalApi, testApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { PRODUCT_LINES, TERMINAL_TYPES, COMPAT_LEVEL, COMPAT_RECORD_STATUS, dictLabel } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { CompatibilityRecord, Defect } from '@/types/models'

defineOptions({ name: 'CompatRecord' })

const router = useRouter()

// 从路由 query 带入的初始条件
const routeQuery = new URLSearchParams(window.location.hash.split('?')[1] || '')
const initialOsVersion = routeQuery.get('osVersion') || ''
const initialId = routeQuery.get('id') || ''
const initialKeyword = routeQuery.get('keyword') || ''

const searchForm = reactive({
  keyword: initialKeyword,
  productLineCode: [] as string[],
  terminalTypeCode: [] as string[],
  level: [] as string[],
  status: [] as string[],
  osVersion: initialOsVersion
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
  exportData,
  reloadAfterDelete
} = useTable<CompatibilityRecord>({
  fetcher: (params) => compatApi.records(params),
  initialQuery: {
    keyword: initialKeyword,
    productLineCode: [],
    terminalTypeCode: [],
    level: [],
    status: [],
    osVersion: initialOsVersion
  },
  defaultSort: { field: 'verifiedAt', order: 'desc' },
  defaultPageSize: 20
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, {
    keyword: '',
    productLineCode: [],
    terminalTypeCode: [],
    level: [],
    status: [],
    osVersion: ''
  })
  reset()
}

// ---------------- 统计 ----------------
const coverage = ref<{
  total: number
  tested: number
  incompatible: number
  byLevel: { level: string; value: number }[]
} | null>(null)
const pendingTotal = ref(0)

const metrics = computed(() => [
  { label: '记录总数', value: coverage.value?.total ?? 0, icon: 'Files', color: 'var(--color-primary)', suffix: '条' },
  { label: '已通过验证', value: coverage.value?.tested ?? 0, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '条' },
  { label: '待审核', value: pendingTotal.value, icon: 'Clock', color: 'var(--color-warning)', suffix: '条' },
  { label: '不兼容项', value: coverage.value?.incompatible ?? 0, icon: 'WarningFilled', color: 'var(--color-danger)', suffix: '条' }
])

const levelDistribution = computed(() => coverage.value?.byLevel ?? [])

const incompatibleTop = ref<{ name: string; value: number }[]>([])
const byTerminal = ref<{ name: string; code: string; total: number; full: number; compatible: number; partial: number; incompatible: number }[]>([])

const incompatibleOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>不兼容记录：{c} 条' },
  grid: { left: 8, right: 36, top: 10, bottom: 4, containLabel: true },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: {
    type: 'category',
    inverse: true,
    data: incompatibleTop.value.map((i) => i.name),
    axisLabel: { width: 120, overflow: 'truncate', fontSize: 11 }
  },
  series: [
    {
      type: 'bar',
      barMaxWidth: 13,
      itemStyle: { color: '#DC2626', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: incompatibleTop.value.map((i) => i.value)
    }
  ]
}))

const byTerminalOption = computed(() => {
  const names = byTerminal.value.map((t) => t.name)
  const mk = (key: 'full' | 'compatible' | 'partial' | 'incompatible', label: string, color: string) => ({
    name: label,
    type: 'bar',
    stack: 'total',
    barMaxWidth: 22,
    itemStyle: { color },
    data: byTerminal.value.map((t) => t[key])
  })
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    grid: { left: 4, right: 12, top: 20, bottom: 34, containLabel: true },
    xAxis: { type: 'category', data: names, axisLabel: { fontSize: 10, interval: 0, rotate: names.some((n) => n.length > 4) ? 28 : 0 } },
    yAxis: { type: 'value' },
    series: [
      mk('full', '完全兼容', '#16A34A'),
      mk('compatible', '兼容', '#2563EB'),
      mk('partial', '部分兼容', '#F59E0B'),
      mk('incompatible', '不兼容', '#DC2626')
    ]
  }
})

const levelPieOption = computed(() => {
  const data = COMPAT_LEVEL.map((l) => ({
    name: l.label,
    value: levelDistribution.value.find((x) => x.level === l.value)?.value || 0,
    itemStyle: { color: l.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      {
        type: 'pie',
        radius: ['44%', '68%'],
        center: ['50%', '42%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data
      }
    ]
  }
})

// ---------------- 选项 ----------------
const deviceModelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])
const firmwareVersions = ref<string[]>([])
const terminalModelOptions = ref<{ id: string; label: string; osVersion: string; terminalTypeCode: string; platform: string }[]>([])

async function loadOptions(): Promise<void> {
  const [models, versions, terminals] = await Promise.all([
    deviceApi.models(),
    deviceApi.firmwareVersions(),
    terminalApi.modelOptions()
  ])
  deviceModelOptions.value = models
  firmwareVersions.value = versions
  terminalModelOptions.value = terminals
}

async function loadStats(): Promise<void> {
  const [cov, inTop, byTerm, pending] = await Promise.all([
    compatApi.coverage(),
    compatApi.incompatibleTop(),
    compatApi.byTerminal(),
    compatApi.records({ page: 1, pageSize: 1, status: 'PENDING_REVIEW' })
  ])
  coverage.value = cov as unknown as typeof coverage.value
  incompatibleTop.value = inTop
  byTerminal.value = byTerm
  pendingTotal.value = pending.total
}

function reloadAll(): void {
  load()
  loadStats()
}

// ---------------- 详情 ----------------
const detailVisible = ref(false)
const current = ref<CompatibilityRecord | null>(null)
const relatedDefects = ref<Defect[]>([])

async function openDetail(row: unknown): Promise<void> {
  const r = row as CompatibilityRecord
  current.value = r
  detailVisible.value = true
  relatedDefects.value = []
  if (r.defectIds?.length) {
    const results = await Promise.all(
      r.defectIds.map((id) => testApi.defectDetail(id).catch(() => null))
    )
    relatedDefects.value = results.filter((d): d is Defect => !!d)
  }
}

function goMatrix(row: unknown): void {
  const r = row as CompatibilityRecord
  router.push({ path: '/terminal/matrix', query: { deviceModel: r.deviceModel, firmwareVersion: r.firmwareVersion } })
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  productLineCode: '',
  deviceModel: '',
  firmwareVersion: '',
  terminalModelId: '',
  terminalModel: '',
  terminalTypeCode: '',
  osVersion: '',
  level: 'FULL',
  conclusion: '',
  issueDesc: '',
  solution: '',
  status: 'PENDING_REVIEW'
})

const rules: FormRules = {
  productLineCode: [requiredSelect('产品线')],
  deviceModel: [requiredSelect('设备型号')],
  firmwareVersion: [requiredSelect('固件版本')],
  terminalModelId: [requiredSelect('终端机型')],
  osVersion: [required('系统版本')],
  level: [requiredSelect('兼容等级')],
  conclusion: [required('验证结论')]
}

function onTerminalChange(id: string): void {
  const t = terminalModelOptions.value.find((x) => x.id === id)
  if (t) {
    form.terminalModel = t.label
    form.terminalTypeCode = t.terminalTypeCode
    form.osVersion = t.osVersion
  }
}

function openDialog(row?: unknown): void {
  const r = row as CompatibilityRecord | undefined
  if (r) {
    Object.assign(form, {
      id: r.id,
      productLineCode: r.productLineCode,
      deviceModel: r.deviceModel,
      firmwareVersion: r.firmwareVersion,
      terminalModelId: r.terminalModelId,
      terminalModel: r.terminalModel,
      terminalTypeCode: r.terminalTypeCode,
      osVersion: r.osVersion,
      level: r.level,
      conclusion: r.conclusion,
      issueDesc: r.issueDesc,
      solution: r.solution,
      status: r.status
    })
  } else {
    Object.assign(form, {
      id: '',
      productLineCode: '',
      deviceModel: '',
      firmwareVersion: '',
      terminalModelId: '',
      terminalModel: '',
      terminalTypeCode: '',
      osVersion: '',
      level: 'FULL',
      conclusion: '',
      issueDesc: '',
      solution: '',
      status: 'PENDING_REVIEW'
    })
  }
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    if (form.id) {
      await compatApi.update(form.id, { ...form })
      ElMessage.success('兼容性记录已更新')
    } else {
      await compatApi.create({ ...form })
      ElMessage.success('兼容性记录已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const r = row as CompatibilityRecord
  await ElMessageBox.confirm(
    `确认删除记录「${r.id}」（${r.deviceModel} × ${r.terminalModel}）？删除后矩阵对应单元格将变为待测状态。`,
    '删除确认',
    { type: 'warning', confirmButtonText: '删除', confirmButtonClass: 'el-button--danger' }
  )
  await compatApi.remove(r.id)
  ElMessage.success('记录已删除')
  reloadAfterDelete()
  loadStats()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '记录编号' },
  { key: 'deviceModel', label: '设备型号' },
  { key: 'firmwareVersion', label: '固件版本' },
  { key: 'productLineCode', label: '产品线', formatter: (row: CompatibilityRecord) => dictLabel(PRODUCT_LINES, row.productLineCode) },
  { key: 'terminalModel', label: '终端机型' },
  { key: 'osVersion', label: '系统版本' },
  { key: 'terminalTypeCode', label: '终端类型', formatter: (row: CompatibilityRecord) => dictLabel(TERMINAL_TYPES, row.terminalTypeCode) },
  { key: 'level', label: '兼容等级', formatter: (row: CompatibilityRecord) => dictLabel(COMPAT_LEVEL, row.level) },
  { key: 'conclusion', label: '验证结论' },
  { key: 'issueDesc', label: '问题描述' },
  { key: 'solution', label: '规避方案' },
  { key: 'status', label: '记录状态', formatter: (row: CompatibilityRecord) => dictLabel(COMPAT_RECORD_STATUS, row.status) },
  { key: 'verifiedBy', label: '验证人' },
  { key: 'verifiedAt', label: '验证时间' }
]

onMounted(async () => {
  loadOptions()
  loadStats()
  if (initialId) {
    try {
      const r = await compatApi.detail(initialId)
      openDetail(r)
    } catch {
      /* 记录不存在时忽略 */
    }
  }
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
.record-detail {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  &__id {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }
  &__tags {
    display: flex;
    gap: 6px;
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
  &__defects {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  &__footer {
    display: flex;
    gap: 10px;
    margin-top: 22px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
.defect-item {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-hover);

  &__title {
    font-size: 12.5px;
    color: var(--text-primary);
    margin-bottom: 6px;
    .mono {
      color: var(--color-primary);
      margin-right: 6px;
    }
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
}
</style>
