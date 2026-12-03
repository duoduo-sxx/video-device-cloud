<template>
  <div class="page-container">
    <AppPageHeader title="系统版本库" subtitle="维护各终端平台的操作系统版本基线，作为兼容性矩阵的列维度与测试基线">
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="版本号 / 版本代号"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="系统平台">
        <el-select v-model="searchForm.platform" multiple collapse-tags placeholder="全部平台" clearable style="width: 220px">
          <el-option v-for="p in OS_PLATFORM" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="维护状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 190px">
          <el-option label="维护中" value="ACTIVE" />
          <el-option label="已停止维护" value="DEPRECATED" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          :default-sort="{ prop: 'releaseDate', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个系统版本</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '系统版本库')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="platform" label="系统平台" width="130" fixed="left">
            <template #default="{ row }">
              <AppStatusTag dict="os_platform" :value="row.platform" dot />
            </template>
          </el-table-column>
          <el-table-column prop="version" label="版本号" width="150">
            <template #default="{ row }"><span class="mono">{{ row.version }}</span></template>
          </el-table-column>
          <el-table-column prop="codeName" label="版本代号" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'text-secondary': !row.codeName }">{{ row.codeName || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="releaseDate" label="发布日期" width="130" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.releaseDate }}</span></template>
          </el-table-column>
          <el-table-column prop="marketShare" label="市场占有率" width="150" sortable="custom">
            <template #default="{ row }">
              <div class="share-cell">
                <el-progress :percentage="Math.min(100, row.marketShare)" :stroke-width="6" :show-text="false" />
                <span class="tnum">{{ row.marketShare }}%</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="维护状态" width="130">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'info'">
                {{ row.status === 'ACTIVE' ? '维护中' : '已停止维护' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="关联兼容记录" width="130" align="right">
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="goRecords(row)">
                <span class="tnum">{{ recordCount(row) }}</span>
              </el-link>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="160" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-button link type="primary" size="small" @click="toggleStatus(row)">
                {{ row.status === 'ACTIVE' ? '停止维护' : '恢复维护' }}
              </el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">平台版本数量</span>
            <span class="text-secondary">{{ list.length ? '当前页统计' : '暂无数据' }}</span>
          </div>
          <AppChart :option="platformBarOption" :height="240" :empty="!list.length" />
        </div>
        <div class="app-card">
          <div class="app-card__header"><span class="title">维护状态占比</span></div>
          <AppChart :option="statusPieOption" :height="220" :empty="!list.length" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      title="编辑系统版本"
      :confirm-loading="submitting"
      width="560px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-form-item label="系统平台">
          <el-input :model-value="platformLabel(form.platform)" disabled />
        </el-form-item>
        <el-form-item label="版本号" prop="version">
          <el-input v-model="form.version" placeholder="如 16.0" />
        </el-form-item>
        <el-form-item label="版本代号" prop="codeName">
          <el-input v-model="form.codeName" placeholder="如 Android 16" />
        </el-form-item>
        <el-form-item label="发布日期" prop="releaseDate">
          <el-date-picker v-model="form.releaseDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="市场占有率" prop="marketShare">
          <el-input-number v-model="form.marketShare" :min="0" :max="100" :step="0.5" :precision="1" style="width: 180px" />
          <span class="text-secondary" style="margin-left: 8px">%</span>
        </el-form-item>
        <el-form-item label="维护状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio value="ACTIVE">维护中</el-radio>
            <el-radio value="DEPRECATED">已停止维护</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { terminalApi, compatApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { OS_PLATFORM, dictLabel } from '@/types/enums'
import { required } from '@/utils/validate'
import type { OsVersion } from '@/types/models'

defineOptions({ name: 'OsVersion' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  platform: [] as string[],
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
  exportData
} = useTable<OsVersion>({
  fetcher: (params) => terminalApi.osVersions(params),
  initialQuery: { keyword: '', platform: [], status: [] },
  defaultSort: { field: 'releaseDate', order: 'desc' },
  defaultPageSize: 20
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', platform: [], status: [] })
  reset()
}

// ---------------- 统计 ----------------
/** 各系统版本被兼容性记录引用的次数 */
const usageCount = ref<Record<string, number>>({})

const metrics = computed(() => {
  const active = list.value.filter((o) => o.status === 'ACTIVE').length
  const platforms = new Set(list.value.map((o) => o.platform)).size
  const latest = list.value.reduce<string>((acc, o) => (o.releaseDate > acc ? o.releaseDate : acc), '')
  return [
    { label: '系统版本总数', value: total.value, icon: 'Platform', color: 'var(--color-primary)', suffix: '个' },
    { label: '覆盖系统平台', value: platforms, icon: 'Monitor', color: 'var(--color-info, #0EA5E9)', suffix: '个' },
    { label: '维护中版本', value: active, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '个' },
    { label: '最新发布日期', value: latest || '—', icon: 'Calendar', color: 'var(--color-warning)', suffix: '' }
  ]
})

function recordCount(row: unknown): number {
  const o = row as OsVersion
  return usageCount.value[o.version] ?? 0
}

/** 用兼容性记录构建 系统版本号 → 引用数量 映射（拉取全量） */
async function loadUsage(): Promise<void> {
  const res = await compatApi.records({ page: 1, pageSize: 5000 })
  const map: Record<string, number> = {}
  res.list.forEach((r) => {
    map[r.osVersion] = (map[r.osVersion] || 0) + 1
  })
  usageCount.value = map
}

function platformLabel(code: string): string {
  return dictLabel(OS_PLATFORM, code)
}

// ---------------- 图表 ----------------
const PLATFORM_COLOR: Record<string, string> = {
  ANDROID: '#16A34A',
  IOS: '#334155',
  HARMONYOS: '#2563EB',
  WINDOWS: '#0EA5E9',
  MACOS: '#64748B',
  LINUX: '#F59E0B',
  RTOS: '#8B5CF6'
}

const platformBarOption = computed(() => {
  const grouped: Record<string, number> = {}
  list.value.forEach((o) => {
    grouped[o.platform] = (grouped[o.platform] || 0) + 1
  })
  const entries = Object.entries(grouped).sort((a, b) => b[1] - a[1])
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个版本' },
    grid: { left: 8, right: 28, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', inverse: true, data: entries.map(([p]) => platformLabel(p)) },
    series: [
      {
        type: 'bar',
        barMaxWidth: 14,
        label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
        data: entries.map(([p, v]) => ({
          value: v,
          itemStyle: { color: PLATFORM_COLOR[p] || 'var(--color-primary)', borderRadius: [0, 4, 4, 0] }
        }))
      }
    ]
  }
})

const statusPieOption = computed(() => {
  const active = list.value.filter((o) => o.status === 'ACTIVE').length
  const deprecated = list.value.length - active
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['48%', '72%'],
        center: ['50%', '44%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data: [
          { name: '维护中', value: active, itemStyle: { color: '#16A34A' } },
          { name: '已停止维护', value: deprecated, itemStyle: { color: '#94A3B8' } }
        ]
      }
    ]
  }
})

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  platform: '',
  version: '',
  codeName: '',
  releaseDate: '',
  marketShare: 0,
  status: 'ACTIVE' as 'ACTIVE' | 'DEPRECATED'
})

const rules: FormRules = {
  version: [required('版本号')],
  releaseDate: [required('发布日期')],
  status: [required('维护状态', 'change')]
}

function openDialog(row: unknown): void {
  const o = row as OsVersion
  Object.assign(form, {
    id: o.id,
    platform: o.platform,
    version: o.version,
    codeName: o.codeName || '',
    releaseDate: o.releaseDate,
    marketShare: o.marketShare,
    status: o.status
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await terminalApi.updateOsVersion(form.id, { ...form })
    ElMessage.success('系统版本已更新')
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row: unknown): Promise<void> {
  const o = row as OsVersion
  const next = o.status === 'ACTIVE' ? 'DEPRECATED' : 'ACTIVE'
  await terminalApi.updateOsVersion(o.id, { status: next })
  ElMessage.success(next === 'ACTIVE' ? '已恢复维护' : '已标记为停止维护')
  load()
}

function goRecords(row: unknown): void {
  const o = row as OsVersion
  router.push({ path: '/terminal/record', query: { osVersion: o.version } })
}

const EXPORT_COLUMNS = [
  { key: 'platform', label: '系统平台', formatter: (row: OsVersion) => platformLabel(row.platform) },
  { key: 'version', label: '版本号' },
  { key: 'codeName', label: '版本代号' },
  { key: 'releaseDate', label: '发布日期' },
  { key: 'marketShare', label: '市场占有率(%)' },
  {
    key: 'status',
    label: '维护状态',
    formatter: (row: OsVersion) => (row.status === 'ACTIVE' ? '维护中' : '已停止维护')
  }
]

onMounted(loadUsage)
</script>

<style scoped lang="scss">
.share-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  :deep(.el-progress) {
    width: 90px;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12.5px;
}
</style>
