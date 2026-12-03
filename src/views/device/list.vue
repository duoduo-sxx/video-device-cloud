<template>
  <div class="page-container">
    <AppPageHeader title="设备台账" subtitle="管理全部已接入的智能硬件设备，支持按产品线、状态、客户等维度筛选">
      <template #actions>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button :disabled="!selection.length" @click="batchRemove">
          <el-icon><Delete /></el-icon>
          批量删除
        </el-button>
        <el-button type="primary" v-permission="'device:list:create'" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新增设备
        </el-button>
      </template>
    </AppPageHeader>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input v-model="searchForm.keyword" placeholder="SN / 设备名称 / 型号 / 客户" clearable style="width: 240px" @keyup.enter="handleSearch" />
      </el-form-item>
      <el-form-item label="设备状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 200px">
          <el-option v-for="d in DEVICE_STATUS" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 180px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="searchForm.model" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 200px">
          <el-option v-for="m in modelOptions" :key="m.model" :label="`${m.model}（${m.count}）`" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="固件版本">
        <el-select v-model="searchForm.firmwareVersion" multiple collapse-tags placeholder="全部版本" clearable style="width: 180px">
          <el-option v-for="v in firmwareVersionOptions" :key="v" :label="v" :value="v" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属客户">
        <el-select v-model="searchForm.customerId" multiple collapse-tags placeholder="全部客户" clearable filterable style="width: 220px">
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.label" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="接入方式">
        <el-select v-model="searchForm.connectType" multiple collapse-tags placeholder="全部" clearable style="width: 180px">
          <el-option v-for="c in CONNECT_TYPE" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属区域">
        <el-select v-model="searchForm.region" multiple collapse-tags placeholder="全部区域" clearable style="width: 180px">
          <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
        </el-select>
      </el-form-item>
      <el-form-item label="激活时间">
        <el-date-picker
          v-model="searchForm.activatedRange"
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
      :page="queryState.page"
      :page-size="queryState.pageSize"
      :default-sort="{ prop: 'updatedAt', order: 'descending' }"
      show-selection
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @selection-change="handleSelectionChange"
      @sort-change="handleSortChange"
    >
      <template #toolbar>
        <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 台设备</span>
        <el-tag v-if="selection.length" size="small" type="primary">已选 {{ selection.length }} 项</el-tag>
      </template>
      <template #toolbar-right>
        <el-button @click="exportData(EXPORT_COLUMNS, '设备台账')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>

      <el-table-column prop="sn" label="设备 SN" width="170" fixed="left">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="goDetail(row.id)">{{ row.sn }}</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="name" label="设备名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="model" label="型号" width="130" show-overflow-tooltip />
      <el-table-column prop="productLineCode" label="产品线" width="120">
        <template #default="{ row }">
          <AppStatusTag dict="product_line" :value="row.productLineCode" />
        </template>
      </el-table-column>
      <el-table-column prop="firmwareVersion" label="固件版本" width="120" sortable="custom" />
      <el-table-column prop="status" label="状态" width="110" sortable="custom">
        <template #default="{ row }">
          <AppStatusTag dict="device_status" :value="row.status" dot />
        </template>
      </el-table-column>
      <el-table-column prop="connectType" label="接入方式" width="110">
        <template #default="{ row }">
          <AppStatusTag dict="connect_type" :value="row.connectType" />
        </template>
      </el-table-column>
      <el-table-column prop="customerName" label="所属客户" min-width="200" show-overflow-tooltip />
      <el-table-column prop="region" label="区域" width="100" />
      <el-table-column prop="signalStrength" label="信号/电量" width="140">
        <template #default="{ row }">
          <span class="metric">
            <span class="tnum">{{ signalText(row.signalStrength) }}</span>
            <span class="divider">|</span>
            <span class="tnum" :style="{ color: batteryColor(row.battery) }">{{ row.battery === null ? '-' : `${row.battery}%` }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="lastHeartbeat" label="最后心跳" width="160" sortable="custom">
        <template #default="{ row }">
          <span :title="row.lastHeartbeat">{{ fromNow(row.lastHeartbeat) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="updatedAt" label="更新时间" width="160" sortable="custom" />

      <el-table-column label="操作" width="190" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="goDetail(row.id)">详情</el-button>
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-dropdown trigger="click" @command="(cmd: string) => handleCommand(cmd, row)">
            <el-button link type="primary" size="small">
              更多<el-icon><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="reboot">重启设备</el-dropdown-item>
                <el-dropdown-item command="sync">同步配置</el-dropdown-item>
                <el-dropdown-item command="fetchLog">拉取日志</el-dropdown-item>
                <el-dropdown-item command="remove" divided>删除设备</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </el-table-column>
    </AppTable>

    <AppDialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑设备' : '新增设备'"
      :confirm-loading="submitting"
      width="680px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="设备 SN" prop="sn">
              <el-input v-model="form.sn" placeholder="如 XY-GW-20260213-0001" :disabled="isEdit" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入设备名称" />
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
            <el-form-item label="设备型号" prop="model">
              <el-select v-model="form.model" placeholder="请选择型号" filterable style="width: 100%">
                <el-option v-for="m in modelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="硬件版本" prop="hardwareVersion">
              <el-input v-model="form.hardwareVersion" placeholder="如 V2.1" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="固件版本" prop="firmwareVersion">
              <el-select
                v-model="form.firmwareVersion"
                placeholder="请选择固件版本"
                filterable
                style="width: 100%"
                @focus="loadFirmwareVersions(form.model)"
              >
                <el-option v-for="v in firmwareVersionOptions" :key="v" :label="v" :value="v" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属客户" prop="customerId">
              <el-select v-model="form.customerId" placeholder="请选择客户" filterable style="width: 100%">
                <el-option v-for="c in customerOptions" :key="c.id" :label="c.label" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备分组">
              <el-select v-model="form.groupId" placeholder="未分组" clearable style="width: 100%">
                <el-option v-for="g in groupOptions" :key="g.id" :label="g.name" :value="g.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="接入方式" prop="connectType">
              <el-select v-model="form.connectType" placeholder="请选择接入方式" style="width: 100%">
                <el-option v-for="c in CONNECT_TYPE" :key="c.value" :label="c.label" :value="c.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="200" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { deviceApi, deviceGroupApi, customerApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { useAppStore } from '@/stores/modules/app'
import { DEVICE_STATUS, CONNECT_TYPE, PRODUCT_LINES } from '@/types/enums'
import { formatDateTime, fromNow } from '@/utils/date'
import { batteryColor, signalText } from '@/utils/format'
import { required, requiredSelect, snRule } from '@/utils/validate'
import type { Device } from '@/types/models'

defineOptions({ name: 'DeviceList' })

const router = useRouter()
const appStore = useAppStore()

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  productLineCode: [] as string[],
  model: [] as string[],
  firmwareVersion: [] as string[],
  customerId: [] as string[],
  connectType: [] as string[],
  region: [] as string[],
  activatedRange: undefined as string[] | undefined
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
} = useTable<Device>({
  fetcher: (params) => deviceApi.page(params),
  initialQuery: {
    keyword: '',
    status: [],
    productLineCode: appStore.productLineCode ? [appStore.productLineCode] : [],
    model: [],
    firmwareVersion: [],
    customerId: [],
    connectType: [],
    region: []
  },
  defaultSort: { field: 'updatedAt', order: 'desc' }
})

/** 表单绑定的强类型查询对象 */
const queryState = query as unknown as { page: number; pageSize: number }

const modelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])
const customerOptions = ref<{ id: string; label: string }[]>([])
const regionOptions = ref<string[]>([])
const firmwareVersionOptions = ref<string[]>([])
const groupOptions = ref<{ id: string; name: string }[]>([])

async function loadOptions(): Promise<void> {
  const [models, customers, regions, groups] = await Promise.all([
    deviceApi.models(),
    customerApi.options(),
    deviceApi.regionStats(),
    deviceGroupApi.list()
  ])
  modelOptions.value = models
  customerOptions.value = customers
  regionOptions.value = regions.map((r) => r.region)
  groupOptions.value = groups
}

async function loadFirmwareVersions(model?: string): Promise<void> {
  firmwareVersionOptions.value = await deviceApi.firmwareVersions(model)
}

// ---------------- 查询 ----------------
function handleSearch(): void {
  Object.assign(query, searchForm, { page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, {
    keyword: '',
    status: [],
    productLineCode: [],
    model: [],
    firmwareVersion: [],
    customerId: [],
    connectType: [],
    region: [],
    activatedRange: undefined
  })
  reset()
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const editingId = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  sn: '',
  name: '',
  productLineCode: '',
  model: '',
  hardwareVersion: '',
  firmwareVersion: '',
  customerId: '',
  groupId: '' as string | undefined,
  connectType: 'WIFI',
  remark: ''
})

const rules: FormRules = {
  sn: [required('设备 SN'), snRule],
  name: [required('设备名称')],
  productLineCode: [requiredSelect('产品线')],
  model: [requiredSelect('设备型号')],
  firmwareVersion: [requiredSelect('固件版本')],
  customerId: [requiredSelect('所属客户')],
  connectType: [requiredSelect('接入方式')]
}

function resetForm(): void {
  Object.assign(form, {
    sn: '',
    name: '',
    productLineCode: PRODUCT_LINES[0]?.value || '',
    model: '',
    hardwareVersion: 'V1.0',
    firmwareVersion: '',
    customerId: '',
    groupId: undefined,
    connectType: 'WIFI',
    remark: ''
  })
  formRef.value?.clearValidate()
}

function openCreate(): void {
  isEdit.value = false
  editingId.value = ''
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: unknown): void {
  const d = row as Device
  isEdit.value = true
  editingId.value = d.id
  Object.assign(form, {
    sn: d.sn,
    name: d.name,
    productLineCode: d.productLineCode,
    model: d.model,
    hardwareVersion: d.hardwareVersion,
    firmwareVersion: d.firmwareVersion,
    customerId: d.customerId,
    groupId: d.groupId || undefined,
    connectType: d.connectType,
    remark: d.remark
  })
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    if (isEdit.value) {
      await deviceApi.update(editingId.value, { ...form })
      ElMessage.success('设备信息已更新')
    } else {
      await deviceApi.create({ ...form })
      ElMessage.success('设备创建成功，等待激活上线')
    }
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

// ---------------- 行操作 ----------------
function goDetail(id: string): void {
  router.push(`/device/detail/${id}`)
}

async function handleCommand(command: string, row: unknown): Promise<void> {
  const d = row as Device
  if (command === 'remove') {
    await ElMessageBox.confirm(`确认删除设备「${d.name}（${d.sn}）」？删除后不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      confirmButtonClass: 'el-button--danger'
    })
    await deviceApi.remove(d.id)
    ElMessage.success('设备已删除')
    reloadAfterDelete()
    return
  }
  const actionMap: Record<string, string> = { reboot: '重启', sync: '同步配置', fetchLog: '拉取日志' }
  await ElMessageBox.confirm(`确认对设备「${d.name}」执行${actionMap[command]}操作？`, '操作确认', { type: 'info' })
  const res = await deviceApi.action(d.id, command.toUpperCase())
  ElMessage.success(res.message || `已下发${actionMap[command]}指令`)
}

async function batchRemove(): Promise<void> {
  const ids = selection.value.map((d) => d.id)
  await ElMessageBox.confirm(`确认删除选中的 ${ids.length} 台设备？删除后不可恢复。`, '批量删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await deviceApi.batchRemove(ids)
  ElMessage.success(`已删除 ${ids.length} 台设备`)
  reloadAfterDelete()
}

const EXPORT_COLUMNS = [
  { key: 'sn', label: '设备SN' },
  { key: 'name', label: '设备名称' },
  { key: 'model', label: '型号' },
  { key: 'productLineCode', label: '产品线' },
  { key: 'firmwareVersion', label: '固件版本' },
  { key: 'status', label: '状态' },
  { key: 'connectType', label: '接入方式' },
  { key: 'customerName', label: '所属客户' },
  { key: 'region', label: '区域' },
  { key: 'ip', label: 'IP 地址' },
  { key: 'mac', label: 'MAC 地址' },
  { key: 'lastHeartbeat', label: '最后心跳', formatter: (row: Device) => formatDateTime(row.lastHeartbeat) },
  { key: 'activatedAt', label: '激活时间', formatter: (row: Device) => formatDateTime(row.activatedAt) }
]

onMounted(async () => {
  await Promise.all([loadOptions(), loadFirmwareVersions()])
})
</script>

<style scoped lang="scss">
.metric {
  font-size: 13px;
  color: var(--text-regular);
  .divider {
    margin: 0 6px;
    color: var(--border-color);
  }
}
</style>
