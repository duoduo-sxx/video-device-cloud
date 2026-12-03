<template>
  <div class="page-container">
    <AppPageHeader title="操作日志" subtitle="记录所有关键业务操作，用于问题追溯、合规审计与异常行为排查">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData(EXPORT_COLUMNS, '操作日志')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard
          :label="m.label"
          :value="m.value"
          :icon="m.icon"
          :color="m.color"
          :suffix="m.suffix"
          :decimals="m.decimals"
          :tip="m.tip"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
        <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="关键词">
            <el-input
              v-model="searchForm.keyword"
              placeholder="操作人 / 动作 / 模块 / 接口"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item label="业务模块">
            <el-select v-model="searchForm.module" multiple collapse-tags placeholder="全部模块" clearable style="width: 220px">
              <el-option v-for="m in MODULES" :key="m" :label="m" :value="m" />
            </el-select>
          </el-form-item>
          <el-form-item label="操作结果">
            <el-select v-model="searchForm.result" multiple collapse-tags placeholder="全部结果" clearable style="width: 180px">
              <el-option label="成功" value="SUCCESS" />
              <el-option label="失败" value="FAIL" />
            </el-select>
          </el-form-item>
          <el-form-item label="操作人">
            <el-select v-model="searchForm.operatorId" filterable clearable placeholder="全部操作人" style="width: 200px">
              <el-option v-for="u in operatorOptions" :key="u.id" :label="`${u.label}（${u.deptName}）`" :value="u.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="时间范围">
            <el-date-picker
              v-model="searchForm.dateRange"
              type="daterange"
              unlink-panels
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              style="width: 260px"
            />
          </el-form-item>
        </AppSearchBar>

        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          :default-sort="{ prop: 'createdAt', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条日志</span>
          </template>

          <el-table-column prop="createdAt" label="操作时间" width="165" fixed="left" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.createdAt }}</span></template>
          </el-table-column>
          <el-table-column prop="operatorName" label="操作人" width="120">
            <template #default="{ row }">{{ row.operatorName }}</template>
          </el-table-column>
          <el-table-column prop="module" label="业务模块" width="130">
            <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.module }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="action" label="操作动作" min-width="160" show-overflow-tooltip />
          <el-table-column prop="method" label="方法" width="95">
            <template #default="{ row }">
              <el-tag :type="METHOD_TYPE[row.method] || 'info'" size="small" effect="light" class="mono">
                {{ row.method }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="url" label="接口地址" min-width="180" show-overflow-tooltip>
            <template #default="{ row }"><span class="mono">{{ row.url }}</span></template>
          </el-table-column>
          <el-table-column prop="result" label="结果" width="95">
            <template #default="{ row }">
              <el-tag :type="row.result === 'SUCCESS' ? 'success' : 'danger'" size="small" effect="light">
                {{ row.result === 'SUCCESS' ? '成功' : '失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="duration" label="耗时" width="100" align="right" sortable="custom">
            <template #default="{ row }">
              <span class="tnum" :style="{ color: row.duration > 800 ? 'var(--color-warning)' : 'var(--text-regular)' }">
                {{ row.duration }} ms
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="ip" label="来源 IP" width="135">
            <template #default="{ row }"><span class="tnum mono">{{ row.ip }}</span></template>
          </el-table-column>
          <el-table-column prop="location" label="归属地" width="120" show-overflow-tooltip />

          <el-table-column label="操作" width="90" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">模块操作分布</span>
            <span class="text-secondary">按日志量</span>
          </div>
          <AppChart :option="moduleOption" :height="300" :empty="!moduleDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">操作结果占比</span>
            <span class="text-secondary">成功率监控</span>
          </div>
          <AppChart :option="resultOption" :height="230" :empty="!resultDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">活跃操作人 TOP8</span>
            <span class="text-secondary">按日志量</span>
          </div>
          <AppChart :option="operatorOption" :height="280" :empty="!operatorDist.length" />
        </div>
      </el-col>
    </el-row>

    <el-drawer v-model="detailVisible" title="日志详情" size="560px" destroy-on-close>
      <template v-if="current">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="日志编号" :span="2"><span class="mono">{{ current.id }}</span></el-descriptions-item>
          <el-descriptions-item label="操作人">{{ current.operatorName }}</el-descriptions-item>
          <el-descriptions-item label="操作时间">{{ current.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="业务模块">{{ current.module }}</el-descriptions-item>
          <el-descriptions-item label="操作动作">{{ current.action }}</el-descriptions-item>
          <el-descriptions-item label="请求方法">
            <el-tag :type="METHOD_TYPE[current.method] || 'info'" size="small" effect="light">{{ current.method }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="耗时">
            <span class="tnum">{{ current.duration }} ms</span>
          </el-descriptions-item>
          <el-descriptions-item label="来源 IP"><span class="mono">{{ current.ip }}</span></el-descriptions-item>
          <el-descriptions-item label="归属地">{{ current.location }}</el-descriptions-item>
          <el-descriptions-item label="执行结果" :span="2">
            <el-tag :type="current.result === 'SUCCESS' ? 'success' : 'danger'" size="small" effect="light">
              {{ current.result === 'SUCCESS' ? '成功' : '失败' }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <div class="drawer-block">
          <div class="drawer-block__title">接口地址</div>
          <div class="code-box mono">{{ current.url }}</div>
        </div>

        <div class="drawer-block">
          <div class="drawer-block__title">请求参数</div>
          <pre class="code-box mono">{{ prettyParams }}</pre>
        </div>

        <el-alert
          v-if="current.result === 'FAIL'"
          type="error"
          :closable="false"
          show-icon
          title="该操作未成功执行，建议结合接口日志与操作时间点进一步排查。"
        />
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import type { OperationLog } from '@/types/models'

defineOptions({ name: 'SysLog' })

const MODULES = [
  '设备管理', '固件管理', 'OTA 管理', '兼容性管理',
  '测试管理', '工单管理', '知识库', '系统管理'
]

const METHOD_TYPE: Record<string, 'success' | 'primary' | 'warning' | 'danger' | 'info'> = {
  GET: 'info',
  POST: 'success',
  PUT: 'warning',
  DELETE: 'danger'
}

const searchForm = reactive({
  keyword: '',
  module: [] as string[],
  result: [] as string[],
  operatorId: '',
  dateRange: [] as string[]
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
} = useTable<OperationLog>({
  fetcher: (params) => systemApi.operationLogs(params),
  initialQuery: { keyword: '', module: [], result: [], operatorId: '', dateRange: undefined },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function buildRange(): string | undefined {
  return searchForm.dateRange.length === 2 ? searchForm.dateRange.join(',') : undefined
}

function handleSearch(): void {
  Object.assign(query, {
    keyword: searchForm.keyword,
    module: searchForm.module,
    result: searchForm.result,
    operatorId: searchForm.operatorId,
    dateRange: buildRange(),
    page: 1
  })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', module: [], result: [], operatorId: '', dateRange: [] })
  reset()
}

// ---------------- 统计与图表 ----------------
const allLogs = ref<OperationLog[]>([])
const operatorOptions = ref<{ id: string; label: string; deptName: string }[]>([])
const stats = ref<Record<string, number>>({})

const moduleDist = computed(() => {
  const map: Record<string, number> = {}
  allLogs.value.forEach((l) => {
    map[l.module] = (map[l.module] || 0) + 1
  })
  return Object.entries(map)
    .map(([module, value]) => ({ module, value }))
    .sort((a, b) => b.value - a.value)
})

const resultDist = computed(() => {
  const success = allLogs.value.filter((l) => l.result === 'SUCCESS').length
  const fail = allLogs.value.length - success
  return [
    { name: '成功', value: success },
    { name: '失败', value: fail }
  ].filter((i) => i.value > 0)
})

const operatorDist = computed(() => {
  const map: Record<string, number> = {}
  allLogs.value.forEach((l) => {
    map[l.operatorName] = (map[l.operatorName] || 0) + 1
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
})

const metrics = computed(() => {
  const all = allLogs.value
  const fail = all.filter((l) => l.result === 'FAIL').length
  const modules = new Set(all.map((l) => l.module)).size
  return [
    { label: '日志总量', value: all.length, icon: 'Document', color: 'var(--color-primary)', suffix: '条', decimals: 0, tip: '当前可检索的日志总数' },
    { label: '今日操作', value: Number(stats.value.operationToday || 0), icon: 'Clock', color: '#0EA5E9', suffix: '次', decimals: 0, tip: '今天产生的操作日志' },
    { label: '失败操作', value: fail, icon: 'CircleClose', color: 'var(--color-danger)', suffix: '次', decimals: 0, tip: '执行结果为失败的日志' },
    { label: '涉及模块', value: modules, icon: 'Grid', color: 'var(--color-success)', suffix: '个', decimals: 0, tip: '日志覆盖的业务模块数' }
  ]
})

const moduleOption = computed(() => {
  const list = [...moduleDist.value].reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条' },
    xAxis: { type: 'value', name: '日志量', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((m) => m.module), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#2563EB' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((m) => m.value)
      }
    ]
  }
})

const resultOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['0%', '64%'],
      center: ['50%', '40%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: resultDist.value.map((r) => ({
        name: r.name,
        value: r.value,
        itemStyle: { color: r.name === '成功' ? '#16A34A' : '#DC2626' }
      }))
    }
  ]
}))

const operatorOption = computed(() => {
  const list = [...operatorDist.value].reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 条' },
    xAxis: { type: 'value', name: '日志量', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((o) => o.name), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 12,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#8B5CF6' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((o) => o.value)
      }
    ]
  }
})

async function loadStat(): Promise<void> {
  const [all, users, stat] = await Promise.all([
    systemApi.operationLogs({ page: 1, pageSize: 600 }),
    systemApi.userOptions(),
    systemApi.statistics()
  ])
  allLogs.value = all.list
  operatorOptions.value = users.map((u) => ({ id: u.id, label: u.label, deptName: u.deptName }))
  stats.value = stat as unknown as Record<string, number>
}

function reloadAll(): void {
  load()
  loadStat()
}

// ---------------- 详情 ----------------
const detailVisible = ref(false)
const current = ref<OperationLog | null>(null)

const prettyParams = computed(() => {
  const raw = current.value?.params
  if (!raw) return '（无请求参数）'
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
})

function openDetail(row: unknown): void {
  current.value = row as OperationLog
  detailVisible.value = true
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '日志编号' },
  { key: 'createdAt', label: '操作时间' },
  { key: 'operatorName', label: '操作人' },
  { key: 'module', label: '业务模块' },
  { key: 'action', label: '操作动作' },
  { key: 'method', label: '请求方法' },
  { key: 'url', label: '接口地址' },
  { key: 'params', label: '请求参数' },
  { key: 'result', label: '结果', formatter: (r: OperationLog) => (r.result === 'SUCCESS' ? '成功' : '失败') },
  { key: 'duration', label: '耗时(ms)' },
  { key: 'ip', label: '来源 IP' },
  { key: 'location', label: '归属地' }
]

onMounted(() => {
  loadStat()
})
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11.5px;
}
.drawer-block {
  margin-top: 18px;

  &__title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 8px;
  }
}
.code-box {
  background: var(--bg-hover);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-regular);
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
  max-height: 280px;
  overflow: auto;
}
</style>
