<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="device?.name || '设备详情'" :subtitle="device ? `${device.sn} · ${device.model}` : ''" show-back>
      <template #badge>
        <AppStatusTag v-if="device" dict="device_status" :value="device.status" dot />
      </template>
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'device:list:update'" @click="goList">
          <el-icon><Edit /></el-icon>
          编辑设备
        </el-button>
        <el-dropdown trigger="click" @command="handleAction">
          <el-button type="primary">
            设备操作<el-icon><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="REBOOT">重启设备</el-dropdown-item>
              <el-dropdown-item command="SYNC">同步配置</el-dropdown-item>
              <el-dropdown-item command="FETCHLOG">拉取日志</el-dropdown-item>
              <el-dropdown-item command="DISABLE" divided>停用设备</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">运行指标</span></div>
          <div class="gauge-list">
            <div class="gauge">
              <div class="gauge__label">
                <span>CPU 使用率</span>
                <span class="tnum">{{ device?.cpuUsage ?? 0 }}%</span>
              </div>
              <el-progress
                :percentage="device?.cpuUsage ?? 0"
                :stroke-width="8"
                :show-text="false"
                :color="usageColor(device?.cpuUsage ?? 0)"
              />
            </div>
            <div class="gauge">
              <div class="gauge__label">
                <span>内存使用率</span>
                <span class="tnum">{{ device?.memUsage ?? 0 }}%</span>
              </div>
              <el-progress
                :percentage="device?.memUsage ?? 0"
                :stroke-width="8"
                :show-text="false"
                :color="usageColor(device?.memUsage ?? 0)"
              />
            </div>
            <el-descriptions :column="1" border size="small" class="mt-3">
              <el-descriptions-item label="信号强度">{{ signalText(device?.signalStrength ?? null) }}</el-descriptions-item>
              <el-descriptions-item label="电量">
                <span :style="{ color: batteryColor(device?.battery ?? null) }">
                  {{ device?.battery === null || device?.battery === undefined ? '-' : `${device.battery}%` }}
                </span>
              </el-descriptions-item>
              <el-descriptions-item label="在线时长">{{ formatDuration((device?.uptimeHours ?? 0) * 60) }}</el-descriptions-item>
              <el-descriptions-item label="最后心跳">{{ formatDateTime(device?.lastHeartbeat) }}</el-descriptions-item>
              <el-descriptions-item label="接入方式">
                <AppStatusTag v-if="device" dict="connect_type" :value="device.connectType" />
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">基本信息</span>
            <span class="text-secondary">已绑定终端 {{ device?.bindTerminals?.length || 0 }} 台</span>
          </div>
          <el-descriptions v-if="device" :column="3" border size="small">
            <el-descriptions-item label="设备 SN">{{ device.sn }}</el-descriptions-item>
            <el-descriptions-item label="设备名称">{{ device.name }}</el-descriptions-item>
            <el-descriptions-item label="产品线">
              <AppStatusTag dict="product_line" :value="device.productLineCode" />
            </el-descriptions-item>
            <el-descriptions-item label="设备型号">{{ device.model }}</el-descriptions-item>
            <el-descriptions-item label="硬件版本">{{ device.hardwareVersion }}</el-descriptions-item>
            <el-descriptions-item label="固件版本">
              <el-tag size="small" effect="plain">{{ device.firmwareVersion }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="芯片型号">{{ device.chipModel }}</el-descriptions-item>
            <el-descriptions-item label="IP 地址">{{ device.ip || '-' }}</el-descriptions-item>
            <el-descriptions-item label="MAC 地址">{{ device.mac }}</el-descriptions-item>
            <el-descriptions-item label="所属客户">{{ device.customerName }}</el-descriptions-item>
            <el-descriptions-item label="所属区域">{{ device.region }}</el-descriptions-item>
            <el-descriptions-item label="设备分组">{{ device.groupName || '未分组' }}</el-descriptions-item>
            <el-descriptions-item label="激活时间">{{ formatDateTime(device.activatedAt) }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatDateTime(device.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="更新时间">{{ formatDateTime(device.updatedAt) }}</el-descriptions-item>
            <el-descriptions-item label="设备标签" :span="3">
              <el-tag
                v-for="t in deviceTags"
                :key="t.id"
                size="small"
                class="tag-item"
                :style="{ borderColor: t.color, color: t.color }"
              >
                {{ t.name }}
              </el-tag>
              <span v-if="!deviceTags.length" class="text-secondary">暂未打标签</span>
            </el-descriptions-item>
            <el-descriptions-item label="备注" :span="3">{{ device.remark || '-' }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header"><span class="title">绑定终端</span></div>
      <AppTable
        :data="device?.bindTerminals || []"
        row-key="terminalModelId"
        :show-pagination="false"
        empty-text="该设备暂未绑定终端"
      >
        <el-table-column prop="terminalModel" label="终端机型" min-width="200" />
        <el-table-column prop="osVersion" label="系统版本" width="160" />
        <el-table-column prop="version" label="终端端版本" width="140" />
        <el-table-column prop="bindAt" label="绑定时间" width="180" />
      </AppTable>
    </div>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">关联工单</span>
            <el-button link type="primary" size="small" @click="goWorkorderList">全部工单</el-button>
          </div>
          <AppTable :data="workorders" :loading="subLoading" :show-pagination="false" empty-text="暂无关联工单">
            <el-table-column prop="id" label="工单号" width="190" />
            <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
            <el-table-column prop="priority" label="优先级" width="100">
              <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="120">
              <template #default="{ row }"><AppStatusTag dict="wo_status" :value="row.status" /></template>
            </el-table-column>
          </AppTable>
        </div>
      </el-col>
      <el-col :xs="24" :lg="12">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">升级记录</span>
            <el-button link type="primary" size="small" @click="router.push('/firmware/records')">全部记录</el-button>
          </div>
          <AppTable :data="upgrades" :loading="subLoading" :show-pagination="false" empty-text="暂无升级记录">
            <el-table-column prop="fromVersion" label="原版本" width="120" />
            <el-table-column prop="toVersion" label="目标版本" width="120" />
            <el-table-column prop="result" label="结果" width="110">
              <template #default="{ row }">
                <el-tag
                  size="small"
                  :type="row.result === 'SUCCESS' ? 'success' : row.result === 'FAILED' ? 'danger' : 'info'"
                >
                  {{ row.result === 'SUCCESS' ? '成功' : row.result === 'FAILED' ? '失败' : '进行中' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="duration" label="耗时" width="100">
              <template #default="{ row }">{{ formatSeconds(row.duration) }}</template>
            </el-table-column>
            <el-table-column prop="startedAt" label="开始时间" min-width="170" />
          </AppTable>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deviceApi, deviceTagApi, otaApi, workorderApi } from '@/api/modules'
import { formatDateTime, formatDuration, formatSeconds } from '@/utils/date'
import { batteryColor, signalText, usageColor } from '@/utils/format'
import type { Device, DeviceTag, UpgradeRecord, Workorder } from '@/types/models'

defineOptions({ name: 'DeviceDetail' })

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const subLoading = ref(false)
const device = ref<Device>()
const allTags = ref<DeviceTag[]>([])
const workorders = ref<Workorder[]>([])
const upgrades = ref<UpgradeRecord[]>([])

const deviceTags = computed(() => {
  const d = device.value
  if (!d) return []
  return allTags.value.filter((t) => d.tagIds.includes(t.id))
})

async function load(): Promise<void> {
  const id = String(route.params.id)
  loading.value = true
  try {
    const [detail, tags] = await Promise.all([deviceApi.detail(id), deviceTagApi.list()])
    device.value = detail
    allTags.value = tags
  } finally {
    loading.value = false
  }
}

async function loadRelated(): Promise<void> {
  const d = device.value
  if (!d) return
  subLoading.value = true
  try {
    const [wo, up] = await Promise.all([
      workorderApi.page({ keyword: d.sn, page: 1, pageSize: 5 }),
      otaApi.records({ keyword: d.sn, page: 1, pageSize: 5 })
    ])
    workorders.value = wo.list
    upgrades.value = up.list
  } finally {
    subLoading.value = false
  }
}

async function handleAction(command: string): Promise<void> {
  const d = device.value
  if (!d) return
  const labelMap: Record<string, string> = { REBOOT: '重启', SYNC: '同步配置', FETCHLOG: '拉取日志', DISABLE: '停用' }
  await ElMessageBox.confirm(`确认对设备「${d.name}」执行${labelMap[command]}操作？`, '操作确认', { type: 'info' })
  const res = await deviceApi.action(d.id, command)
  ElMessage.success(res.message || `已下发${labelMap[command]}指令`)
  load()
}

function goList(): void {
  router.push({ path: '/device/list', query: { keyword: device.value?.sn } })
}

function goWorkorderList(): void {
  router.push({ path: '/service/workorder', query: { keyword: device.value?.sn } })
}

onMounted(async () => {
  await load()
  await loadRelated()
})

watch(
  () => route.params.id,
  async () => {
    await load()
    await loadRelated()
  }
)
</script>

<style scoped lang="scss">
.gauge-list {
  .gauge + .gauge {
    margin-top: 14px;
  }
  .gauge__label {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: var(--text-secondary);
    margin-bottom: 6px;
  }
}
.tag-item {
  margin-right: 6px;
  background: transparent;
}
</style>
