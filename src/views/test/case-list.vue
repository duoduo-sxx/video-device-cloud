<template>
  <div class="page-container">
    <AppPageHeader title="测试用例库" subtitle="沉淀可复用的兼容性验证用例，按模块与优先级组织，供测试计划引用执行">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'test:case:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增用例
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
          placeholder="用例编号 / 标题 / 模块"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="所属模块">
        <el-select v-model="searchForm.module" multiple collapse-tags placeholder="全部模块" clearable style="width: 240px">
          <el-option v-for="m in DEFECT_MODULE" :key="m.value" :label="m.label" :value="m.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级">
        <el-select v-model="searchForm.priority" multiple collapse-tags placeholder="全部优先级" clearable style="width: 200px">
          <el-option v-for="p in CASE_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          :default-sort="{ prop: 'lastUpdatedAt', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条用例</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '测试用例库')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="id" label="用例编号" width="170" fixed="left">
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="openDetail(row)"><span class="mono">{{ row.id }}</span></el-link>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="用例标题" min-width="260" show-overflow-tooltip />
          <el-table-column prop="module" label="模块" width="110" />
          <el-table-column prop="priority" label="优先级" width="90" align="center">
            <template #default="{ row }"><AppStatusTag dict="case_priority" :value="row.priority" /></template>
          </el-table-column>
          <el-table-column label="步骤数" width="90" align="right">
            <template #default="{ row }"><span class="tnum">{{ row.steps.length }}</span></template>
          </el-table-column>
          <el-table-column label="适用终端" min-width="190">
            <template #default="{ row }">
              <div class="tag-row">
                <el-tag v-for="t in row.applicableTerminals" :key="t" size="small" effect="plain">
                  {{ terminalLabel(t) }}
                </el-tag>
                <span v-if="!row.applicableTerminals.length" class="text-secondary">通用</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="自动化" width="90" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.autoTestable ? 'success' : 'info'" effect="light">
                {{ row.autoTestable ? '可自动' : '手工' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="executionCount" label="执行次数" width="100" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.executionCount }}</span></template>
          </el-table-column>
          <el-table-column prop="passRate" label="通过率" width="120" sortable="custom">
            <template #default="{ row }">
              <span class="tnum" :style="{ color: rateColor(row.passRate) }">{{ formatPercent(row.passRate) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="lastUpdatedBy" label="最后更新人" width="120" />
          <el-table-column prop="lastUpdatedAt" label="最后更新时间" width="160" sortable="custom" />

          <el-table-column label="操作" width="180" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">查看</el-button>
              <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header"><span class="title">模块用例分布</span></div>
          <AppChart :option="moduleBarOption" :height="320" :empty="!moduleStats.length" />
        </div>
        <div class="app-card">
          <div class="app-card__header"><span class="title">优先级分布</span></div>
          <AppChart :option="priorityPieOption" :height="230" :empty="!priorityStats.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 用例详情 -->
    <el-drawer v-model="detailVisible" title="用例详情" size="560px" :destroy-on-close="true">
      <div v-if="current" class="case-detail">
        <div class="case-detail__head">
          <div class="case-detail__title">{{ current.title }}</div>
          <div class="case-detail__meta">
            <span class="mono">{{ current.id }}</span>
            <el-tag size="small" effect="plain">{{ current.module }}</el-tag>
            <AppStatusTag dict="case_priority" :value="current.priority" />
            <el-tag size="small" :type="current.autoTestable ? 'success' : 'info'" effect="light">
              {{ current.autoTestable ? '可自动化' : '手工执行' }}
            </el-tag>
          </div>
        </div>

        <div class="case-detail__block">
          <div class="case-detail__block-title">前置条件</div>
          <p class="case-detail__text">{{ current.precondition || '无' }}</p>
        </div>

        <div class="case-detail__block">
          <div class="case-detail__block-title">操作步骤（{{ current.steps.length }}）</div>
          <el-table :data="current.steps" size="small" border>
            <el-table-column type="index" label="#" width="50" align="center" />
            <el-table-column prop="step" label="操作步骤" min-width="240" />
            <el-table-column prop="expect" label="预期结果" min-width="240" />
          </el-table>
        </div>

        <div class="case-detail__block">
          <div class="case-detail__block-title">适用终端 / 标签</div>
          <div class="tag-row">
            <el-tag v-for="t in current.applicableTerminals" :key="t" size="small" effect="plain">{{ terminalLabel(t) }}</el-tag>
            <el-tag v-for="g in current.tags" :key="g" size="small" type="warning" effect="plain">#{{ g }}</el-tag>
            <span v-if="!current.applicableTerminals.length && !current.tags.length" class="text-secondary">无</span>
          </div>
        </div>

        <el-descriptions :column="2" border>
          <el-descriptions-item label="执行次数">{{ current.executionCount }}</el-descriptions-item>
          <el-descriptions-item label="通过率">{{ formatPercent(current.passRate) }}</el-descriptions-item>
          <el-descriptions-item label="最后更新人">{{ current.lastUpdatedBy }}</el-descriptions-item>
          <el-descriptions-item label="最后更新时间">{{ current.lastUpdatedAt }}</el-descriptions-item>
        </el-descriptions>

        <div class="case-detail__footer">
          <el-button type="primary" @click="openDialog(current)">编辑用例</el-button>
        </div>
      </div>
    </el-drawer>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑测试用例' : '新增测试用例'"
      :confirm-loading="submitting"
      width="760px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="所属模块" prop="module">
              <el-select v-model="form.module" placeholder="请选择模块" style="width: 100%">
                <el-option v-for="m in DEFECT_MODULE" :key="m.value" :label="m.label" :value="m.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="优先级" prop="priority">
              <el-select v-model="form.priority" style="width: 100%">
                <el-option v-for="p in CASE_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="用例标题" prop="title">
              <el-input v-model="form.title" placeholder="如：Android 16 下设备绑定流程校验" maxlength="80" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="前置条件" prop="precondition">
              <el-input v-model="form.precondition" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="账号状态、设备状态、网络环境等" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="操作步骤">
              <div class="steps-editor">
                <div v-for="(s, i) in form.steps" :key="i" class="steps-editor__row">
                  <span class="steps-editor__index">{{ i + 1 }}</span>
                  <el-input v-model="s.step" placeholder="操作步骤" />
                  <el-input v-model="s.expect" placeholder="预期结果" />
                  <el-button link type="danger" :disabled="form.steps.length <= 1" @click="removeStep(i)">
                    <el-icon><Delete /></el-icon>
                  </el-button>
                </div>
                <el-button link type="primary" @click="addStep">
                  <el-icon><Plus /></el-icon>
                  添加步骤
                </el-button>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="适用终端">
              <el-select v-model="form.applicableTerminals" multiple placeholder="不选表示通用" style="width: 100%">
                <el-option v-for="t in TERMINAL_TYPES" :key="t.value" :label="t.label" :value="t.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="标签">
              <el-select v-model="form.tags" multiple filterable allow-create default-first-option placeholder="输入后回车创建标签" style="width: 100%">
                <el-option v-for="g in TAG_PRESET" :key="g" :label="g" :value="g" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="可自动化">
              <el-switch v-model="form.autoTestable" />
              <span class="text-secondary" style="margin-left: 10px">开启后可用于自动化回归</span>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { testApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { CASE_PRIORITY, DEFECT_MODULE, TERMINAL_TYPES, dictLabel } from '@/types/enums'
import { formatPercent } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { TestCase, TestCaseStep } from '@/types/models'

defineOptions({ name: 'TestCase' })

const TAG_PRESET = ['冒烟', '回归', '边界', '性能', '异常场景', '中断恢复']

const searchForm = reactive({
  keyword: '',
  module: [] as string[],
  priority: [] as string[]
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
} = useTable<TestCase>({
  fetcher: (params) => testApi.cases(params),
  initialQuery: { keyword: '', module: [], priority: [] },
  defaultSort: { field: 'lastUpdatedAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', module: [], priority: [] })
  reset()
}

function terminalLabel(code: string): string {
  return dictLabel(TERMINAL_TYPES, code)
}

function rateColor(rate: number): string {
  if (rate >= 92) return 'var(--color-success)'
  if (rate >= 80) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

// ---------------- 统计 ----------------
const allCases = ref<TestCase[]>([])

const metrics = computed(() => {
  const all = allCases.value
  const auto = all.filter((c) => c.autoTestable).length
  const modules = new Set(all.map((c) => c.module)).size
  const avgRate = all.length ? Number((all.reduce((s, c) => s + c.passRate, 0) / all.length).toFixed(1)) : 0
  return [
    { label: '用例总数', value: all.length, icon: 'DocumentChecked', color: 'var(--color-primary)', suffix: '条', decimals: 0 },
    { label: '可自动化用例', value: auto, icon: 'MagicStick', color: 'var(--color-success)', suffix: '条', decimals: 0 },
    { label: '覆盖模块数', value: modules, icon: 'Grid', color: '#0EA5E9', suffix: '个', decimals: 0 },
    { label: '平均通过率', value: avgRate, icon: 'CircleCheck', color: 'var(--color-warning)', suffix: '%', decimals: 1 }
  ]
})

const moduleStats = computed(() => {
  const map: Record<string, number> = {}
  allCases.value.forEach((c) => {
    map[c.module] = (map[c.module] || 0) + 1
  })
  return Object.entries(map)
    .map(([module, value]) => ({ module, value }))
    .sort((a, b) => b.value - a.value)
})

const priorityStats = computed(() =>
  CASE_PRIORITY.map((p) => ({
    name: p.label,
    value: allCases.value.filter((c) => c.priority === p.value).length,
    color: p.color
  })).filter((d) => d.value > 0)
)

const moduleBarOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条用例' },
  grid: { left: 4, right: 30, top: 12, bottom: 4, containLabel: true },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: {
    type: 'category',
    inverse: true,
    data: moduleStats.value.map((m) => m.module),
    axisLabel: { fontSize: 11 }
  },
  series: [
    {
      type: 'bar',
      barMaxWidth: 14,
      itemStyle: { color: 'var(--color-primary)', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: moduleStats.value.map((m) => m.value)
    }
  ]
}))

const priorityPieOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: priorityStats.value.map((p) => ({ name: p.name, value: p.value, itemStyle: { color: p.color } }))
    }
  ]
}))

async function loadAllCases(): Promise<void> {
  const res = await testApi.cases({ page: 1, pageSize: 500 })
  allCases.value = res.list
}

function reloadAll(): void {
  load()
  loadAllCases()
}

// ---------------- 详情 ----------------
const detailVisible = ref(false)
const current = ref<TestCase | null>(null)

function openDetail(row: unknown): void {
  current.value = row as TestCase
  detailVisible.value = true
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  module: '',
  title: '',
  precondition: '',
  steps: [{ step: '', expect: '' }] as TestCaseStep[],
  priority: 'P2',
  applicableTerminals: [] as string[],
  tags: [] as string[],
  autoTestable: false
})

const rules: FormRules = {
  module: [requiredSelect('所属模块')],
  priority: [requiredSelect('优先级')],
  title: [required('用例标题')],
  precondition: [required('前置条件')]
}

function addStep(): void {
  form.steps.push({ step: '', expect: '' })
}

function removeStep(index: number): void {
  form.steps.splice(index, 1)
}

function openDialog(row?: unknown): void {
  const c = row as TestCase | undefined
  Object.assign(form, {
    id: c?.id || '',
    module: c?.module || DEFECT_MODULE[0].value,
    title: c?.title || '',
    precondition: c?.precondition || '',
    steps: c?.steps?.length ? c.steps.map((s) => ({ ...s })) : [{ step: '', expect: '' }],
    priority: c?.priority || 'P2',
    applicableTerminals: c?.applicableTerminals ? [...c.applicableTerminals] : [],
    tags: c?.tags ? [...c.tags] : [],
    autoTestable: c?.autoTestable ?? false
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const steps = form.steps.filter((s) => s.step.trim() || s.expect.trim())
  if (!steps.length) {
    ElMessage.warning('请至少填写一个完整的操作步骤')
    return
  }
  submitting.value = true
  try {
    const payload = { ...form, steps }
    if (form.id) {
      await testApi.updateCase(form.id, payload)
      ElMessage.success('测试用例已更新')
    } else {
      await testApi.createCase(payload)
      ElMessage.success('测试用例已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const c = row as TestCase
  await ElMessageBox.confirm(`确认删除用例「${c.title}」？已引用该用例的历史执行记录将保留。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await testApi.removeCase(c.id)
  ElMessage.success('用例已删除')
  reloadAfterDelete()
  loadAllCases()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '用例编号' },
  { key: 'module', label: '模块' },
  { key: 'title', label: '用例标题' },
  { key: 'priority', label: '优先级' },
  { key: 'precondition', label: '前置条件' },
  { key: 'steps', label: '步骤数', formatter: (row: TestCase) => row.steps.length },
  {
    key: 'applicableTerminals',
    label: '适用终端',
    formatter: (row: TestCase) => row.applicableTerminals.map(terminalLabel).join('/')
  },
  { key: 'tags', label: '标签', formatter: (row: TestCase) => row.tags.join('/') },
  { key: 'autoTestable', label: '可自动化', formatter: (row: TestCase) => (row.autoTestable ? '是' : '否') },
  { key: 'executionCount', label: '执行次数' },
  { key: 'passRate', label: '通过率(%)' },
  { key: 'lastUpdatedBy', label: '最后更新人' },
  { key: 'lastUpdatedAt', label: '最后更新时间' }
]

onMounted(loadAllCases)
</script>

<style scoped lang="scss">
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.steps-editor {
  width: 100%;

  &__row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  &__index {
    width: 20px;
    flex-shrink: 0;
    text-align: center;
    font-size: 12px;
    color: var(--text-secondary);
  }
}
.case-detail {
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
    margin-bottom: 16px;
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
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
</style>
