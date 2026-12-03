<template>
  <div class="page-container">
    <AppPageHeader title="终端机型库" subtitle="维护用于兼容性验证的终端机型及其系统、分辨率与市场占有率">
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'terminal:model:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增机型
        </el-button>
      </template>
    </AppPageHeader>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input v-model="searchForm.keyword" placeholder="品牌 / 机型 / 系统版本" clearable style="width: 240px" @keyup.enter="handleSearch" />
      </el-form-item>
      <el-form-item label="终端类型">
        <el-select v-model="searchForm.terminalTypeCode" multiple collapse-tags placeholder="全部类型" clearable style="width: 200px">
          <el-option v-for="t in terminalTypes" :key="t.code" :label="t.name" :value="t.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="系统平台">
        <el-select v-model="searchForm.platform" multiple collapse-tags placeholder="全部平台" clearable style="width: 200px">
          <el-option v-for="p in OS_PLATFORM" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="品牌">
        <el-select v-model="searchForm.brand" multiple collapse-tags placeholder="全部品牌" clearable filterable style="width: 200px">
          <el-option v-for="b in brands" :key="b" :label="b" :value="b" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 160px">
          <el-option label="启用" value="ACTIVE" />
          <el-option label="停用" value="DISABLED" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <AppTable
      :data="list"
      :loading="loading"
      :total="total"
      :page="state.page"
      :page-size="state.pageSize"
      :default-sort="{ prop: 'marketShare', order: 'descending' }"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 款机型</span>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '终端机型库')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="brand" label="品牌" width="120" fixed="left" />
      <el-table-column prop="model" label="机型名称" min-width="200" show-overflow-tooltip />
      <el-table-column prop="terminalTypeCode" label="终端类型" width="120">
        <template #default="{ row }">
          <el-tag size="small" effect="plain">{{ typeLabel(row.terminalTypeCode) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="platform" label="系统平台" width="130">
        <template #default="{ row }"><AppStatusTag dict="os_platform" :value="row.platform" /></template>
      </el-table-column>
      <el-table-column prop="osVersion" label="系统版本" width="160" />
      <el-table-column prop="resolution" label="分辨率" width="130" />
      <el-table-column prop="cpuArch" label="CPU 架构" width="120" />
      <el-table-column prop="ram" label="内存" width="100" />
      <el-table-column prop="marketShare" label="市场占有率" width="140" sortable="custom">
        <template #default="{ row }">
          <div class="share-cell">
            <el-progress :percentage="Math.min(100, (row.marketShare / 10) * 100)" :stroke-width="6" :show-text="false" />
            <span class="tnum">{{ row.marketShare }}%</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="isMainTest" label="主测机型" width="110" align="center">
        <template #default="{ row }">
          <el-tag size="small" :type="row.isMainTest ? 'danger' : 'info'" effect="light">
            {{ row.isMainTest ? '主测' : '常规' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'info'">
            {{ row.status === 'ACTIVE' ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
          <el-button link type="primary" size="small" @click="toggleMainTest(row)">
            {{ row.isMainTest ? '取消主测' : '设为主测' }}
          </el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </AppTable>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑终端机型' : '新增终端机型'"
      :confirm-loading="submitting"
      width="660px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="终端类型" prop="terminalTypeCode">
              <el-select v-model="form.terminalTypeCode" placeholder="请选择终端类型" style="width: 100%">
                <el-option v-for="t in terminalTypes" :key="t.code" :label="t.name" :value="t.code" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="品牌" prop="brand">
              <el-input v-model="form.brand" placeholder="如：华为 / Apple" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="机型名称" prop="model">
              <el-input v-model="form.model" placeholder="如：HUAWEI Mate 60 Pro" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="系统平台" prop="platform">
              <el-select v-model="form.platform" placeholder="请选择系统平台" style="width: 100%">
                <el-option v-for="p in OS_PLATFORM" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="系统版本" prop="osVersion">
              <el-select v-model="form.osVersion" placeholder="请选择系统版本" filterable style="width: 100%">
                <el-option
                  v-for="o in osOptions"
                  :key="o.version"
                  :label="o.version"
                  :value="o.version"
                  :disabled="form.platform ? o.platform !== form.platform : false"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="分辨率" prop="resolution">
              <el-input v-model="form.resolution" placeholder="如：2700x1220" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="CPU 架构" prop="cpuArch">
              <el-select v-model="form.cpuArch" placeholder="请选择架构" style="width: 100%">
                <el-option v-for="a in CPU_ARCH" :key="a.value" :label="a.label" :value="a.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="内存" prop="ram">
              <el-input v-model="form.ram" placeholder="如：12GB" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="市场占有率" prop="marketShare">
              <el-input-number v-model="form.marketShare" :min="0" :max="100" :step="0.1" :precision="1" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="主测机型">
              <el-switch v-model="form.isMainTest" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="120" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { terminalApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { OS_PLATFORM, CPU_ARCH } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { OsVersion, TerminalModel, TerminalType } from '@/types/models'

defineOptions({ name: 'TerminalModel' })

const terminalTypes = ref<TerminalType[]>([])
const brands = ref<string[]>([])
const osOptions = ref<OsVersion[]>([])

// 从路由 query 带入的初始终端类型筛选
const initialType = (() => {
  const v = new URLSearchParams(window.location.hash.split('?')[1] || '').get('terminalTypeCode')
  return v ? [v] : []
})()

const searchForm = reactive({
  keyword: '',
  terminalTypeCode: initialType,
  platform: [] as string[],
  brand: [] as string[],
  status: [] as string[]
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
} = useTable<TerminalModel>({
  fetcher: (params) => terminalApi.models(params),
  initialQuery: { keyword: '', terminalTypeCode: initialType, platform: [], brand: [], status: [] },
  defaultSort: { field: 'marketShare', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function typeLabel(code: string): string {
  return terminalTypes.value.find((t) => t.code === code)?.name || code
}

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', terminalTypeCode: [], platform: [], brand: [], status: [] })
  reset()
}

async function loadOptions(): Promise<void> {
  const [types, brandList, osRes] = await Promise.all([
    terminalApi.types(),
    terminalApi.brands(),
    terminalApi.osVersions({ page: 1, pageSize: 200 })
  ])
  terminalTypes.value = types
  brands.value = brandList
  osOptions.value = osRes.list
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  terminalTypeCode: '',
  brand: '',
  model: '',
  platform: 'ANDROID',
  osVersion: '',
  resolution: '',
  cpuArch: 'ARM64',
  ram: '',
  marketShare: 1,
  isMainTest: false,
  remark: ''
})

const rules: FormRules = {
  terminalTypeCode: [requiredSelect('终端类型')],
  brand: [required('品牌')],
  model: [required('机型名称')],
  platform: [requiredSelect('系统平台')],
  osVersion: [requiredSelect('系统版本')],
  resolution: [required('分辨率')],
  cpuArch: [requiredSelect('CPU 架构')],
  ram: [required('内存')]
}

function openDialog(row?: unknown): void {
  const m = row as TerminalModel | undefined
  Object.assign(form, {
    id: m?.id || '',
    terminalTypeCode: m?.terminalTypeCode || terminalTypes.value[0]?.code || '',
    brand: m?.brand || '',
    model: m?.model || '',
    platform: m?.platform || 'ANDROID',
    osVersion: m?.osVersion || '',
    resolution: m?.resolution || '',
    cpuArch: m?.cpuArch || 'ARM64',
    ram: m?.ram || '',
    marketShare: m?.marketShare ?? 1,
    isMainTest: m?.isMainTest ?? false,
    remark: m?.remark || ''
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    if (form.id) {
      await terminalApi.updateModel(form.id, { ...form })
      ElMessage.success('机型信息已更新')
    } else {
      await terminalApi.createModel({ ...form })
      ElMessage.success('机型已新增')
    }
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

async function toggleMainTest(row: unknown): Promise<void> {
  const m = row as TerminalModel
  await terminalApi.updateModel(m.id, { isMainTest: !m.isMainTest })
  ElMessage.success(m.isMainTest ? '已取消主测标记' : '已设为主测机型')
  load()
}

async function remove(row: unknown): Promise<void> {
  const m = row as TerminalModel
  await ElMessageBox.confirm(`确认删除机型「${m.brand} ${m.model}」？删除后相关兼容性记录将不再关联该机型。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await terminalApi.removeModel(m.id)
  ElMessage.success('机型已删除')
  reloadAfterDelete()
}

const EXPORT_COLUMNS = [
  { key: 'brand', label: '品牌' },
  { key: 'model', label: '机型' },
  { key: 'terminalTypeCode', label: '终端类型' },
  { key: 'platform', label: '系统平台' },
  { key: 'osVersion', label: '系统版本' },
  { key: 'resolution', label: '分辨率' },
  { key: 'cpuArch', label: 'CPU架构' },
  { key: 'ram', label: '内存' },
  { key: 'marketShare', label: '市场占有率(%)' },
  { key: 'isMainTest', label: '是否主测', formatter: (row: TerminalModel) => (row.isMainTest ? '是' : '否') },
  { key: 'status', label: '状态' }
]

onMounted(loadOptions)
</script>

<style scoped lang="scss">
.share-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  :deep(.el-progress) {
    width: 80px;
  }
}
</style>
