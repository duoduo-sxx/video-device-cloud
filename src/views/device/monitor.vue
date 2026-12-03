<template>
  <div class="page-container">
    <AppPageHeader title="设备监控" subtitle="实时掌握设备在线状态、资源占用与异常告警">
      <template #actions>
        <el-switch v-model="autoRefresh" active-text="自动刷新" inline-prompt style="--el-switch-on-color: var(--color-success)" />
        <el-radio-group v-model="viewMode" size="default">
          <el-radio-button value="card">卡片视图</el-radio-button>
          <el-radio-button value="table">列表视图</el-radio-button>
        </el-radio-group>
        <el-button :loading="loading" @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :sm="12" :md="6" :lg="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input v-model="searchForm.keyword" placeholder="SN / 设备名称 / 型号" clearable style="width: 220px" @keyup.enter="handleSearch" />
      </el-form-item>
      <el-form-item label="设备状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 220px">
          <el-option v-for="d in DEVICE_STATUS" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品线">
        <el-select v-model="searchForm.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 200px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <template v-if="viewMode === 'card'">
      <div v-if="!list.length && !loading" class="app-card">
        <AppEmpty description="没有符合条件的设备" />
      </div>
      <div v-else class="monitor-grid" v-loading="loading">
        <div v-for="d in list" :key="d.id" class="device-card hover-lift" @click="goDetail(d.id)">
          <div class="device-card__head">
            <span class="dot" :style="{ background: statusColor(d.status) }" />
            <span class="name ellipsis">{{ d.name }}</span>
            <AppStatusTag dict="device_status" :value="d.status" />
          </div>
          <div class="device-card__sn">{{ d.sn }} · {{ d.model }}</div>
          <div class="device-card__bars">
            <div class="bar-row">
              <span class="label">CPU</span>
              <el-progress :percentage="d.cpuUsage" :stroke-width="6" :show-text="false" :color="usageColor(d.cpuUsage)" />
              <span class="tnum value">{{ d.cpuUsage }}%</span>
            </div>
            <div class="bar-row">
              <span class="label">内存</span>
              <el-progress :percentage="d.memUsage" :stroke-width="6" :show-text="false" :color="usageColor(d.memUsage)" />
              <span class="tnum value">{{ d.memUsage }}%</span>
            </div>
          </div>
          <div class="device-card__foot">
            <span>信号 {{ signalText(d.signalStrength) }}</span>
            <span :style="{ color: batteryColor(d.battery) }">
              电量 {{ d.battery === null ? '-' : `${d.battery}%` }}
            </span>
            <span class="text-secondary">{{ fromNow(d.lastHeartbeat) }}</span>
          </div>
        </div>
      </div>

      <div v-if="total > 0" class="app-pagination">
        <span class="app-pagination__total">共 {{ total }} 台</span>
        <el-pagination
          :current-page="page"
          :page-size="pageSize"
          :total="total"
          :page-sizes="[24, 48, 96]"
          layout="sizes, prev, pager, next"
          background
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </template>

    <AppTable
      v-else
      :data="list"
      :loading="loading"
      :total="total"
      :page="page"
      :page-size="pageSize"
      row-key="id"
      @update:page="handlePageChange"
      @update:page-size="handleSizeChange"
      @row-click="onRowClick"
    >
      <el-table-column prop="sn" label="设备 SN" width="180" />
      <el-table-column prop="name" label="设备名称" min-width="200" show-overflow-tooltip />
      <el-table-column prop="model" label="型号" width="140" />
      <el-table-column prop="status" label="状态" width="110">
        <template #default="{ row }"><AppStatusTag dict="device_status" :value="row.status" dot /></template>
      </el-table-column>
      <el-table-column prop="cpuUsage" label="CPU" width="150">
        <template #default="{ row }">
          <el-progress :percentage="row.cpuUsage" :stroke-width="6" :color="usageColor(row.cpuUsage)" />
        </template>
      </el-table-column>
      <el-table-column prop="memUsage" label="内存" width="150">
        <template #default="{ row }">
          <el-progress :percentage="row.memUsage" :stroke-width="6" :color="usageColor(row.memUsage)" />
        </template>
      </el-table-column>
      <el-table-column prop="signalStrength" label="信号" width="100">
        <template #default="{ row }">{{ signalText(row.signalStrength) }}</template>
      </el-table-column>
      <el-table-column prop="battery" label="电量" width="100">
        <template #default="{ row }">
          <span :style="{ color: batteryColor(row.battery) }">{{ row.battery === null ? '-' : `${row.battery}%` }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="region" label="区域" width="110" />
      <el-table-column prop="lastHeartbeat" label="最后心跳" width="170" />
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click.stop="goDetail(row.id)">查看</el-button>
        </template>
      </el-table-column>
    </AppTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { deviceApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { DEVICE_STATUS, PRODUCT_LINES, dictColor } from '@/types/enums'
import { fromNow } from '@/utils/date'
import { batteryColor, signalText, usageColor } from '@/utils/format'
import type { Device, PageResult } from '@/types/models'

defineOptions({ name: 'DeviceMonitor' })

const router = useRouter()

const viewMode = ref<'card' | 'table'>('card')
const autoRefresh = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const searchForm = reactive({
  keyword: '',
  status: [] as string[],
  productLineCode: [] as string[]
})

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset,
  handlePageChange: rawPageChange,
  handleSizeChange: rawSizeChange
} = useTable<Device>({
  fetcher: (params) => deviceApi.monitor(params) as unknown as Promise<PageResult<Device>>,
  initialQuery: { keyword: '', status: [], productLineCode: [] },
  defaultPageSize: 24
})

const state = query as unknown as { page: number; pageSize: number }
const page = computed(() => state.page)
const pageSize = computed(() => state.pageSize)

const statistics = ref<Record<string, number>>({})

const metrics = computed(() => [
  { label: '设备总数', value: statistics.value.total ?? 0, icon: 'Cpu', color: 'var(--color-primary)', suffix: '台' },
  { label: '在线设备', value: statistics.value.online ?? 0, icon: 'Link', color: 'var(--color-success)', suffix: '台' },
  { label: '异常告警', value: statistics.value.alarm ?? 0, icon: 'Warning', color: 'var(--color-danger)', suffix: '台' },
  { label: '离线设备', value: statistics.value.offline ?? 0, icon: 'SwitchButton', color: 'var(--color-info)', suffix: '台' }
])

function statusColor(status: string): string {
  return dictColor(DEVICE_STATUS, status)
}

function handleSearch(): void {
  Object.assign(query, searchForm, { page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', status: [], productLineCode: [] })
  reset()
}

function handlePageChange(p: number): void {
  rawPageChange(p)
}

function handleSizeChange(s: number): void {
  rawSizeChange(s)
}

function onRowClick(): void {
  /* 列表视图由操作列跳转，避免误触 */
}

function goDetail(id: string): void {
  router.push(`/device/detail/${id}`)
}

async function loadStatistics(): Promise<void> {
  statistics.value = await deviceApi.statistics()
}

function startTimer(): void {
  stopTimer()
  timer = setInterval(() => {
    load()
    loadStatistics()
  }, 30000)
}

function stopTimer(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

watch(autoRefresh, (v) => (v ? startTimer() : stopTimer()))

onMounted(() => {
  loadStatistics()
})

onBeforeUnmount(stopTimer)
</script>

<style scoped lang="scss">
.metric-row {
  margin-bottom: 16px;
  :deep(.el-col) {
    margin-bottom: 16px;
  }
}
.monitor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.device-card {
  @include card;
  padding: 16px;
  cursor: pointer;
  transition: border-color 0.2s;
  &:hover {
    border-color: var(--color-primary);
  }
}
.device-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .name {
    flex: 1;
    font-weight: 600;
    color: var(--text-primary);
    font-size: 14px;
  }
}
.device-card__sn {
  margin: 6px 0 12px;
  font-size: 12px;
  color: var(--text-secondary);
}
.device-card__bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
  .label {
    width: 32px;
    flex-shrink: 0;
  }
  :deep(.el-progress) {
    flex: 1;
  }
  .value {
    width: 38px;
    text-align: right;
  }
}
.device-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-color);
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
