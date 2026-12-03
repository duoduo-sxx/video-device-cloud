<template>
  <div class="page-container">
    <AppPageHeader title="工程师管理" subtitle="维护驻点工程师档案、技能认证与派单负载，跟踪产能与 SLA 达成情况">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'engineer:list:manage'" type="primary" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增工程师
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
        />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="姓名 / 工号 / 所属网点"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="工程师等级">
        <el-select v-model="searchForm.level" multiple collapse-tags placeholder="全部等级" clearable style="width: 230px">
          <el-option v-for="l in ENGINEER_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属网点">
        <el-select v-model="searchForm.outletId" multiple collapse-tags filterable placeholder="全部网点" clearable style="width: 220px">
          <el-option v-for="o in outletOptions" :key="o.id" :label="o.name" :value="o.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="在岗状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 200px">
          <el-option v-for="s in ENGINEER_STATUS" :key="s.value" :label="s.label" :value="s.value" />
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
          :default-sort="{ prop: 'totalOrders', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 名工程师</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '工程师清单')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="name" label="姓名" width="130" fixed="left">
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="goDetail(row)">{{ row.name }}</el-link>
              <div class="sub mono">{{ row.employeeNo }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="outletName" label="所属网点" min-width="170" show-overflow-tooltip />
          <el-table-column prop="level" label="等级" width="130">
            <template #default="{ row }"><AppStatusTag dict="engineer_level" :value="row.level" /></template>
          </el-table-column>
          <el-table-column label="技能标签" min-width="200">
            <template #default="{ row }">
              <div class="tag-row">
                <el-tag v-for="t in row.skillTags" :key="t" size="small" effect="plain">{{ t }}</el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="currentOrders" label="当前负载" width="160" sortable="custom">
            <template #default="{ row }">
              <div class="load">
                <el-progress
                  :percentage="loadPercent(row.currentOrders)"
                  :stroke-width="8"
                  :color="loadColor(row.currentOrders)"
                  :show-text="false"
                />
                <span class="tnum">{{ row.currentOrders }} / {{ MAX_LOAD }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="totalOrders" label="累计工单" width="110" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum strong">{{ row.totalOrders }}</span></template>
          </el-table-column>
          <el-table-column prop="slaRate" label="SLA 达成" width="120" align="right" sortable="custom">
            <template #default="{ row }">
              <span class="tnum" :style="{ color: usageColor(row.slaRate) }">{{ row.slaRate.toFixed(1) }}%</span>
            </template>
          </el-table-column>
          <el-table-column prop="avgScore" label="满意度" width="110" align="right" sortable="custom">
            <template #default="{ row }">
              <span class="tnum" :style="{ color: row.avgScore >= 4.5 ? 'var(--color-success)' : 'var(--text-primary)' }">
                {{ row.avgScore.toFixed(1) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="ENGINEER_STATUS_TYPE[row.status] || 'info'" size="small" effect="plain">
                {{ ENGINEER_STATUS_LABEL[row.status] || row.status }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="150" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="goDetail(row)">详情</el-button>
              <el-button v-permission="'engineer:list:manage'" link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">团队等级结构</span>
            <span class="text-secondary">共 {{ stats.total }} 人</span>
          </div>
          <AppChart :option="levelOption" :height="240" :empty="!teamDistribution.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">在岗状态分布</span>
            <span class="text-secondary">按状态</span>
          </div>
          <AppChart :option="statusOption" :height="240" :empty="!statusDistribution.length" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">工程师产能排行</span>
        <span class="text-secondary">TOP 15 · 累计工单量（柱）与 SLA 达成率（线）</span>
      </div>
      <AppChart :option="rankingOption" :height="340" :empty="!ranking.length" />
    </div>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑工程师' : '新增工程师'"
      :confirm-loading="submitting"
      width="680px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="姓名" prop="name">
              <el-input v-model="form.name" placeholder="工程师姓名" maxlength="20" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属网点" prop="outletId">
              <el-select v-model="form.outletId" filterable style="width: 100%" placeholder="选择服务网点">
                <el-option v-for="o in outletOptions" :key="o.id" :label="o.name" :value="o.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="工程师等级" prop="level">
              <el-select v-model="form.level" style="width: 100%">
                <el-option v-for="l in ENGINEER_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="在岗状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="s in ENGINEER_STATUS" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="技能标签">
              <el-select
                v-model="form.skillTags"
                multiple
                filterable
                allow-create
                default-first-option
                placeholder="输入后回车创建技能标签"
                style="width: 100%"
              >
                <el-option v-for="t in SKILL_PRESET" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="资质认证">
              <el-select
                v-model="form.certs"
                multiple
                filterable
                allow-create
                default-first-option
                placeholder="如：厂商认证工程师"
                style="width: 100%"
              >
                <el-option v-for="c in CERT_PRESET" :key="c" :label="c" :value="c" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { engineerApi, outletApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { ENGINEER_LEVEL } from '@/types/enums'
import { usageColor } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { Engineer, ServiceOutlet } from '@/types/models'

defineOptions({ name: 'EngineerList' })

const MAX_LOAD = 10
const SKILL_PRESET = [
  '智能网关', '穿戴设备', '车载终端', '工业采集器', '边缘计算',
  '固件升级', '网络调试', '蓝牙协议', 'Modbus', 'Zigbee'
]
const CERT_PRESET = ['厂商认证工程师', '网络工程师(NP)', '物联网应用工程师', '高级技术支持认证']

const ENGINEER_STATUS = [
  { label: '在岗', value: 'ACTIVE' },
  { label: '休假', value: 'LEAVE' },
  { label: '停用', value: 'DISABLED' }
]
const ENGINEER_STATUS_LABEL: Record<string, string> = { ACTIVE: '在岗', LEAVE: '休假', DISABLED: '停用' }
const ENGINEER_STATUS_TYPE: Record<string, 'success' | 'warning' | 'info'> = {
  ACTIVE: 'success',
  LEAVE: 'warning',
  DISABLED: 'info'
}

const route = useRoute()
const router = useRouter()

const searchForm = reactive({
  keyword: '',
  level: [] as string[],
  outletId: [] as string[],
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
} = useTable<Engineer>({
  fetcher: (params) => engineerApi.page(params),
  initialQuery: { keyword: '', level: [], outletId: [], status: [] },
  defaultSort: { field: 'totalOrders', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', level: [], outletId: [], status: [] })
  reset()
}

// ---------------- 负载 ----------------
function loadPercent(current: number): number {
  return Math.min(100, Math.round((current / MAX_LOAD) * 100))
}

function loadColor(current: number): string {
  return usageColor(loadPercent(current))
}

// ---------------- 统计与图表 ----------------
const allEngineers = ref<Engineer[]>([])
const outletOptions = ref<ServiceOutlet[]>([])
const teamDistribution = ref<{ level: string; value: number }[]>([])
const ranking = ref<
  { id: string; name: string; outletName: string; totalOrders: number; slaRate: number; avgScore: number; level: string }[]
>([])

const statusDistribution = computed(() => {
  const map: Record<string, number> = {}
  allEngineers.value.forEach((e) => {
    map[e.status] = (map[e.status] || 0) + 1
  })
  return Object.entries(map).map(([status, value]) => ({ status, value }))
})

const stats = computed(() => {
  const all = allEngineers.value
  const active = all.filter((e) => e.status === 'ACTIVE').length
  const sla = all.length ? all.reduce((s, e) => s + e.slaRate, 0) / all.length : 0
  const score = all.length ? all.reduce((s, e) => s + e.avgScore, 0) / all.length : 0
  const load = all.reduce((s, e) => s + e.currentOrders, 0)
  return { total: all.length, active, sla, score, load }
})

const metrics = computed(() => [
  { label: '工程师总数', value: stats.value.total, icon: 'Avatar', color: 'var(--color-primary)', suffix: '人', decimals: 0 },
  { label: '当前在岗', value: stats.value.active, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '人', decimals: 0 },
  { label: '在途工单', value: stats.value.load, icon: 'Tickets', color: 'var(--color-warning)', suffix: '单', decimals: 0 },
  { label: '平均 SLA 达成', value: stats.value.sla, icon: 'Odometer', color: '#0EA5E9', suffix: '%', decimals: 1 }
])

const levelOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 人 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['46%', '70%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: teamDistribution.value.map((t) => ({
        name: ENGINEER_LEVEL.find((l) => l.value === t.level)?.label || t.level,
        value: t.value
      }))
    }
  ]
}))

const statusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 人 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['46%', '70%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: statusDistribution.value.map((s) => ({
        name: ENGINEER_STATUS_LABEL[s.status] || s.status,
        value: s.value
      }))
    }
  ]
}))

const rankingOption = computed(() => ({
  grid: { left: 12, right: 56, top: 40, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  legend: { top: 0, textStyle: { fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
  xAxis: {
    type: 'category',
    data: ranking.value.map((r) => r.name),
    axisLabel: { fontSize: 11, interval: 0, rotate: 32 }
  },
  yAxis: [
    { type: 'value', name: '累计工单', nameTextStyle: { fontSize: 11 } },
    { type: 'value', name: 'SLA 达成(%)', min: 70, max: 100, nameTextStyle: { fontSize: 11 } }
  ],
  series: [
    {
      name: '累计工单',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: ranking.value.map((r) => r.totalOrders)
    },
    {
      name: 'SLA 达成率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2.5, color: 'var(--color-warning)' },
      itemStyle: { color: 'var(--color-warning)' },
      data: ranking.value.map((r) => Number(r.slaRate.toFixed(1)))
    }
  ]
}))

async function loadStat(): Promise<void> {
  const [all, outlets, dist, rank] = await Promise.all([
    engineerApi.page({ page: 1, pageSize: 500 }),
    outletApi.page({ page: 1, pageSize: 500 }),
    engineerApi.teamDistribution(),
    engineerApi.ranking()
  ])
  allEngineers.value = all.list
  outletOptions.value = outlets.list
  teamDistribution.value = dist
  ranking.value = rank
}

function reloadAll(): void {
  load()
  loadStat()
}

function goDetail(row: unknown): void {
  const e = row as Engineer
  router.push({ path: `/partner/engineer-detail/${e.id}` })
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  name: '',
  outletId: '',
  level: 'JUNIOR',
  status: 'ACTIVE' as 'ACTIVE' | 'LEAVE' | 'DISABLED',
  skillTags: [] as string[],
  certs: [] as string[]
})

const rules: FormRules = {
  name: [required('工程师姓名')],
  outletId: [requiredSelect('所属网点')],
  level: [requiredSelect('工程师等级')],
  status: [requiredSelect('在岗状态')]
}

function openDialog(row?: unknown): void {
  const e = row as Engineer | undefined
  Object.assign(form, {
    id: e?.id || '',
    name: e?.name || '',
    outletId: e?.outletId || '',
    level: e?.level || 'JUNIOR',
    status: e?.status || 'ACTIVE',
    skillTags: e?.skillTags ? [...e.skillTags] : [],
    certs: e?.certs ? [...e.certs] : []
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const outlet = outletOptions.value.find((o) => o.id === form.outletId)
  const payload = { ...form, outletName: outlet?.name || '' }
  submitting.value = true
  try {
    if (form.id) {
      await engineerApi.update(form.id, payload)
      ElMessage.success('工程师档案已更新')
    } else {
      await engineerApi.create(payload)
      ElMessage.success('工程师已新增')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'name', label: '姓名' },
  { key: 'employeeNo', label: '工号' },
  { key: 'outletName', label: '所属网点' },
  {
    key: 'level',
    label: '工程师等级',
    formatter: (row: Engineer) => ENGINEER_LEVEL.find((l) => l.value === row.level)?.label || row.level
  },
  { key: 'skillTags', label: '技能标签', formatter: (row: Engineer) => row.skillTags.join('/') },
  { key: 'certs', label: '资质认证', formatter: (row: Engineer) => row.certs.join('/') },
  { key: 'currentOrders', label: '当前在途工单' },
  { key: 'totalOrders', label: '累计工单数' },
  { key: 'slaRate', label: 'SLA 达成率(%)' },
  { key: 'avgScore', label: '平均满意度' },
  {
    key: 'status',
    label: '在岗状态',
    formatter: (row: Engineer) => ENGINEER_STATUS_LABEL[row.status] || row.status
  }
]

onMounted(async () => {
  const outletId = route.query.outletId
  if (typeof outletId === 'string' && outletId) {
    searchForm.outletId = [outletId]
    Object.assign(query, { ...searchForm, page: 1 })
    search()
  }
  loadStat()
})
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11.5px;
}
.sub {
  font-size: 11.5px;
  color: var(--text-placeholder);
  margin-top: 3px;
}
.strong {
  font-weight: 600;
  color: var(--text-primary);
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.load {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--text-secondary);
  padding-right: 6px;
}
</style>
