<template>
  <div class="page-container">
    <AppPageHeader title="测试计划" subtitle="按设备型号与固件版本组织兼容性测试任务，跟踪执行进度与通过率">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'test:plan:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建测试计划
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
          placeholder="计划编号 / 名称 / 型号"
          clearable
          style="width: 230px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="计划状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 190px">
          <el-option v-for="s in PLAN_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 190px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="searchForm.deviceModel" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 200px">
          <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="负责人">
        <el-select v-model="searchForm.ownerId" placeholder="全部负责人" clearable filterable style="width: 170px">
          <el-option v-for="u in userOptions" :key="u.id" :label="u.label" :value="u.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="开始日期">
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
      :default-sort="{ prop: 'createdAt', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个测试计划</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '测试计划')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="id" label="计划编号" width="130" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
        </template>
      </el-table-column>
      <el-table-column prop="name" label="计划名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="deviceModel" label="设备型号" width="140" show-overflow-tooltip />
      <el-table-column prop="firmwareVersion" label="固件版本" width="110">
        <template #default="{ row }"><span class="tnum">{{ row.firmwareVersion }}</span></template>
      </el-table-column>
      <el-table-column prop="productLineCode" label="产品线" width="110">
        <template #default="{ row }"><AppStatusTag dict="product_line" :value="row.productLineCode" /></template>
      </el-table-column>
      <el-table-column label="执行进度" width="180">
        <template #default="{ row }">
          <div class="progress-cell">
            <el-progress :percentage="progressPercent(row)" :stroke-width="6" :show-text="false" />
            <span class="tnum">{{ row.progress.executed }}/{{ row.progress.total }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="passRate" label="通过率" width="120" sortable="custom">
        <template #default="{ row }">
          <span class="tnum" :style="{ color: rateColor(row.passRate) }">{{ formatPercent(row.passRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="defectCount" label="缺陷" width="90" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.defectCount" size="small" type="danger" effect="plain">{{ row.defectCount }}</el-tag>
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="负责人" width="110" />
      <el-table-column label="参与人" width="110" align="center">
        <template #default="{ row }">
          <el-tooltip :content="row.participants.join('、') || '暂无参与人'" placement="top">
            <span class="tnum">{{ row.participants.length }} 人</span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="110">
        <template #default="{ row }"><AppStatusTag dict="plan_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column label="起止日期" width="190">
        <template #default="{ row }">
          <span class="tnum text-secondary">{{ row.startDate }} ~ {{ row.endDate }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="230" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row)">详情</el-button>
          <el-button link type="primary" size="small" @click="goExecute(row)">执行</el-button>
          <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
          <el-dropdown trigger="click" @command="(cmd: string) => handleCommand(cmd, row)">
            <el-button link type="primary" size="small">
              更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="report">生成测试报告</el-dropdown-item>
                <el-dropdown-item command="archive">归档计划</el-dropdown-item>
                <el-dropdown-item command="remove" divided>删除计划</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </el-table-column>
    </AppTable>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">计划状态分布</span>
            <span class="text-secondary">按当前页数据统计</span>
          </div>
          <AppChart :option="statusPieOption" :height="280" :empty="!list.length" />
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">通过率区间分布</span>
            <span class="text-secondary">快速识别质量薄弱计划</span>
          </div>
          <AppChart :option="rateBarOption" :height="280" :empty="!list.length" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑测试计划' : '新建测试计划'"
      :confirm-loading="submitting"
      width="720px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="计划名称" prop="name">
              <el-input v-model="form.name" placeholder="如：智能网关 GW-3000 v2.4.1 兼容性测试" maxlength="60" show-word-limit />
            </el-form-item>
          </el-col>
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
            <el-form-item label="负责人" prop="ownerId">
              <el-select v-model="form.ownerId" placeholder="请选择负责人" filterable style="width: 100%">
                <el-option v-for="u in userOptions" :key="u.id" :label="`${u.label}（${u.deptName}）`" :value="u.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="开始日期" prop="startDate">
              <el-date-picker v-model="form.startDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="结束日期" prop="endDate">
              <el-date-picker v-model="form.endDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="终端范围" prop="terminalScope">
              <el-input v-model="form.terminalScope" placeholder="如：手机端 / 平板端 / 小程序端 主要机型" maxlength="80" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="参与人">
              <el-select v-model="form.participants" multiple filterable placeholder="选择参与测试的工程师" style="width: 100%">
                <el-option v-for="u in userOptions" :key="u.id" :label="u.label" :value="u.label" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="计划说明">
              <el-input v-model="form.description" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="测试目标、关注风险点等" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="计划状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio v-for="s in PLAN_STATUS" :key="s.value" :value="s.value">{{ s.label }}</el-radio>
              </el-radio-group>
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
import { testApi, deviceApi, systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { PRODUCT_LINES, PLAN_STATUS, dictLabel } from '@/types/enums'
import { formatPercent } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { TestPlan } from '@/types/models'

defineOptions({ name: 'TestPlan' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  productLineCode: [] as string[],
  deviceModel: [] as string[],
  ownerId: '',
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
  exportData,
  reloadAfterDelete
} = useTable<TestPlan>({
  fetcher: (params) => testApi.plans(params),
  initialQuery: { keyword: '', status: [], productLineCode: [], deviceModel: [], ownerId: '', dateRange: [] },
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
    productLineCode: [],
    deviceModel: [],
    ownerId: '',
    dateRange: []
  })
  reset()
}

// ---------------- 统计 ----------------
const stat = ref<Record<string, number> | null>(null)

const metrics = computed(() => [
  { label: '测试计划总数', value: stat.value?.planTotal ?? 0, icon: 'Calendar', color: 'var(--color-primary)', suffix: '个', decimals: 0 },
  { label: '进行中计划', value: stat.value?.planRunning ?? 0, icon: 'Loading', color: 'var(--color-warning)', suffix: '个', decimals: 0 },
  { label: '用例库规模', value: stat.value?.caseTotal ?? 0, icon: 'DocumentChecked', color: '#0EA5E9', suffix: '条', decimals: 0 },
  { label: '整体通过率', value: stat.value?.passRate ?? 0, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '%', decimals: 1 }
])

function progressPercent(row: unknown): number {
  const p = row as TestPlan
  if (!p.progress.total) return 0
  return Math.round((p.progress.executed / p.progress.total) * 100)
}

function rateColor(rate: number): string {
  if (rate >= 92) return 'var(--color-success)'
  if (rate >= 80) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

const statusPieOption = computed(() => {
  const data = PLAN_STATUS.map((s) => ({
    name: s.label,
    value: list.value.filter((p) => p.status === s.value).length,
    itemStyle: { color: s.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      { type: 'pie', radius: ['44%', '68%'], center: ['50%', '42%'], itemStyle: { borderWidth: 0 }, label: { show: false }, data }
    ]
  }
})

const rateBarOption = computed(() => {
  const buckets = [
    { label: '≥ 95%', color: '#16A34A', test: (v: number) => v >= 95 },
    { label: '90% ~ 95%', color: '#2563EB', test: (v: number) => v >= 90 && v < 95 },
    { label: '80% ~ 90%', color: '#F59E0B', test: (v: number) => v >= 80 && v < 90 },
    { label: '< 80%', color: '#DC2626', test: (v: number) => v < 80 }
  ]
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个计划' },
    grid: { left: 8, right: 20, top: 16, bottom: 4, containLabel: true },
    xAxis: { type: 'category', data: buckets.map((b) => b.label), axisLabel: { fontSize: 11 } },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        type: 'bar',
        barMaxWidth: 32,
        label: { show: true, position: 'top', color: 'var(--text-secondary)', fontSize: 11 },
        data: buckets.map((b) => ({
          value: list.value.filter((p) => b.test(p.passRate)).length,
          itemStyle: { color: b.color, borderRadius: [4, 4, 0, 0] }
        }))
      }
    ]
  }
})

// ---------------- 选项 ----------------
const deviceModelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])
const firmwareVersions = ref<string[]>([])
const userOptions = ref<{ id: string; label: string; deptName: string; roleNames: string[] }[]>([])

async function loadOptions(): Promise<void> {
  const [models, versions, users] = await Promise.all([
    deviceApi.models(),
    deviceApi.firmwareVersions(),
    systemApi.userOptions()
  ])
  deviceModelOptions.value = models
  firmwareVersions.value = versions
  userOptions.value = users
}

async function loadStats(): Promise<void> {
  stat.value = (await testApi.statistics()) as Record<string, number>
}

function reloadAll(): void {
  load()
  loadStats()
}

function goDetail(row: unknown): void {
  const p = row as TestPlan
  router.push({ path: `/test/plan-detail/${p.id}` })
}

function goExecute(row: unknown): void {
  const p = row as TestPlan
  router.push({ path: `/test/execute/${p.id}` })
}

async function handleCommand(cmd: string, row: unknown): Promise<void> {
  const p = row as TestPlan
  if (cmd === 'report') {
    await ElMessageBox.confirm(`将为计划「${p.name}」生成兼容性测试报告，是否继续？`, '生成报告', { type: 'info' })
    const report = await testApi.generateReport(p.id)
    ElMessage.success('测试报告已生成')
    router.push({ path: `/test/report-detail/${report.id}` })
  } else if (cmd === 'archive') {
    await testApi.updatePlan(p.id, { status: 'ARCHIVED' })
    ElMessage.success('计划已归档')
    load()
  } else if (cmd === 'remove') {
    await ElMessageBox.confirm(`确认删除测试计划「${p.name}」？关联的执行记录与缺陷将保留。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      confirmButtonClass: 'el-button--danger'
    })
    await testApi.removePlan(p.id)
    ElMessage.success('计划已删除')
    reloadAfterDelete()
    loadStats()
  }
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  name: '',
  productLineCode: '',
  deviceModel: '',
  firmwareVersion: '',
  terminalScope: '手机端 / 平板端 / 小程序端 / Web 端 主要机型',
  startDate: '',
  endDate: '',
  ownerId: '',
  participants: [] as string[],
  status: 'DRAFT',
  description: ''
})

const rules: FormRules = {
  name: [required('计划名称')],
  productLineCode: [requiredSelect('产品线')],
  deviceModel: [requiredSelect('设备型号')],
  firmwareVersion: [requiredSelect('固件版本')],
  ownerId: [requiredSelect('负责人')],
  startDate: [required('开始日期', 'change')],
  endDate: [required('结束日期', 'change')],
  terminalScope: [required('终端范围')]
}

function openDialog(row?: unknown): void {
  const p = row as TestPlan | undefined
  const today = new Date().toISOString().slice(0, 10)
  Object.assign(form, {
    id: p?.id || '',
    name: p?.name || '',
    productLineCode: p?.productLineCode || PRODUCT_LINES[0].value,
    deviceModel: p?.deviceModel || '',
    firmwareVersion: p?.firmwareVersion || '',
    terminalScope: p?.terminalScope || '手机端 / 平板端 / 小程序端 / Web 端 主要机型',
    startDate: p?.startDate || today,
    endDate: p?.endDate || today,
    ownerId: p?.ownerId || '',
    participants: p?.participants ? [...p.participants] : [],
    status: p?.status || 'DRAFT',
    description: p?.description || ''
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.startDate > form.endDate) {
    ElMessage.warning('结束日期不能早于开始日期')
    return
  }
  submitting.value = true
  try {
    const owner = userOptions.value.find((u) => u.id === form.ownerId)
    const payload = { ...form, ownerName: owner?.label || '' }
    if (form.id) {
      await testApi.updatePlan(form.id, payload)
      ElMessage.success('测试计划已更新')
    } else {
      await testApi.createPlan(payload)
      ElMessage.success('测试计划已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '计划编号' },
  { key: 'name', label: '计划名称' },
  { key: 'productLineCode', label: '产品线', formatter: (row: TestPlan) => dictLabel(PRODUCT_LINES, row.productLineCode) },
  { key: 'deviceModel', label: '设备型号' },
  { key: 'firmwareVersion', label: '固件版本' },
  { key: 'progress', label: '执行进度', formatter: (row: TestPlan) => `${row.progress.executed}/${row.progress.total}` },
  { key: 'passRate', label: '通过率(%)' },
  { key: 'defectCount', label: '缺陷数' },
  { key: 'ownerName', label: '负责人' },
  { key: 'participants', label: '参与人', formatter: (row: TestPlan) => row.participants.join('、') },
  { key: 'status', label: '状态', formatter: (row: TestPlan) => dictLabel(PLAN_STATUS, row.status) },
  { key: 'startDate', label: '开始日期' },
  { key: 'endDate', label: '结束日期' },
  { key: 'createdAt', label: '创建时间' }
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
.progress-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  :deep(.el-progress) {
    width: 130px;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
