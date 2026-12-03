<template>
  <div class="page-container">
    <AppPageHeader title="远程配置" subtitle="维护设备配置模板，并对批量设备下发参数配置">
      <template #actions>
        <el-button @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-tabs v-model="activeTab" class="config-tabs">
      <el-tab-pane label="配置模板" name="template">
        <el-row :gutter="16">
          <el-col v-for="tpl in templates" :key="tpl.id" :xs="24" :md="12" :lg="8">
            <div class="app-card tpl-card">
              <div class="app-card__header">
                <span class="title">{{ tpl.name }}</span>
                <el-tag size="small" type="info" effect="plain">{{ tpl.version }}</el-tag>
              </div>
              <div class="tpl-meta">
                <AppStatusTag dict="product_line" :value="tpl.productLineCode" />
                <span class="text-secondary">共 {{ tpl.params.length }} 个参数</span>
              </div>
              <el-table :data="tpl.params" size="small" :border="false" max-height="220">
                <el-table-column prop="label" label="参数" min-width="110" />
                <el-table-column prop="value" label="默认值" min-width="90">
                  <template #default="{ row }">
                    <span class="tnum">{{ row.value === '' ? '-' : row.value }}</span>
                  </template>
                </el-table-column>
                <el-table-column prop="required" label="必填" width="70" align="center">
                  <template #default="{ row }">
                    <el-tag size="small" :type="row.required ? 'danger' : 'info'" effect="plain">
                      {{ row.required ? '是' : '否' }}
                    </el-tag>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-col>
        </el-row>
        <div v-if="!templates.length" class="app-card"><AppEmpty description="暂无配置模板" /></div>
      </el-tab-pane>

      <el-tab-pane label="下发任务" name="task">
        <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="关键词">
            <el-input v-model="searchForm.keyword" placeholder="任务名称 / 模板名称" clearable style="width: 220px" @keyup.enter="handleSearch" />
          </el-form-item>
          <el-form-item label="任务状态">
            <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 220px">
              <el-option
                v-for="s in TASK_STATUS"
                :key="s.value"
                :label="s.label"
                :value="s.value"
              />
            </el-select>
          </el-form-item>
        </AppSearchBar>

        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <el-button type="primary" v-permission="'device:config:create'" @click="openTaskDialog">
              <el-icon><Plus /></el-icon>
              新建下发任务
            </el-button>
          </template>

          <el-table-column prop="id" label="任务编号" width="130" />
          <el-table-column prop="name" label="任务名称" min-width="200" show-overflow-tooltip />
          <el-table-column prop="templateName" label="配置模板" min-width="170" show-overflow-tooltip />
          <el-table-column prop="deviceTotal" label="目标设备" width="100" align="right">
            <template #default="{ row }"><span class="tnum">{{ row.deviceTotal }}</span></template>
          </el-table-column>
          <el-table-column label="执行结果" min-width="220">
            <template #default="{ row }">
              <div class="progress-cell">
                <el-progress
                  :percentage="taskProgress(row)"
                  :stroke-width="6"
                  :show-text="false"
                  :color="row.failCount > 0 ? 'var(--color-warning)' : 'var(--color-success)'"
                />
                <span class="tnum text-secondary">
                  成功 {{ row.successCount }} / 失败 {{ row.failCount }} / 待下发 {{ row.pendingCount }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="120">
            <template #default="{ row }">
              <el-tag size="small" :type="TASK_TAG[row.status] || 'info'">{{ TASK_LABEL[row.status] || row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="createdBy" label="创建人" width="110" />
          <el-table-column prop="createdAt" label="创建时间" width="170" sortable="custom" />
          <el-table-column prop="finishedAt" label="完成时间" width="170">
            <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
          </el-table-column>
        </AppTable>
      </el-tab-pane>
    </el-tabs>

    <AppDialog v-model="taskDialogVisible" title="新建配置下发任务" :confirm-loading="submitting" width="720px" @confirm="submitTask">
      <el-form ref="taskFormRef" :model="taskForm" :rules="taskRules" label-width="110px">
        <el-form-item label="任务名称" prop="name">
          <el-input v-model="taskForm.name" placeholder="如：华东区网关上报间隔调整" />
        </el-form-item>
        <el-form-item label="配置模板" prop="templateId">
          <el-select v-model="taskForm.templateId" placeholder="请选择配置模板" style="width: 100%" @change="onTemplateChange">
            <el-option v-for="t in templates" :key="t.id" :label="`${t.name}（${t.version}）`" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标产品线">
          <el-select v-model="taskForm.productLineCode" placeholder="全部产品线" clearable style="width: 100%" @change="reloadDeviceOptions">
            <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标设备" prop="deviceIds">
          <el-select
            v-model="taskForm.deviceIds"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            placeholder="按 SN / 名称搜索并选择设备"
            style="width: 100%"
            :loading="deviceLoading"
          >
            <el-option
              v-for="d in deviceOptions"
              :key="d.id"
              :label="`${d.sn} · ${d.name}`"
              :value="d.id"
              :disabled="d.status === 'DISABLED'"
            />
          </el-select>
          <div class="form-tip text-secondary">
            已选 {{ taskForm.deviceIds.length }} 台，仅「已停用」设备不可下发；下发将进入待执行队列。
          </div>
        </el-form-item>
        <el-form-item v-if="selectedTemplate" label="参数预览">
          <div class="param-preview">
            <el-tag v-for="p in selectedTemplate.params" :key="p.key" size="small" effect="plain" class="param-tag">
              {{ p.label }} = {{ p.value === '' ? '未设置' : p.value }}
            </el-tag>
          </div>
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { configApi, deviceApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { PRODUCT_LINES } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { ConfigTask, ConfigTemplate, Device } from '@/types/models'

defineOptions({ name: 'DeviceConfig' })

const activeTab = ref('template')

const TASK_STATUS = [
  { value: 'PENDING', label: '待下发' },
  { value: 'RUNNING', label: '下发中' },
  { value: 'SUCCESS', label: '全部成功' },
  { value: 'PARTIAL_FAILED', label: '部分失败' },
  { value: 'FAILED', label: '全部失败' }
]
const TASK_LABEL: Record<string, string> = Object.fromEntries(TASK_STATUS.map((s) => [s.value, s.label]))
const TASK_TAG: Record<string, 'info' | 'primary' | 'success' | 'warning' | 'danger'> = {
  PENDING: 'info',
  RUNNING: 'primary',
  SUCCESS: 'success',
  PARTIAL_FAILED: 'warning',
  FAILED: 'danger'
}

const searchForm = reactive({ keyword: '', status: [] as string[] })

const {
  loading,
  list,
  total,
  query,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange
} = useTable<ConfigTask>({
  fetcher: (params) => configApi.tasks(params),
  initialQuery: { keyword: '', status: [] },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

const templates = ref<ConfigTemplate[]>([])
const deviceOptions = ref<Device[]>([])
const deviceLoading = ref(false)

const selectedTemplate = computed(() => templates.value.find((t) => t.id === taskForm.templateId))

function taskProgress(row: unknown): number {
  const r = row as ConfigTask
  if (!r.deviceTotal) return 0
  return Math.round(((r.successCount + r.failCount) / r.deviceTotal) * 100)
}

function handleSearch(): void {
  Object.assign(query, { keyword: searchForm.keyword, status: searchForm.status, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', status: [] })
  reset()
}

async function loadTemplates(): Promise<void> {
  templates.value = await configApi.templates()
}

async function reloadDeviceOptions(): Promise<void> {
  deviceLoading.value = true
  try {
    const res = await deviceApi.page({
      page: 1,
      pageSize: 500,
      productLineCode: taskForm.productLineCode ? [taskForm.productLineCode] : undefined
    })
    deviceOptions.value = res.list
  } finally {
    deviceLoading.value = false
  }
}

// ---------------- 新建任务 ----------------
const taskDialogVisible = ref(false)
const submitting = ref(false)
const taskFormRef = ref<FormInstance>()

const taskForm = reactive({
  name: '',
  templateId: '',
  productLineCode: '',
  deviceIds: [] as string[]
})

const taskRules: FormRules = {
  name: [required('任务名称')],
  templateId: [requiredSelect('配置模板')],
  deviceIds: [
    {
      validator: (_rule, _value, callback) => {
        if (!taskForm.deviceIds.length) callback(new Error('请至少选择一台目标设备'))
        else callback()
      },
      trigger: 'change'
    }
  ]
}

function openTaskDialog(): void {
  Object.assign(taskForm, { name: '', templateId: '', productLineCode: '', deviceIds: [] })
  taskDialogVisible.value = true
  reloadDeviceOptions()
}

function onTemplateChange(id: string): void {
  const tpl = templates.value.find((t) => t.id === id)
  if (tpl && !taskForm.name) {
    taskForm.name = `${tpl.name} 批量下发`
  }
}

async function submitTask(): Promise<void> {
  const valid = await taskFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await configApi.createTask({ ...taskForm })
    ElMessage.success(`已创建下发任务，共 ${taskForm.deviceIds.length} 台设备进入待执行队列`)
    taskDialogVisible.value = false
    activeTab.value = 'task'
    reset()
  } finally {
    submitting.value = false
  }
}

async function loadAll(): Promise<void> {
  await loadTemplates()
  reset()
}

onMounted(loadTemplates)
</script>

<style scoped lang="scss">
.config-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 16px;
  }
}
.tpl-card {
  margin-bottom: 16px;
  height: calc(100% - 16px);
}
.tpl-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 12px;
}
.progress-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.form-tip {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
}
.param-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.param-tag {
  margin: 0;
}
</style>
