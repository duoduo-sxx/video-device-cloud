<template>
  <div class="page-container">
    <AppPageHeader title="登录日志" subtitle="审计账号登录行为，识别异地登录、暴力破解与异常访问风险">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData(EXPORT_COLUMNS, '登录日志')">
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
              placeholder="账号 / IP / 归属地"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item label="登录结果">
            <el-select v-model="searchForm.result" multiple collapse-tags placeholder="全部结果" clearable style="width: 180px">
              <el-option label="成功" value="SUCCESS" />
              <el-option label="失败" value="FAIL" />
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
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 条登录记录</span>
          </template>

          <el-table-column prop="createdAt" label="登录时间" width="170" fixed="left" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.createdAt }}</span></template>
          </el-table-column>
          <el-table-column prop="username" label="登录账号" width="140">
            <template #default="{ row }"><span class="mono">{{ row.username }}</span></template>
          </el-table-column>
          <el-table-column prop="ip" label="来源 IP" width="140">
            <template #default="{ row }">
              <span class="mono">{{ row.ip }}</span>
              <el-tag v-if="isRisky(row)" size="small" type="warning" effect="plain" class="ml">异地</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="location" label="归属地" width="140" show-overflow-tooltip />
          <el-table-column prop="browser" label="浏览器" width="130" show-overflow-tooltip />
          <el-table-column prop="os" label="操作系统" width="130" show-overflow-tooltip />
          <el-table-column prop="result" label="结果" width="100">
            <template #default="{ row }">
              <el-tag :type="row.result === 'SUCCESS' ? 'success' : 'danger'" size="small" effect="light">
                {{ row.result === 'SUCCESS' ? '成功' : '失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="message" label="说明" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'text-danger': row.result === 'FAIL' }">{{ row.message || '—' }}</span>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 7 天登录趋势</span>
            <span class="text-secondary">成功（柱）与失败（线）</span>
          </div>
          <AppChart :option="trendOption" :height="270" :empty="!allLogs.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">登录结果占比</span>
            <span class="text-secondary">失败率监控</span>
          </div>
          <AppChart :option="resultOption" :height="230" :empty="!resultDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">客户端分布</span>
            <span class="text-secondary">按浏览器</span>
          </div>
          <AppChart :option="browserOption" :height="250" :empty="!browserDist.length" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import type { LoginLog } from '@/types/models'

defineOptions({ name: 'SysLoginLog' })

const searchForm = reactive({
  keyword: '',
  result: [] as string[],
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
} = useTable<LoginLog>({
  fetcher: (params) => systemApi.loginLogs(params),
  initialQuery: { keyword: '', result: [], dateRange: undefined },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, {
    keyword: searchForm.keyword,
    result: searchForm.result,
    dateRange: searchForm.dateRange.length === 2 ? searchForm.dateRange.join(',') : undefined,
    page: 1
  })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', result: [], dateRange: [] })
  reset()
}

// ---------------- 统计与图表 ----------------
const allLogs = ref<LoginLog[]>([])

const today = new Date().toISOString().slice(0, 10)

const resultDist = computed(() => {
  const success = allLogs.value.filter((l) => l.result === 'SUCCESS').length
  const fail = allLogs.value.length - success
  return [
    { name: '成功', value: success },
    { name: '失败', value: fail }
  ].filter((i) => i.value > 0)
})

const browserDist = computed(() => {
  const map: Record<string, number> = {}
  allLogs.value.forEach((l) => {
    map[l.browser] = (map[l.browser] || 0) + 1
  })
  return Object.entries(map)
    .map(([browser, value]) => ({ browser, value }))
    .sort((a, b) => b.value - a.value)
})

const trendData = computed(() => {
  const days: { day: string; success: number; fail: number }[] = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const dayLogs = allLogs.value.filter((l) => l.createdAt.startsWith(key))
    days.push({
      day: key.slice(5),
      success: dayLogs.filter((l) => l.result === 'SUCCESS').length,
      fail: dayLogs.filter((l) => l.result === 'FAIL').length
    })
  }
  return days
})

const metrics = computed(() => {
  const all = allLogs.value
  const fail = all.filter((l) => l.result === 'FAIL').length
  const accounts = new Set(all.map((l) => l.username)).size
  return [
    { label: '登录次数', value: all.length, icon: 'Key', color: 'var(--color-primary)', suffix: '次', decimals: 0, tip: '当前可检索的登录记录' },
    { label: '今日登录', value: all.filter((l) => l.createdAt.startsWith(today)).length, icon: 'Clock', color: '#0EA5E9', suffix: '次', decimals: 0, tip: '今天发生的登录尝试' },
    { label: '失败次数', value: fail, icon: 'Warning', color: 'var(--color-danger)', suffix: '次', decimals: 0, tip: '密码错误 / 账号锁定等' },
    { label: '独立账号', value: accounts, icon: 'UserFilled', color: 'var(--color-success)', suffix: '个', decimals: 0, tip: '出现过登录行为的账号数' }
  ]
})

const trendOption = computed(() => ({
  grid: { left: 8, right: 40, top: 36, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: { type: 'category', data: trendData.value.map((t) => t.day) },
  yAxis: [
    { type: 'value', name: '成功', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: '失败', nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '成功',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#16A34A' },
      data: trendData.value.map((t) => t.success)
    },
    {
      name: '失败',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 5,
      lineStyle: { width: 2.5, color: '#DC2626' },
      itemStyle: { color: '#DC2626' },
      data: trendData.value.map((t) => t.fail)
    }
  ]
}))

const resultOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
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

const browserOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 10 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['40%', '64%'],
      center: ['50%', '40%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: browserDist.value.map((b) => ({ name: b.browser, value: b.value }))
    }
  ]
}))

async function loadStat(): Promise<void> {
  const res = await systemApi.loginLogs({ page: 1, pageSize: 600 })
  allLogs.value = res.list
}

function reloadAll(): void {
  load()
  loadStat()
}

// ---------------- 风险识别 ----------------
function isRisky(row: unknown): boolean {
  const l = row as LoginLog
  return l.result === 'FAIL' && ['俄罗斯', '美国', '新加坡', '荷兰'].some((c) => l.location.includes(c))
}

const EXPORT_COLUMNS = [
  { key: 'createdAt', label: '登录时间' },
  { key: 'username', label: '登录账号' },
  { key: 'ip', label: '来源 IP' },
  { key: 'location', label: '归属地' },
  { key: 'browser', label: '浏览器' },
  { key: 'os', label: '操作系统' },
  { key: 'result', label: '结果', formatter: (r: LoginLog) => (r.result === 'SUCCESS' ? '成功' : '失败') },
  { key: 'message', label: '说明' }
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
.ml {
  margin-left: 6px;
}
.text-danger {
  color: var(--color-danger);
}
</style>
