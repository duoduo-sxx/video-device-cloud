<template>
  <div class="page-container">
    <AppPageHeader title="升级记录" subtitle="查看每一次固件升级的执行结果、耗时与失败原因">
      <template #actions>
        <el-button :loading="loading" @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
        <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="关键词">
            <el-input v-model="searchForm.keyword" placeholder="记录编号 / 设备 SN / 设备名称" clearable style="width: 240px" @keyup.enter="handleSearch" />
          </el-form-item>
          <el-form-item label="升级结果">
            <el-select v-model="searchForm.result" multiple collapse-tags placeholder="全部结果" clearable style="width: 200px">
              <el-option label="升级成功" value="SUCCESS" />
              <el-option label="升级失败" value="FAILED" />
              <el-option label="升级中" value="PENDING" />
            </el-select>
          </el-form-item>
          <el-form-item label="OTA 任务">
            <el-select v-model="searchForm.otaTaskId" placeholder="全部任务" clearable filterable style="width: 230px">
              <el-option v-for="t in otaOptions" :key="t.id" :label="`${t.name}`" :value="t.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="开始时间">
            <el-date-picker
              v-model="searchForm.startedRange"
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
          :default-sort="{ prop: 'startedAt', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条升级记录</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '升级记录')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="deviceSn" label="设备 SN" width="175" fixed="left" />
          <el-table-column prop="deviceName" label="设备名称" min-width="190" show-overflow-tooltip />
          <el-table-column label="版本变化" width="215">
            <template #default="{ row }">
              <span class="version-change">
                <el-tag size="small" effect="plain">{{ row.fromVersion }}</el-tag>
                <el-icon><Right /></el-icon>
                <el-tag size="small" type="success" effect="plain">{{ row.toVersion }}</el-tag>
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="result" label="结果" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.result === 'SUCCESS' ? 'success' : row.result === 'FAILED' ? 'danger' : 'info'">
                {{ row.result === 'SUCCESS' ? '成功' : row.result === 'FAILED' ? '失败' : '升级中' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="failReason" label="失败原因" width="140">
            <template #default="{ row }">
              <span v-if="row.failReason" class="text-danger">{{ failReasonLabel(row.failReason) }}</span>
              <span v-else class="text-secondary">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="duration" label="耗时" width="100" sortable="custom">
            <template #default="{ row }">{{ row.duration ? formatDuration(row.duration / 60) : '-' }}</template>
          </el-table-column>
          <el-table-column prop="startedAt" label="开始时间" width="170" sortable="custom" />
          <el-table-column prop="finishedAt" label="完成时间" width="170">
            <template #default="{ row }">{{ row.finishedAt ? formatDateTime(row.finishedAt) : '-' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="router.push(`/firmware/ota-detail/${row.otaTaskId}`)">
                查看任务
              </el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header"><span class="title">失败原因分布</span></div>
          <AppChart :option="failOption" :height="300" :loading="failLoading" :empty="!failReasons.length" empty-text="暂无失败记录" />
        </div>
        <div class="app-card">
          <div class="app-card__header"><span class="title">成功 / 失败占比</span></div>
          <AppChart :option="resultOption" :height="250" :empty="!total" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { otaApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { formatDateTime, formatDuration } from '@/utils/date'
import { dictLabel, OTA_FAIL_REASON } from '@/types/enums'
import type { OtaTask, UpgradeRecord } from '@/types/models'

defineOptions({ name: 'UpgradeRecords' })

const route = useRoute()
const router = useRouter()

const failLoading = ref(false)
const failReasons = ref<{ reason: string; value: number }[]>([])
const otaOptions = ref<OtaTask[]>([])

const searchForm = reactive({
  keyword: '',
  result: [] as string[],
  otaTaskId: String(route.query.otaTaskId || ''),
  startedRange: undefined as string[] | undefined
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
  exportData
} = useTable<UpgradeRecord>({
  fetcher: (params) => otaApi.records(params),
  initialQuery: { keyword: '', result: [], otaTaskId: String(route.query.otaTaskId || '') },
  defaultSort: { field: 'startedAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function failReasonLabel(reason: string): string {
  return dictLabel(OTA_FAIL_REASON, reason)
}

const failOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 次 ({d}%)' },
  legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '43%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: failReasons.value.map((f) => ({ name: failReasonLabel(f.reason), value: f.value }))
    }
  ]
}))

const resultOption = computed(() => {
  const success = list.value.filter((r) => r.result === 'SUCCESS').length
  const failed = list.value.filter((r) => r.result === 'FAILED').length
  const pending = list.value.filter((r) => r.result === 'PENDING').length
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} 条' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['48%', '70%'],
        center: ['50%', '44%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data: [
          { name: '升级成功', value: success, itemStyle: { color: 'var(--color-success)' } },
          { name: '升级失败', value: failed, itemStyle: { color: 'var(--color-danger)' } },
          { name: '升级中', value: pending, itemStyle: { color: 'var(--color-info)' } }
        ]
      }
    ]
  }
})

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', result: [], otaTaskId: '', startedRange: undefined })
  reset()
}

async function loadFailReasons(): Promise<void> {
  failLoading.value = true
  try {
    failReasons.value = await otaApi.failReasons(searchForm.otaTaskId || undefined)
  } finally {
    failLoading.value = false
  }
}

async function loadOtaOptions(): Promise<void> {
  const res = await otaApi.page({ page: 1, pageSize: 200 })
  otaOptions.value = res.list
}

async function loadAll(): Promise<void> {
  await Promise.all([load(), loadFailReasons()])
}

onMounted(async () => {
  await loadOtaOptions()
  await loadFailReasons()
})

const EXPORT_COLUMNS = [
  { key: 'id', label: '记录编号' },
  { key: 'otaTaskId', label: 'OTA任务' },
  { key: 'deviceSn', label: '设备SN' },
  { key: 'deviceName', label: '设备名称' },
  { key: 'fromVersion', label: '原版本' },
  { key: 'toVersion', label: '目标版本' },
  { key: 'result', label: '升级结果' },
  { key: 'failReason', label: '失败原因', formatter: (row: UpgradeRecord) => (row.failReason ? failReasonLabel(row.failReason) : '-') },
  { key: 'duration', label: '耗时(秒)' },
  { key: 'startedAt', label: '开始时间', formatter: (row: UpgradeRecord) => formatDateTime(row.startedAt) },
  { key: 'finishedAt', label: '完成时间', formatter: (row: UpgradeRecord) => formatDateTime(row.finishedAt) }
]
</script>

<style scoped lang="scss">
.version-change {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
}
</style>
