<template>
  <div class="page-container">
    <AppPageHeader title="固件版本库" subtitle="维护各产品线设备固件版本，管理发布状态与升级成功率">
      <template #actions>
        <el-button :disabled="selection.length !== 2" @click="goCompare">
          <el-icon><Switch /></el-icon>
          版本对比
        </el-button>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'firmware:version:create'" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新增固件版本
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6" :lg="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" suffix="个" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input v-model="searchForm.keyword" placeholder="型号 / 版本号 / 发布人" clearable style="width: 220px" @keyup.enter="handleSearch" />
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 190px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="searchForm.model" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 200px">
          <el-option v-for="m in modelOptions" :key="m.model" :label="m.model" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="固件类型">
        <el-select v-model="searchForm.type" multiple collapse-tags placeholder="全部类型" clearable style="width: 180px">
          <el-option v-for="t in FIRMWARE_TYPE" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="发布状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 180px">
          <el-option v-for="s in FIRMWARE_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="发布时间">
        <el-date-picker
          v-model="searchForm.releasedRange"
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
      :default-sort="{ prop: 'releasedAt', order: 'descending' }"
      show-selection
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个固件版本</span>
        <el-tag v-if="selection.length" size="small" type="primary">已选 {{ selection.length }} 项</el-tag>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '固件版本库')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="version" label="版本号" width="130" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row.id)">{{ row.version }}</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="model" label="设备型号" width="140" />
      <el-table-column prop="productLineCode" label="产品线" width="120">
        <template #default="{ row }"><AppStatusTag dict="product_line" :value="row.productLineCode" /></template>
      </el-table-column>
      <el-table-column prop="type" label="固件类型" width="120">
        <template #default="{ row }"><AppStatusTag dict="firmware_type" :value="row.type" /></template>
      </el-table-column>
      <el-table-column prop="status" label="发布状态" width="120">
        <template #default="{ row }"><AppStatusTag dict="firmware_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="fileSize" label="文件大小" width="110" align="right">
        <template #default="{ row }"><span class="tnum">{{ formatFileSize(row.fileSize) }}</span></template>
      </el-table-column>
      <el-table-column label="升级门槛" min-width="190">
        <template #default="{ row }">
          <span class="text-secondary">硬件 ≥ {{ row.minHardwareVersion }}；固件 ≥ {{ row.minFirmwareVersion }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="deviceCount" label="在线设备" width="110" align="right" sortable="custom">
        <template #default="{ row }"><span class="tnum">{{ row.deviceCount }}</span></template>
      </el-table-column>
      <el-table-column prop="upgradeSuccessRate" label="升级成功率" width="140" sortable="custom">
        <template #default="{ row }">
          <span class="tnum" :style="{ color: rateColor(row.upgradeSuccessRate) }">{{ formatPercent(row.upgradeSuccessRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="downloadCount" label="下载量" width="110" align="right" sortable="custom">
        <template #default="{ row }"><span class="tnum">{{ formatNumber(row.downloadCount) }}</span></template>
      </el-table-column>
      <el-table-column prop="releasedBy" label="发布人" width="110" />
      <el-table-column prop="releasedAt" label="发布时间" width="170" sortable="custom" />

      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row.id)">详情</el-button>
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-dropdown trigger="click" @command="(cmd: string) => handleCommand(cmd, row)">
            <el-button link type="primary" size="small">更多<el-icon><ArrowDown /></el-icon></el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="ota" :disabled="row.status === 'DRAFT'">创建 OTA 任务</el-dropdown-item>
                <el-dropdown-item command="graying" v-if="row.status === 'PUBLISHED'">转灰度发布</el-dropdown-item>
                <el-dropdown-item command="publish" v-if="row.status === 'DRAFT'">正式发布</el-dropdown-item>
                <el-dropdown-item command="offline" v-if="row.status !== 'OFFLINE'" divided>下架版本</el-dropdown-item>
                <el-dropdown-item command="remove">删除版本</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </el-table-column>
    </AppTable>

    <AppDialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑固件版本' : '新增固件版本'"
      :confirm-loading="submitting"
      width="720px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="产品线" prop="productLineCode">
              <el-select v-model="form.productLineCode" placeholder="请选择产品线" style="width: 100%">
                <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备型号" prop="model">
              <el-select v-model="form.model" placeholder="请选择型号" filterable style="width: 100%">
                <el-option v-for="m in modelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="版本号" prop="version">
              <el-input v-model="form.version" placeholder="如 v3.2.0" :disabled="isEdit" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="固件类型" prop="type">
              <el-select v-model="form.type" placeholder="请选择类型" style="width: 100%">
                <el-option v-for="t in FIRMWARE_TYPE" :key="t.value" :label="t.label" :value="t.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="最低硬件版本" prop="minHardwareVersion">
              <el-input v-model="form.minHardwareVersion" placeholder="如 V1.0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="最低固件版本" prop="minFirmwareVersion">
              <el-input v-model="form.minFirmwareVersion" placeholder="如 v2.0.0" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="更新说明" prop="releaseNotes">
              <el-input v-model="form.releaseNotes" type="textarea" :rows="3" maxlength="300" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="固件包">
              <AppUpload v-model="form.attachments" accept=".bin,.pkg,.zip" tip="支持 .bin / .pkg / .zip，单个文件不超过 20MB" />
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
import { firmwareApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { PRODUCT_LINES, FIRMWARE_TYPE, FIRMWARE_STATUS } from '@/types/enums'
import { formatDateTime } from '@/utils/date'
import { formatFileSize, formatNumber, formatPercent } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { Attachment, Firmware } from '@/types/models'

defineOptions({ name: 'FirmwareVersion' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  productLineCode: [] as string[],
  model: [] as string[],
  type: [] as string[],
  status: [] as string[],
  releasedRange: undefined as string[] | undefined
})

const {
  loading,
  list,
  total,
  query,
  selection,
  load,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange,
  handleSelectionChange,
  exportData,
  reloadAfterDelete
} = useTable<Firmware>({
  fetcher: (params) => firmwareApi.page(params),
  initialQuery: { keyword: '', productLineCode: [], model: [], type: [], status: [] },
  defaultSort: { field: 'releasedAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

const summary = ref<Record<string, unknown>>({})
const modelOptions = ref<{ model: string; productLineCode: string }[]>([])

const metrics = computed(() => [
  { label: '固件版本总数', value: Number(summary.value.total) || 0, icon: 'Files', color: 'var(--color-primary)' },
  { label: '已发布', value: Number(summary.value.published) || 0, icon: 'CircleCheck', color: 'var(--color-success)' },
  { label: '灰度中', value: Number(summary.value.graying) || 0, icon: 'Loading', color: 'var(--color-warning)' },
  { label: '草稿 / 已下架', value: (Number(summary.value.draft) || 0) + (Number(summary.value.offline) || 0), icon: 'FolderDelete', color: 'var(--color-info)' }
])

function rateColor(rate: number): string {
  if (rate >= 98) return 'var(--color-success)'
  if (rate >= 94) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', productLineCode: [], model: [], type: [], status: [], releasedRange: undefined })
  reset()
}

async function loadSummary(): Promise<void> {
  const [s, models] = await Promise.all([firmwareApi.summary(), firmwareApi.models()])
  summary.value = s
  modelOptions.value = models
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const editingId = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  productLineCode: '',
  model: '',
  version: '',
  type: 'RELEASE',
  minHardwareVersion: 'V1.0',
  minFirmwareVersion: 'v1.0.0',
  releaseNotes: '',
  attachments: [] as Attachment[]
})

const rules: FormRules = {
  productLineCode: [requiredSelect('产品线')],
  model: [requiredSelect('设备型号')],
  version: [required('版本号')],
  type: [requiredSelect('固件类型')],
  minHardwareVersion: [required('最低硬件版本')],
  minFirmwareVersion: [required('最低固件版本')],
  releaseNotes: [required('更新说明')]
}

function openCreate(): void {
  isEdit.value = false
  editingId.value = ''
  Object.assign(form, {
    productLineCode: PRODUCT_LINES[0]?.value || '',
    model: '',
    version: '',
    type: 'RELEASE',
    minHardwareVersion: 'V1.0',
    minFirmwareVersion: 'v1.0.0',
    releaseNotes: '',
    attachments: []
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

function openEdit(row: unknown): void {
  const f = row as Firmware
  isEdit.value = true
  editingId.value = f.id
  Object.assign(form, {
    productLineCode: f.productLineCode,
    model: f.model,
    version: f.version,
    type: f.type,
    minHardwareVersion: f.minHardwareVersion,
    minFirmwareVersion: f.minFirmwareVersion,
    releaseNotes: f.releaseNotes,
    attachments: []
  })
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const payload = {
      productLineCode: form.productLineCode,
      model: form.model,
      version: form.version,
      type: form.type,
      minHardwareVersion: form.minHardwareVersion,
      minFirmwareVersion: form.minFirmwareVersion,
      releaseNotes: form.releaseNotes,
      status: 'DRAFT'
    }
    if (isEdit.value) {
      await firmwareApi.update(editingId.value, payload)
      ElMessage.success('固件版本已更新')
    } else {
      await firmwareApi.create(payload)
      ElMessage.success('固件版本已创建为草稿，确认无误后可正式发布')
    }
    dialogVisible.value = false
    load()
    loadSummary()
  } finally {
    submitting.value = false
  }
}

// ---------------- 行操作 ----------------
function goDetail(id: string): void {
  router.push(`/firmware/version-detail/${id}`)
}

function goCompare(): void {
  const [left, right] = selection.value.map((f) => f.id)
  router.push({ path: '/firmware/compare', query: { left, right } })
}

async function handleCommand(command: string, row: unknown): Promise<void> {
  const f = row as Firmware
  if (command === 'ota') {
    router.push({ path: '/firmware/ota-create', query: { firmwareId: f.id } })
    return
  }
  if (command === 'remove') {
    await ElMessageBox.confirm(`确认删除固件版本 ${f.model} ${f.version}？该操作不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      confirmButtonClass: 'el-button--danger'
    })
    await firmwareApi.remove(f.id)
    ElMessage.success('固件版本已删除')
    reloadAfterDelete()
    loadSummary()
    return
  }
  const labelMap: Record<string, string> = { publish: '正式发布', graying: '转灰度发布', offline: '下架' }
  await ElMessageBox.confirm(`确认将 ${f.model} ${f.version} ${labelMap[command]}？`, '操作确认', { type: 'info' })
  const statusMap: Record<string, string> = { publish: 'PUBLISHED', graying: 'GRAYING', offline: 'OFFLINE' }
  await firmwareApi.update(f.id, { status: statusMap[command] })
  ElMessage.success(`${labelMap[command]}成功`)
  load()
  loadSummary()
}

const EXPORT_COLUMNS = [
  { key: 'version', label: '版本号' },
  { key: 'model', label: '设备型号' },
  { key: 'productLineCode', label: '产品线' },
  { key: 'type', label: '固件类型' },
  { key: 'status', label: '发布状态' },
  { key: 'minHardwareVersion', label: '最低硬件版本' },
  { key: 'minFirmwareVersion', label: '最低固件版本' },
  { key: 'deviceCount', label: '在线设备数' },
  { key: 'upgradeSuccessRate', label: '升级成功率(%)' },
  { key: 'downloadCount', label: '下载量' },
  { key: 'releasedBy', label: '发布人' },
  { key: 'releasedAt', label: '发布时间', formatter: (row: Firmware) => formatDateTime(row.releasedAt) },
  { key: 'releaseNotes', label: '更新说明' }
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
</style>
