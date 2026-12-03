<template>
  <div class="page-container">
    <AppPageHeader :title="plan ? `用例执行 · ${plan.name}` : '用例执行'" :subtitle="plan ? `${plan.deviceModel} · ${plan.firmwareVersion} · ${plan.terminalScope}` : ''">
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回计划
        </el-button>
        <el-button @click="load" :disabled="dirtyCount > 0">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" :loading="submitting" :disabled="dirtyCount === 0" @click="submit">
          <el-icon><Check /></el-icon>
          提交执行结果（{{ dirtyCount }}）
        </el-button>
      </template>
    </AppPageHeader>

    <el-alert
      v-if="dirtyCount > 0"
      class="tip-alert"
      type="warning"
      show-icon
      :closable="false"
      :title="`当前有 ${dirtyCount} 条用例结果待提交`"
      description="提交后将写入执行记录并同步更新测试计划的进度与通过率；提交前请勿刷新页面。"
    />

    <el-row :gutter="16">
      <el-col :xs="24" :lg="18">
        <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="关键词">
            <el-input
              v-model="searchForm.keyword"
              placeholder="用例编号 / 标题 / 模块"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item label="执行结果">
            <el-select v-model="searchForm.result" multiple collapse-tags placeholder="全部结果" clearable style="width: 220px">
              <el-option v-for="r in CASE_RESULT" :key="r.value" :label="r.label" :value="r.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="所属模块">
            <el-select v-model="searchForm.module" multiple collapse-tags placeholder="全部模块" clearable style="width: 220px">
              <el-option v-for="m in moduleOptions" :key="m" :label="m" :value="m" />
            </el-select>
          </el-form-item>
        </AppSearchBar>
      </el-col>
      <el-col :xs="24" :lg="6">
        <div class="app-card execute-stat">
          <div class="execute-stat__title">本次执行概况</div>
          <div class="execute-stat__row">
            <span class="label">计划进度</span>
            <span class="tnum">{{ plan?.progress.executed ?? 0 }} / {{ plan?.progress.total ?? 0 }}</span>
          </div>
          <el-progress :percentage="planPercent" :stroke-width="8" :show-text="false" />
          <div class="execute-stat__row">
            <span class="label">当前通过率</span>
            <span class="tnum" :style="{ color: rateColor(plan?.passRate ?? 0) }">{{ formatPercent(plan?.passRate ?? 0) }}</span>
          </div>
          <div class="execute-stat__row">
            <span class="label">本页待提交</span>
            <span class="tnum">{{ dirtyCount }}</span>
          </div>
          <div class="execute-stat__row">
            <span class="label">已选用例</span>
            <span class="tnum">{{ selection.length }}</span>
          </div>
        </div>
      </el-col>
    </el-row>

    <AppTable
      :data="rows"
      :loading="loading"
      :total="total"
      :page="state.page"
      :page-size="state.pageSize"
      row-key="rowKey"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条用例任务</span>
        <el-tag v-if="selection.length" size="small" type="primary">已选 {{ selection.length }} 条</el-tag>
      </template>
      <template #toolbar-right>
        <el-button :disabled="!selection.length" @click="batchMark('PASS')">批量通过</el-button>
        <el-button :disabled="!selection.length" @click="batchMark('FAIL')">批量失败</el-button>
        <el-button :disabled="!selection.length" @click="batchMark('SKIPPED')">批量跳过</el-button>
        <el-button :disabled="dirtyCount === 0" @click="resetEdits">撤销改动</el-button>
      </template>

      <el-table-column type="expand">
        <template #default="{ row }">
          <div class="step-panel">
            <div class="step-panel__pre">
              <span class="label">前置条件</span>
              <span>{{ row.precondition || '无' }}</span>
            </div>
            <el-table :data="row.steps" size="small" border>
              <el-table-column type="index" label="#" width="50" align="center" />
              <el-table-column prop="step" label="操作步骤" min-width="320" />
              <el-table-column prop="expect" label="预期结果" min-width="320" />
            </el-table>
          </div>
        </template>
      </el-table-column>
      <el-table-column type="selection" width="46" :selectable="() => true" />
      <el-table-column prop="caseId" label="用例编号" width="160" fixed="left">
        <template #default="{ row }"><span class="mono">{{ row.caseId }}</span></template>
      </el-table-column>
      <el-table-column prop="title" label="用例标题" min-width="240" show-overflow-tooltip />
      <el-table-column prop="module" label="模块" width="110" />
      <el-table-column prop="priority" label="优先级" width="90" align="center">
        <template #default="{ row }"><AppStatusTag dict="case_priority" :value="row.priority" /></template>
      </el-table-column>
      <el-table-column prop="terminalModel" label="终端机型" min-width="170" show-overflow-tooltip />
      <el-table-column prop="osVersion" label="系统版本" width="130" />
      <el-table-column label="执行结果" width="150">
        <template #default="{ row }">
          <el-select v-model="row.editResult" size="small" style="width: 100%" :class="{ dirty: isDirty(row) }">
            <el-option v-for="r in CASE_RESULT" :key="r.value" :label="r.label" :value="r.value" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="备注" min-width="200">
        <template #default="{ row }">
          <el-input
            v-model="row.editRemark"
            size="small"
            placeholder="失败现象 / 备注"
            maxlength="80"
            :class="{ dirty: isDirty(row) }"
          />
        </template>
      </el-table-column>
      <el-table-column prop="executedAt" label="最近执行" width="160">
        <template #default="{ row }">
          <span class="tnum text-secondary">{{ row.executedAt || '未执行' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <el-tag v-if="isDirty(row)" size="small" type="warning" effect="plain">待提交</el-tag>
          <span v-else class="text-secondary">—</span>
        </template>
      </el-table-column>
    </AppTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { testApi } from '@/api/modules'
import { CASE_RESULT } from '@/types/enums'
import { formatPercent } from '@/utils/format'
import type { TestCaseStep, TestPlan } from '@/types/models'

defineOptions({ name: 'TestExecute' })

interface ExecRow {
  rowKey: string
  caseId: string
  title: string
  module: string
  priority: string
  precondition: string
  steps: TestCaseStep[]
  terminalModelId: string
  terminalModel: string
  osVersion: string
  result: string
  duration: number
  remark: string
  executedAt: string
  editResult: string
  editRemark: string
}

const route = useRoute()
const router = useRouter()
const planId = String(route.params.id || '')

const loading = ref(false)
const submitting = ref(false)
const plan = ref<TestPlan | null>(null)
const rows = ref<ExecRow[]>([])
const total = ref(0)
const selection = ref<ExecRow[]>([])
const moduleOptions = ref<string[]>([])

const state = reactive({ page: 1, pageSize: 20 })

const searchForm = reactive({
  keyword: '',
  result: [] as string[],
  module: [] as string[]
})

const planPercent = computed(() => {
  const p = plan.value
  if (!p?.progress.total) return 0
  return Math.round((p.progress.executed / p.progress.total) * 100)
})

function rateColor(rate: number): string {
  if (rate >= 92) return 'var(--color-success)'
  if (rate >= 80) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function isDirty(row: unknown): boolean {
  const r = row as ExecRow
  return r.editResult !== r.result || r.editRemark !== r.remark
}

const dirtyCount = computed(() => rows.value.filter(isDirty).length)

async function loadPlan(): Promise<void> {
  if (!planId) return
  plan.value = await testApi.planDetail(planId)
}

async function loadCases(): Promise<void> {
  if (!planId) return
  loading.value = true
  try {
    const res = await testApi.planCases(planId, {
      ...searchForm,
      page: state.page,
      pageSize: state.pageSize
    })
    rows.value = (res.list as unknown as Omit<ExecRow, 'rowKey' | 'editResult' | 'editRemark'>[]).map((r) => ({
      ...r,
      rowKey: `${r.caseId}__${r.terminalModelId}`,
      editResult: r.result,
      editRemark: r.remark
    }))
    total.value = res.total
    state.page = res.page
    state.pageSize = res.pageSize
  } catch {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function load(): Promise<void> {
  await Promise.all([loadPlan(), loadCases()])
}

function handleSearch(): void {
  state.page = 1
  loadCases()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', result: [], module: [] })
  state.page = 1
  loadCases()
}

function handlePageChange(page: number): void {
  state.page = page
  loadCases()
}

function handleSizeChange(size: number): void {
  state.pageSize = size
  state.page = 1
  loadCases()
}

function handleSelectionChange(sel: unknown[]): void {
  selection.value = sel as ExecRow[]
}

function batchMark(result: string): void {
  selection.value.forEach((r) => {
    r.editResult = result
  })
  ElMessage.success(`已将 ${selection.value.length} 条用例标记为「${CASE_RESULT.find((c) => c.value === result)?.label}」`)
}

function resetEdits(): void {
  rows.value.forEach((r) => {
    r.editResult = r.result
    r.editRemark = r.remark
  })
  ElMessage.info('已撤销本页未提交的改动')
}

async function submit(): Promise<void> {
  const items = rows.value
    .filter(isDirty)
    .map((r) => ({
      caseId: r.caseId,
      terminalModelId: r.terminalModelId,
      result: r.editResult,
      remark: r.editRemark
    }))
  if (!items.length) return
  await ElMessageBox.confirm(`确认提交 ${items.length} 条用例执行结果？提交后计划进度与通过率将同步更新。`, '提交确认', {
    type: 'info',
    confirmButtonText: '确认提交'
  })
  submitting.value = true
  try {
    const res = await testApi.execute(planId, items)
    ElMessage.success(`已提交 ${res.updated} 条执行结果`)
    await load()
  } finally {
    submitting.value = false
  }
}

function goBack(): void {
  router.push({ path: `/test/plan-detail/${planId}` })
}

async function loadOptions(): Promise<void> {
  const opt = await testApi.options()
  moduleOptions.value = opt.modules
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.tip-alert {
  margin-bottom: 16px;
}
.execute-stat {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border-color);
  }
  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    .label {
      color: var(--text-secondary);
    }
    .tnum {
      color: var(--text-primary);
      font-weight: 600;
    }
  }
}
.step-panel {
  padding: 12px 20px 16px 48px;
  background: var(--bg-hover);

  &__pre {
    display: flex;
    gap: 8px;
    font-size: 12.5px;
    color: var(--text-regular);
    margin-bottom: 10px;
    .label {
      color: var(--text-secondary);
      flex-shrink: 0;
    }
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
:deep(.dirty) .el-input__wrapper,
:deep(.el-input.dirty) .el-input__wrapper,
:deep(.el-select.dirty) .el-select__wrapper {
  box-shadow: 0 0 0 1px var(--color-warning) inset;
}
</style>
