<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader
      :title="customer?.name || '客户详情'"
      :subtitle="customer ? `${customer.id} · ${customer.industry} · ${customer.region} · 客户经理 ${customer.managerName || '未分配'}` : ''"
    >
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="exportDevices">
          <el-icon><Download /></el-icon>
          导出设备清单
        </el-button>
        <el-button v-permission="'customer:list:manage'" type="primary" @click="editVisible = true">
          <el-icon><Edit /></el-icon>
          编辑档案
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="customer">
      <!-- 客户概览 -->
      <div class="app-card cover">
        <div class="cover__left">
          <div class="cover__avatar">{{ customer.name.slice(0, 2) }}</div>
          <div class="cover__info">
            <div class="cover__title">
              <span>{{ customer.name }}</span>
              <AppStatusTag dict="customer_level" :value="customer.level" />
              <AppStatusTag dict="industry" :value="customer.industry" />
            </div>
            <div class="cover__meta">
              <span><el-icon><Location /></el-icon>{{ customer.region }}</span>
              <span><el-icon><User /></el-icon>{{ customer.contactName }} · {{ customer.contactPhone }}</span>
              <span><el-icon><Tickets /></el-icon>{{ customer.contractNo }}</span>
              <span><el-icon><Calendar /></el-icon>{{ customer.serviceStartAt }} ~ {{ customer.serviceEndAt }}</span>
            </div>
          </div>
        </div>
        <div class="cover__right">
          <el-tag :type="expireTagType" effect="dark" size="large">{{ expireText }}</el-tag>
        </div>
      </div>

      <el-row :gutter="16" class="metric-row">
        <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
          <AppStatCard
            :label="m.label"
            :value="m.value"
            :icon="m.icon"
            :color="m.color"
            :suffix="m.suffix"
            :decimals="m.decimals"
          />
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="17">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">近 12 个月工单趋势</span>
              <span class="text-secondary">累计 {{ detail.orderStats.total }} 单，明细展示最近 {{ detail.workorders.length }} 条</span>
            </div>
            <AppChart :option="trendOption" :height="280" :empty="!detail.trend.length" />
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">设备清单</span>
              <span class="text-secondary">在线 {{ detail.deviceStats.online }} / {{ detail.deviceStats.total }} 台</span>
            </div>
            <el-table :data="detail.devices.slice(0, 50)" size="default" border max-height="420">
              <el-table-column prop="sn" label="序列号" width="170">
                <template #default="{ row }">
                  <el-link type="primary" underline="never" @click="goDevice(row)">
                    <span class="mono">{{ row.sn }}</span>
                  </el-link>
                </template>
              </el-table-column>
              <el-table-column prop="name" label="设备名称" min-width="180" show-overflow-tooltip />
              <el-table-column prop="model" label="型号" width="140" />
              <el-table-column prop="firmwareVersion" label="固件版本" width="110">
                <template #default="{ row }"><span class="mono">{{ row.firmwareVersion }}</span></template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="120">
                <template #default="{ row }"><AppStatusTag dict="device_status" :value="row.status" dot /></template>
              </el-table-column>
              <el-table-column prop="online" label="在线" width="90" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.online ? 'success' : 'info'" size="small" effect="plain">
                    {{ row.online ? '在线' : '离线' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="lastHeartbeat" label="最近心跳" width="165" />
              <el-table-column prop="activatedAt" label="激活时间" width="165" />
            </el-table>
            <AppEmpty v-if="!detail.devices.length" description="该客户暂未绑定设备" />
            <div v-if="detail.devices.length > 50" class="table-tip">
              仅展示前 50 台设备，完整清单请点击右上角导出 CSV。
            </div>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">最近工单</span>
              <span class="text-secondary">已关闭 {{ detail.orderStats.closed }} 单 · 超时 {{ detail.orderStats.overdue }} 单</span>
            </div>
            <el-table :data="detail.workorders" size="default" border max-height="420">
              <el-table-column prop="id" label="工单编号" width="170">
                <template #default="{ row }">
                  <el-link type="primary" underline="never" @click="goWorkorder(row)">
                    <span class="mono">{{ row.id }}</span>
                  </el-link>
                </template>
              </el-table-column>
              <el-table-column prop="title" label="工单标题" min-width="240" show-overflow-tooltip />
              <el-table-column prop="priority" label="优先级" width="100">
                <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="120">
                <template #default="{ row }"><AppStatusTag dict="wo_status" :value="row.status" dot /></template>
              </el-table-column>
              <el-table-column prop="slaState" label="SLA" width="110">
                <template #default="{ row }"><AppStatusTag dict="sla_state" :value="row.slaState" /></template>
              </el-table-column>
              <el-table-column prop="assigneeName" label="处理人" width="110" />
              <el-table-column prop="createdAt" label="创建时间" width="165" />
            </el-table>
            <AppEmpty v-if="!detail.workorders.length" description="暂无工单记录" />
          </div>
        </el-col>

        <el-col :xs="24" :lg="7">
          <div class="app-card">
            <div class="app-card__header"><span class="title">客户档案</span></div>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="客户编号"><span class="mono">{{ customer.id }}</span></el-descriptions-item>
              <el-descriptions-item label="客户等级">
                <AppStatusTag dict="customer_level" :value="customer.level" />
              </el-descriptions-item>
              <el-descriptions-item label="所属行业">
                <AppStatusTag dict="industry" :value="customer.industry" />
              </el-descriptions-item>
              <el-descriptions-item label="所在区域">{{ customer.region }}</el-descriptions-item>
              <el-descriptions-item label="合同编号"><span class="mono">{{ customer.contractNo }}</span></el-descriptions-item>
              <el-descriptions-item label="联系人">{{ customer.contactName }}</el-descriptions-item>
              <el-descriptions-item label="联系电话"><span class="tnum">{{ customer.contactPhone }}</span></el-descriptions-item>
              <el-descriptions-item label="联系邮箱">{{ customer.contactEmail }}</el-descriptions-item>
              <el-descriptions-item label="服务周期">
                {{ customer.serviceStartAt }} ~ {{ customer.serviceEndAt }}
              </el-descriptions-item>
              <el-descriptions-item label="客户经理">{{ customer.managerName || '未分配' }}</el-descriptions-item>
              <el-descriptions-item label="通讯地址">{{ customer.address }}</el-descriptions-item>
              <el-descriptions-item label="备注">
                <span v-if="customer.remark">{{ customer.remark }}</span>
                <span v-else class="text-secondary">—</span>
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">设备状态分布</span>
              <span class="text-secondary">{{ detail.deviceStats.total }} 台</span>
            </div>
            <AppChart :option="deviceStatusOption" :height="240" :empty="!detail.devices.length" />
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">服务健康度</span>
              <span class="text-secondary">关闭率与在线率</span>
            </div>
            <div class="health">
              <div class="health__item">
                <span class="label">工单关闭率</span>
                <el-progress :percentage="closedPercent" :stroke-width="10" :color="usageColor(closedPercent)" />
              </div>
              <div class="health__item">
                <span class="label">设备在线率</span>
                <el-progress :percentage="onlinePercent" :stroke-width="10" :color="usageColor(onlinePercent)" />
              </div>
              <div class="health__item">
                <span class="label">超时工单</span>
                <div class="health__value">
                  <span class="tnum" :class="{ danger: detail.orderStats.overdue > 0 }">{{ detail.orderStats.overdue }}</span>
                  <span class="text-secondary">单 / 共 {{ detail.orderStats.total }} 单</span>
                </div>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>

      <!-- 编辑档案 -->
      <AppDialog v-model="editVisible" title="编辑客户档案" :confirm-loading="submitting" width="720px" @confirm="submitEdit">
        <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
          <el-row :gutter="12">
            <el-col :span="16">
              <el-form-item label="客户名称" prop="name"><el-input v-model="form.name" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="客户等级" prop="level">
                <el-select v-model="form.level" style="width: 100%">
                  <el-option v-for="l in CUSTOMER_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="所属行业" prop="industry">
                <el-select v-model="form.industry" style="width: 100%">
                  <el-option v-for="i in INDUSTRY" :key="i.value" :label="i.label" :value="i.value" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="所在区域" prop="region"><el-input v-model="form.region" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="合同编号" prop="contractNo"><el-input v-model="form.contractNo" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="联系人" prop="contactName"><el-input v-model="form.contactName" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="联系电话" prop="contactPhone"><el-input v-model="form.contactPhone" maxlength="11" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="联系邮箱" prop="contactEmail"><el-input v-model="form.contactEmail" /></el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="服务起始" prop="serviceStartAt">
                <el-date-picker v-model="form.serviceStartAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="服务到期" prop="serviceEndAt">
                <el-date-picker v-model="form.serviceEndAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="通讯地址"><el-input v-model="form.address" /></el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </AppDialog>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该客户，可能已被删除" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { customerApi } from '@/api/modules'
import { CUSTOMER_LEVEL, INDUSTRY, DEVICE_STATUS, dictLabel } from '@/types/enums'
import { usageColor } from '@/utils/format'
import { exportCsv } from '@/utils/download'
import { required, requiredSelect, phoneRule, emailRule } from '@/utils/validate'
import type { Customer, Device, Workorder } from '@/types/models'

defineOptions({ name: 'CustomerDetail' })

interface CustomerDetailData {
  devices: Device[]
  workorders: Workorder[]
  deviceStats: { total: number; online: number; alarm: number }
  orderStats: { total: number; closed: number; overdue: number }
  trend: { month: string; orders: number }[]
}

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const customer = ref<Customer | null>(null)
const detail = reactive<CustomerDetailData>({
  devices: [],
  workorders: [],
  deviceStats: { total: 0, online: 0, alarm: 0 },
  orderStats: { total: 0, closed: 0, overdue: 0 },
  trend: []
})

const customerId = computed(() => String(route.params.id || ''))

async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await customerApi.detail(customerId.value)
    const c = res.customer
    customer.value = c
    detail.devices = res.devices
    detail.workorders = res.workorders
    detail.deviceStats = res.deviceStats
    detail.orderStats = res.orderStats
    detail.trend = res.trend
    Object.assign(form, {
      name: c.name,
      level: c.level,
      industry: c.industry,
      region: c.region,
      contractNo: c.contractNo,
      contactName: c.contactName,
      contactPhone: c.contactPhone,
      contactEmail: c.contactEmail,
      serviceStartAt: c.serviceStartAt,
      serviceEndAt: c.serviceEndAt,
      address: c.address,
      remark: c.remark
    })
  } finally {
    loading.value = false
  }
}

// ---------------- 指标 ----------------
const metrics = computed(() => {
  const d = detail.deviceStats
  const o = detail.orderStats
  return [
    { label: '设备总数', value: d.total, icon: 'Cpu', color: 'var(--color-primary)', suffix: '台', decimals: 0 },
    { label: '在线设备', value: d.online, icon: 'Link', color: 'var(--color-success)', suffix: '台', decimals: 0 },
    { label: '告警设备', value: d.alarm, icon: 'Warning', color: 'var(--color-danger)', suffix: '台', decimals: 0 },
    { label: '累计工单', value: o.total, icon: 'Tickets', color: '#0EA5E9', suffix: '单', decimals: 0 }
  ]
})

const closedPercent = computed(() =>
  detail.orderStats.total ? Math.round((detail.orderStats.closed / detail.orderStats.total) * 100) : 0
)
const onlinePercent = computed(() =>
  detail.deviceStats.total ? Math.round((detail.deviceStats.online / detail.deviceStats.total) * 100) : 0
)

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 20, top: 30, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', formatter: '{b}：{c} 单' },
  xAxis: { type: 'category', boundaryGap: false, data: detail.trend.map((t) => t.month) },
  yAxis: { type: 'value', name: '工单量', nameTextStyle: { fontSize: 11 } },
  series: [
    {
      name: '工单量',
      type: 'line',
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5 },
      areaStyle: { opacity: 0.16 },
      data: detail.trend.map((t) => t.orders)
    }
  ]
}))

const deviceStatusOption = computed(() => {
  const map: Record<string, number> = {}
  detail.devices.forEach((d) => {
    map[d.status] = (map[d.status] || 0) + 1
  })
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 台 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      {
        type: 'pie',
        radius: ['46%', '70%'],
        center: ['50%', '42%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data: Object.entries(map).map(([status, value]) => ({
          name: dictLabel(DEVICE_STATUS, status),
          value
        }))
      }
    ]
  }
})

// ---------------- 到期提示 ----------------
const DAY = 86400000

function leftDays(): number {
  const c = customer.value
  if (!c) return Number.POSITIVE_INFINITY
  const end = new Date(`${c.serviceEndAt}T23:59:59`).getTime()
  if (Number.isNaN(end)) return Number.POSITIVE_INFINITY
  return Math.ceil((end - Date.now()) / DAY)
}

const expireText = computed(() => {
  const d = leftDays()
  if (!Number.isFinite(d)) return '服务周期未知'
  if (d < 0) return `服务已到期 ${Math.abs(d)} 天`
  if (d === 0) return '今日到期'
  return `服务剩余 ${d} 天`
})

const expireTagType = computed<'danger' | 'warning' | 'success'>(() => {
  const d = leftDays()
  if (d < 0) return 'danger'
  if (d <= 90) return 'warning'
  return 'success'
})

// ---------------- 跳转与导出 ----------------
function goBack(): void {
  router.push('/partner/customer')
}

function goDevice(row: unknown): void {
  const d = row as Device
  router.push({ path: `/device/detail/${d.id}` })
}

function goWorkorder(row: unknown): void {
  const w = row as Workorder
  router.push({ path: `/service/workorder-detail/${w.id}` })
}

function exportDevices(): void {
  if (!detail.devices.length) {
    ElMessage.warning('该客户暂无可导出的设备')
    return
  }
  const columns = [
    { key: 'sn', label: '序列号' },
    { key: 'name', label: '设备名称' },
    { key: 'productLineCode', label: '产品线' },
    { key: 'model', label: '型号' },
    { key: 'hardwareVersion', label: '硬件版本' },
    { key: 'firmwareVersion', label: '固件版本' },
    { key: 'chipModel', label: '芯片型号' },
    { key: 'status', label: '状态', formatter: (row: Device) => dictLabel(DEVICE_STATUS, row.status) },
    { key: 'connectType', label: '接入方式' },
    { key: 'online', label: '是否在线', formatter: (row: Device) => (row.online ? '在线' : '离线') },
    { key: 'lastHeartbeat', label: '最近心跳' },
    { key: 'activatedAt', label: '激活时间' },
    { key: 'mac', label: 'MAC 地址' }
  ]
  exportCsv(
    detail.devices as unknown as Record<string, unknown>[],
    columns as never,
    `${customer.value?.name || '客户'}-设备清单`
  )
  ElMessage.success(`已导出 ${detail.devices.length} 台设备`)
}

// ---------------- 编辑 ----------------
const editVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  name: '',
  level: 'B',
  industry: '智慧城市',
  region: '',
  contractNo: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  serviceStartAt: '',
  serviceEndAt: '',
  address: '',
  remark: ''
})

const rules: FormRules = {
  name: [required('客户名称')],
  level: [requiredSelect('客户等级')],
  industry: [requiredSelect('所属行业')],
  region: [required('所在区域')],
  contractNo: [required('合同编号')],
  contactName: [required('联系人')],
  contactPhone: [required('联系电话'), phoneRule],
  contactEmail: [emailRule],
  serviceStartAt: [requiredSelect('服务起始日期')],
  serviceEndAt: [requiredSelect('服务到期日期')]
}

async function submitEdit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.serviceStartAt > form.serviceEndAt) {
    ElMessage.warning('服务起始日期不能晚于到期日期')
    return
  }
  submitting.value = true
  try {
    await customerApi.update(customerId.value, { ...form })
    ElMessage.success('客户档案已更新')
    editVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.cover {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: linear-gradient(120deg, rgba(37, 99, 235, 0.12), rgba(14, 165, 233, 0.04));
  border: 1px solid var(--border-color);

  &__left {
    display: flex;
    align-items: center;
    gap: 16px;
    min-width: 0;
  }
  &__avatar {
    width: 54px;
    height: 54px;
    flex-shrink: 0;
    border-radius: 12px;
    background: var(--color-primary);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    font-weight: 600;
    letter-spacing: 1px;
  }
  &__info {
    min-width: 0;
  }
  &__title {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 18px;
    font-weight: 600;
    color: var(--text-primary);
    flex-wrap: wrap;
  }
  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin-top: 8px;
    font-size: 12.5px;
    color: var(--text-secondary);

    span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
  }
}
.health {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__item {
    display: flex;
    flex-direction: column;
    gap: 6px;

    .label {
      font-size: 12.5px;
      color: var(--text-secondary);
    }
  }
  &__value {
    display: flex;
    align-items: baseline;
    gap: 6px;
    font-size: 20px;
    font-weight: 600;
    color: var(--text-primary);

    .danger {
      color: var(--color-danger);
    }
  }
}
.table-tip {
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-placeholder);
}
</style>
