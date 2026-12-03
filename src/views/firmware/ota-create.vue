<template>
  <div class="page-container">
    <AppPageHeader title="创建 OTA 任务" subtitle="按向导四步完成固件批量升级任务的配置" show-back>
      <template #actions>
        <el-button @click="router.push('/firmware/ota')">返回列表</el-button>
      </template>
    </AppPageHeader>

    <div class="app-card">
      <el-steps :active="step" align-center finish-status="success" class="wizard-steps">
        <el-step title="选择固件" description="确定目标固件版本" />
        <el-step title="选择设备" description="确定升级范围" />
        <el-step title="升级策略" description="分批与容错配置" />
        <el-step title="确认提交" description="核对并创建任务" />
      </el-steps>
    </div>

    <!-- Step 1 -->
    <div v-show="step === 0" class="app-card">
      <div class="app-card__header"><span class="title">第一步：选择目标固件</span></div>
      <el-form label-width="110px" class="wizard-form">
        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="产品线" required>
              <el-select v-model="form.productLineCode" placeholder="请选择产品线" style="width: 100%" @change="onProductLineChange">
                <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="设备型号" required>
              <el-select v-model="form.model" placeholder="请选择设备型号" filterable style="width: 100%" @change="onModelChange">
                <el-option v-for="m in modelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="固件版本" required>
              <el-select v-model="form.firmwareId" placeholder="请选择固件版本" style="width: 100%" @change="onFirmwareChange">
                <el-option
                  v-for="f in firmwareOptions"
                  :key="f.id"
                  :label="`${f.version} · ${formatFileSize(f.fileSize || 0)}`"
                  :value="f.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <el-descriptions v-if="selectedFirmware" :column="3" border size="small">
        <el-descriptions-item label="版本号">{{ selectedFirmware.version }}</el-descriptions-item>
        <el-descriptions-item label="固件类型">
          <AppStatusTag dict="firmware_type" :value="selectedFirmware.type || ''" />
        </el-descriptions-item>
        <el-descriptions-item label="发布状态">
          <AppStatusTag dict="firmware_status" :value="selectedFirmware.status || ''" />
        </el-descriptions-item>
        <el-descriptions-item label="文件大小">{{ formatFileSize(selectedFirmware.fileSize || 0) }}</el-descriptions-item>
        <el-descriptions-item label="升级成功率">{{ formatPercent(selectedFirmware.upgradeSuccessRate || 0) }}</el-descriptions-item>
        <el-descriptions-item label="发布时间">{{ formatDateTime(selectedFirmware.releasedAt) }}</el-descriptions-item>
        <el-descriptions-item label="最低硬件版本">{{ selectedFirmware.minHardwareVersion }}</el-descriptions-item>
        <el-descriptions-item label="最低固件版本">{{ selectedFirmware.minFirmwareVersion }}</el-descriptions-item>
        <el-descriptions-item label="面向型号">{{ selectedFirmware.model }}</el-descriptions-item>
      </el-descriptions>
      <AppEmpty v-else description="请选择产品线、型号与固件版本" />
    </div>

    <!-- Step 2 -->
    <div v-show="step === 1" class="app-card">
      <div class="app-card__header">
        <span class="title">第二步：确定升级范围</span>
        <el-button type="primary" plain size="small" :loading="previewLoading" @click="loadPreview">
          <el-icon><Search /></el-icon>
          预览可升级设备
        </el-button>
      </div>

      <el-form label-width="110px" class="wizard-form">
        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="范围方式">
              <el-radio-group v-model="form.scopeType" @change="loadPreview">
                <el-radio-button value="FILTER">按条件筛选</el-radio-button>
                <el-radio-button value="GROUP">按分组</el-radio-button>
                <el-radio-button value="MANUAL">手动选择</el-radio-button>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="form.scopeType !== 'MANUAL'" :xs="24" :md="8">
            <el-form-item label="所属区域">
              <el-select v-model="form.region" placeholder="全部区域" clearable style="width: 100%" @change="loadPreview">
                <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-if="form.scopeType === 'GROUP'" :xs="24" :md="8">
            <el-form-item label="设备分组">
              <el-select
                v-model="form.groupIds"
                multiple
                collapse-tags
                placeholder="请选择分组"
                style="width: 100%"
                @change="loadPreview"
              >
                <el-option v-for="g in groupOptions" :key="g.id" :label="`${g.name}（${g.deviceCount}）`" :value="g.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <el-row v-if="preview" :gutter="16" class="preview-stats">
        <el-col :xs="12" :md="6">
          <AppStatCard label="符合条件设备" :value="preview.total" icon="Cpu" color="var(--color-primary)" suffix="台" />
        </el-col>
        <el-col :xs="12" :md="6">
          <AppStatCard label="可升级设备" :value="preview.eligible" icon="CircleCheck" color="var(--color-success)" suffix="台" />
        </el-col>
        <el-col :xs="12" :md="6">
          <AppStatCard label="不可升级" :value="preview.ineligible" icon="Warning" color="var(--color-danger)" suffix="台" />
        </el-col>
        <el-col :xs="12" :md="6">
          <AppStatCard label="已选设备" :value="form.deviceIds.length" icon="Select" color="var(--color-warning)" suffix="台" />
        </el-col>
      </el-row>

      <AppTable
        :data="preview?.list || []"
        :loading="previewLoading"
        :show-pagination="false"
        row-key="id"
        :show-selection="form.scopeType === 'MANUAL'"
        empty-text="点击右上角「预览可升级设备」查看结果"
        @selection-change="onPreviewSelection"
      >
        <el-table-column prop="sn" label="设备 SN" width="180" />
        <el-table-column prop="name" label="设备名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="firmwareVersion" label="当前版本" width="120" />
        <el-table-column prop="region" label="区域" width="110" />
        <el-table-column prop="battery" label="电量" width="90">
          <template #default="{ row }">
            <span :style="{ color: batteryColor(row.battery) }">{{ row.battery === null ? '-' : `${row.battery}%` }}</span>
          </template>
        </el-table-column>
        <el-table-column label="可升级性" min-width="220">
          <template #default="{ row }">
            <el-tag v-if="row.eligible" size="small" type="success" effect="light">可升级</el-tag>
            <span v-else class="reason-tags">
              <el-tag v-for="r in row.reasons" :key="r" size="small" type="danger" effect="plain">{{ r }}</el-tag>
            </span>
          </template>
        </el-table-column>
      </AppTable>
    </div>

    <!-- Step 3 -->
    <div v-show="step === 2" class="app-card">
      <div class="app-card__header"><span class="title">第三步：配置升级策略</span></div>
      <el-form label-width="130px" class="wizard-form">
        <el-form-item label="升级策略" required>
          <el-radio-group v-model="form.strategy">
            <el-radio-button v-for="s in OTA_STRATEGY" :key="s.value" :value="s.value">{{ s.label }}</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item v-if="form.strategy === 'SCHEDULED'" label="计划执行时间" required>
          <el-date-picker
            v-model="form.scheduledAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择计划执行时间"
            style="width: 260px"
          />
        </el-form-item>

        <el-form-item label="分批下发">
          <div class="batch-config">
            <el-tag v-for="(b, i) in form.batches" :key="i" closable size="large" @close="form.batches.splice(i, 1)">
              {{ b }}%
            </el-tag>
            <el-input-number
              v-if="form.batches.length < 5"
              v-model="newBatch"
              :min="1"
              :max="100"
              size="small"
              style="width: 110px"
              @change="addBatch"
            />
            <span class="text-secondary tip">分批下发可降低升级风险，建议按 10% → 30% → 60% 递进</span>
          </div>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="失败率熔断">
              <el-input-number v-model="form.pauseOnFailRate" :min="1" :max="100" />
              <span class="unit">%</span>
              <div class="tip text-secondary">单批次失败率超过该值时自动暂停任务</div>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="单设备超时">
              <el-input-number v-model="form.timeoutMinutes" :min="5" :max="180" />
              <span class="unit">分钟</span>
              <div class="tip text-secondary">超过该时长未上报结果视为升级失败</div>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="失败自动回滚">
              <el-switch v-model="form.allowRollback" />
              <div class="tip text-secondary">升级失败后自动回滚到升级前版本</div>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </div>

    <!-- Step 4 -->
    <div v-show="step === 3" class="app-card">
      <div class="app-card__header"><span class="title">第四步：确认任务信息</span></div>
      <el-form label-width="130px" class="wizard-form">
        <el-form-item label="任务名称" required>
          <el-input v-model="form.name" placeholder="请输入任务名称" style="max-width: 460px" />
        </el-form-item>
      </el-form>

      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="目标固件">
          {{ selectedFirmware ? `${selectedFirmware.model} ${selectedFirmware.version}` : '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="固件类型">
          <AppStatusTag v-if="selectedFirmware" dict="firmware_type" :value="selectedFirmware.type || ''" />
        </el-descriptions-item>
        <el-descriptions-item label="升级设备数">{{ form.deviceIds.length }} 台</el-descriptions-item>
        <el-descriptions-item label="范围方式">
          {{ form.scopeType === 'FILTER' ? '按条件筛选' : form.scopeType === 'GROUP' ? '按分组' : '手动选择' }}
        </el-descriptions-item>
        <el-descriptions-item label="升级策略">
          <AppStatusTag dict="ota_strategy" :value="form.strategy" />
        </el-descriptions-item>
        <el-descriptions-item label="计划时间">
          {{ form.strategy === 'SCHEDULED' ? form.scheduledAt : '立即执行' }}
        </el-descriptions-item>
        <el-descriptions-item label="分批配置">
          <el-tag v-for="b in form.batches" :key="b" size="small" class="batch-tag">{{ b }}%</el-tag>
          <span v-if="!form.batches.length" class="text-secondary">不分批（一次性全量）</span>
        </el-descriptions-item>
        <el-descriptions-item label="失败率熔断">{{ form.pauseOnFailRate }}%</el-descriptions-item>
        <el-descriptions-item label="单设备超时">{{ form.timeoutMinutes }} 分钟</el-descriptions-item>
        <el-descriptions-item label="失败自动回滚">{{ form.allowRollback ? '开启' : '关闭' }}</el-descriptions-item>
      </el-descriptions>

      <el-alert
        v-if="preview && preview.ineligible > 0"
        class="mt-3"
        type="warning"
        show-icon
        :closable="false"
        :title="`所选范围中有 ${preview.ineligible} 台设备不满足升级条件，将被自动跳过`"
      />
    </div>

    <div class="app-card wizard-footer">
      <el-button v-if="step > 0" @click="step--">上一步</el-button>
      <div class="right">
        <el-button @click="router.push('/firmware/ota')">取消</el-button>
        <el-button v-if="step < 3" type="primary" @click="next">下一步</el-button>
        <el-button v-else type="primary" :loading="submitting" @click="submit">
          <el-icon><Check /></el-icon>
          创建 OTA 任务
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { deviceApi, deviceGroupApi, firmwareApi, otaApi } from '@/api/modules'
import { PRODUCT_LINES, OTA_STRATEGY } from '@/types/enums'
import { formatDateTime } from '@/utils/date'
import { batteryColor, formatFileSize, formatPercent } from '@/utils/format'
import type { DeviceGroup } from '@/types/models'

defineOptions({ name: 'OtaCreate' })

interface PreviewDevice {
  id: string
  sn: string
  name: string
  model: string
  firmwareVersion: string
  online: boolean
  battery: number | null
  status: string
  region: string
  eligible: boolean
  reasons: string[]
}

interface PreviewResult {
  list: PreviewDevice[]
  total: number
  eligible: number
  online: number
  ineligible: number
}

/** 下拉可选固件（接口返回 Partial，此处补全必需字段以用于选择器与详情绑定） */
interface FirmwareOption {
  id: string
  model: string
  version: string
  type: string
  status: string
  fileSize: number
  minHardwareVersion: string
  minFirmwareVersion: string
  upgradeSuccessRate: number
  releasedAt: string
}

const route = useRoute()
const router = useRouter()

const step = ref(0)
const submitting = ref(false)
const previewLoading = ref(false)

const modelOptions = ref<{ model: string; productLineCode: string }[]>([])
const regionOptions = ref<string[]>([])
const groupOptions = ref<DeviceGroup[]>([])
const firmwareOptions = ref<FirmwareOption[]>([])
const preview = ref<PreviewResult>()

const newBatch = ref<number>()

const form = reactive({
  productLineCode: '',
  model: '',
  firmwareId: '',
  scopeType: 'FILTER' as 'FILTER' | 'GROUP' | 'MANUAL',
  region: '',
  groupIds: [] as string[],
  deviceIds: [] as string[],
  strategy: 'IMMEDIATE',
  scheduledAt: '',
  batches: [10, 30, 60] as number[],
  pauseOnFailRate: 5,
  timeoutMinutes: 30,
  allowRollback: true,
  name: ''
})

const selectedFirmware = computed(() => firmwareOptions.value.find((f) => f.id === form.firmwareId))

function addBatch(v: number | undefined | null): void {
  if (!v) return
  form.batches.push(v)
  form.batches.sort((a, b) => a - b)
  newBatch.value = undefined
}

async function onProductLineChange(): Promise<void> {
  form.model = ''
  form.firmwareId = ''
  firmwareOptions.value = []
}

async function onModelChange(): Promise<void> {
  form.firmwareId = ''
  firmwareOptions.value = form.model
    ? ((await firmwareApi.byModel(form.model)) as unknown as FirmwareOption[])
    : []
}

function onFirmwareChange(id: string): void {
  const f = firmwareOptions.value.find((x) => x.id === id)
  if (f && !form.name) {
    form.name = `${f.model} 升级至 ${f.version}`
  }
  if (preview.value) loadPreview()
}

async function loadPreview(): Promise<void> {
  if (!form.model) return
  previewLoading.value = true
  try {
    preview.value = await otaApi.previewDevices({
      model: form.model,
      minFirmwareVersion: selectedFirmware.value?.version || '',
      region: form.region,
      groupIds: form.scopeType === 'GROUP' ? form.groupIds : [],
      deviceIds: form.scopeType === 'MANUAL' ? form.deviceIds : []
    })
  } finally {
    previewLoading.value = false
  }
}

function onPreviewSelection(rows: unknown[]): void {
  form.deviceIds = (rows as PreviewDevice[]).map((d) => d.id)
}

async function next(): Promise<void> {
  if (step.value === 0) {
    if (!form.firmwareId) {
      ElMessage.warning('请选择目标固件版本')
      return
    }
    if (!preview.value) await loadPreview()
  }
  if (step.value === 1) {
    if (form.scopeType === 'MANUAL') {
      if (!form.deviceIds.length) {
        ElMessage.warning('请至少选择一台目标设备')
        return
      }
    } else {
      const eligible = (preview.value?.list || []).filter((d) => d.eligible)
      form.deviceIds = eligible.map((d) => d.id)
      if (!form.deviceIds.length) {
        ElMessage.warning('当前范围内没有可升级设备，请调整筛选条件')
        return
      }
    }
  }
  if (step.value === 2 && form.strategy === 'SCHEDULED' && !form.scheduledAt) {
    ElMessage.warning('请选择计划执行时间')
    return
  }
  step.value++
}

async function submit(): Promise<void> {
  if (!form.name) {
    ElMessage.warning('请输入任务名称')
    return
  }
  submitting.value = true
  try {
    const task = await otaApi.create({
      name: form.name,
      firmwareId: form.firmwareId,
      deviceIds: form.deviceIds,
      strategy: form.strategy,
      deviceScope:
        form.scopeType === 'GROUP'
          ? { type: 'GROUP', groupIds: form.groupIds }
          : form.scopeType === 'MANUAL'
            ? { type: 'MANUAL', deviceIds: form.deviceIds }
            : { type: 'FILTER', filterText: `model=${form.model};region=${form.region || 'ALL'}` },
      scheduledAt: form.strategy === 'SCHEDULED' ? form.scheduledAt : null,
      batchConfig: {
        batches: form.batches.length ? form.batches : [100],
        pauseOnFailRate: form.pauseOnFailRate,
        timeoutMinutes: form.timeoutMinutes,
        allowRollback: form.allowRollback
      }
    })
    ElMessage.success(`OTA 任务创建成功，共 ${form.deviceIds.length} 台设备待升级`)
    router.push(`/firmware/ota-detail/${task.id}`)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const [models, regions, groups] = await Promise.all([
    firmwareApi.models(),
    deviceApi.regionStats(),
    deviceGroupApi.list()
  ])
  modelOptions.value = models
  regionOptions.value = regions.map((r) => r.region)
  groupOptions.value = groups

  const presetFwId = String(route.query.firmwareId || '')
  if (presetFwId) {
    const fw = await firmwareApi.detail(presetFwId)
    form.productLineCode = fw.productLineCode
    form.model = fw.model
    await onModelChange()
    form.firmwareId = fw.id
    form.name = `${fw.model} 升级至 ${fw.version}`
  }
})
</script>

<style scoped lang="scss">
.wizard-steps {
  padding: 8px 0 4px;
}
.wizard-form {
  margin-top: 4px;
}
.preview-stats {
  margin: 4px 0 16px;
  :deep(.el-col) {
    margin-bottom: 12px;
  }
}
.reason-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}
.batch-config {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.unit {
  margin-left: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}
.tip {
  font-size: 12px;
  line-height: 1.6;
  margin-top: 4px;
}
.batch-tag {
  margin-right: 4px;
}
.wizard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  bottom: 0;
  .right {
    margin-left: auto;
    display: flex;
    gap: 8px;
  }
}
</style>
