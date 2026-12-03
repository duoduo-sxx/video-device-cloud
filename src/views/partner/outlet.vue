<template>
  <div class="page-container">
    <AppPageHeader title="服务网点" subtitle="维护区域服务网点与驻点工程师配置，跟踪网点产能、响应时效与客户满意度">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'outlet:list:manage'" type="primary" @click="openDialog">
          <el-icon><Plus /></el-icon>
          新建网点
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
          placeholder="网点名称 / 区域 / 负责人"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="所在区域">
        <el-select v-model="searchForm.region" multiple collapse-tags placeholder="全部区域" clearable style="width: 260px">
          <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="16">
        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          :default-sort="{ prop: 'monthOrders', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个网点</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '服务网点清单')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="id" label="网点编号" width="105" fixed="left">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="name" label="网点名称" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="openDetail(row)">{{ row.name }}</el-link>
              <div class="sub">{{ row.address }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="region" label="区域" width="110" />
          <el-table-column prop="managerName" label="负责人" width="120">
            <template #default="{ row }">
              <div>{{ row.managerName }}</div>
              <div class="sub tnum">{{ row.managerPhone }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="engineerCount" label="工程师" width="100" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.engineerCount }} 人</span></template>
          </el-table-column>
          <el-table-column prop="monthOrders" label="本月工单" width="115" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum strong">{{ row.monthOrders }}</span></template>
          </el-table-column>
          <el-table-column prop="avgResponseMinutes" label="平均响应" width="115" align="right" sortable="custom">
            <template #default="{ row }">
              <span class="tnum" :style="{ color: responseColor(row.avgResponseMinutes) }">
                {{ formatMinutes(row.avgResponseMinutes) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="avgScore" label="满意度" width="150" sortable="custom">
            <template #default="{ row }">
              <div class="score">
                <el-rate :model-value="row.avgScore" disabled allow-half size="small" />
                <span class="tnum">{{ row.avgScore.toFixed(1) }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="150" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" size="small" @click="goEngineers(row)">查看工程师</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">区域网点分布</span>
            <span class="text-secondary">按城市</span>
          </div>
          <AppChart :option="regionOption" :height="260" :empty="!byRegion.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">响应时效 × 满意度</span>
            <span class="text-secondary">越靠左上越优</span>
          </div>
          <AppChart :option="scatterOption" :height="260" :empty="!allOutlets.length" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">本月工单量排行</span>
        <span class="text-secondary">TOP 10 网点</span>
      </div>
      <AppChart :option="topOption" :height="320" :empty="!topList.length" />
    </div>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" :title="current?.name || '网点详情'" size="620px" destroy-on-close>
      <template v-if="current">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="网点编号"><span class="mono">{{ current.id }}</span></el-descriptions-item>
          <el-descriptions-item label="所在区域">{{ current.region }}</el-descriptions-item>
          <el-descriptions-item label="负责人">{{ current.managerName }}</el-descriptions-item>
          <el-descriptions-item label="联系电话"><span class="tnum">{{ current.managerPhone }}</span></el-descriptions-item>
          <el-descriptions-item label="工程师数量">{{ current.engineerCount }} 人</el-descriptions-item>
          <el-descriptions-item label="本月工单">{{ current.monthOrders }} 单</el-descriptions-item>
          <el-descriptions-item label="平均响应">{{ formatMinutes(current.avgResponseMinutes) }}</el-descriptions-item>
          <el-descriptions-item label="满意度">{{ current.avgScore.toFixed(1) }} / 5.0</el-descriptions-item>
          <el-descriptions-item label="地址" :span="2">{{ current.address }}</el-descriptions-item>
        </el-descriptions>

        <div class="drawer-block">
          <div class="drawer-block__title">
            <span>驻点工程师</span>
            <span class="text-secondary">{{ outletEngineers.length }} 人</span>
          </div>
          <el-table v-loading="engineerLoading" :data="outletEngineers" size="small" border max-height="360">
            <el-table-column prop="name" label="姓名" width="100">
              <template #default="{ row }">
                <el-link type="primary" underline="never" @click="goEngineerDetail(row)">{{ row.name }}</el-link>
              </template>
            </el-table-column>
            <el-table-column prop="level" label="等级" width="110">
              <template #default="{ row }"><AppStatusTag dict="engineer_level" :value="row.level" /></template>
            </el-table-column>
            <el-table-column prop="currentOrders" label="在途" width="80" align="right">
              <template #default="{ row }"><span class="tnum">{{ row.currentOrders }}</span></template>
            </el-table-column>
            <el-table-column prop="totalOrders" label="累计" width="80" align="right">
              <template #default="{ row }"><span class="tnum">{{ row.totalOrders }}</span></template>
            </el-table-column>
            <el-table-column prop="slaRate" label="SLA 达成" width="110" align="right">
              <template #default="{ row }">
                <span class="tnum" :style="{ color: usageColor(row.slaRate) }">{{ row.slaRate.toFixed(1) }}%</span>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="ENGINEER_STATUS_TYPE[row.status] || 'info'" size="small" effect="plain">
                  {{ ENGINEER_STATUS_LABEL[row.status] || row.status }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
          <AppEmpty v-if="!engineerLoading && !outletEngineers.length" description="该网点暂未配置工程师" />
        </div>
      </template>
    </el-drawer>

    <!-- 新建网点 -->
    <AppDialog v-model="dialogVisible" title="新建服务网点" :confirm-loading="submitting" width="620px" @confirm="submit">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="网点名称" prop="name">
              <el-input v-model="form.name" placeholder="如：苏州市服务中心" maxlength="40" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所在区域" prop="region">
              <el-select v-model="form.region" filterable allow-create default-first-option style="width: 100%" placeholder="选择或输入城市">
                <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="负责人" prop="managerName">
              <el-input v-model="form.managerName" placeholder="留空自动生成" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="managerPhone">
              <el-input v-model="form.managerPhone" placeholder="11 位手机号" maxlength="11" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="工程师数量" prop="engineerCount">
              <el-input-number v-model="form.engineerCount" :min="0" :max="60" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="详细地址" prop="address">
              <el-input v-model="form.address" placeholder="省 / 市 / 区 + 详细门牌号" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { outletApi, engineerApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { usageColor } from '@/utils/format'
import { required, requiredSelect, phoneRule } from '@/utils/validate'
import type { Engineer, ServiceOutlet } from '@/types/models'

defineOptions({ name: 'ServiceOutlet' })

const router = useRouter()

const ENGINEER_STATUS_LABEL: Record<string, string> = {
  ACTIVE: '在岗',
  LEAVE: '休假',
  DISABLED: '停用'
}
const ENGINEER_STATUS_TYPE: Record<string, 'success' | 'warning' | 'info'> = {
  ACTIVE: 'success',
  LEAVE: 'warning',
  DISABLED: 'info'
}

const searchForm = reactive({
  keyword: '',
  region: [] as string[]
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
} = useTable<ServiceOutlet>({
  fetcher: (params) => outletApi.page(params),
  initialQuery: { keyword: '', region: [] },
  defaultSort: { field: 'monthOrders', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', region: [] })
  reset()
}

// ---------------- 人性化时长 ----------------
function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes || 0))
  if (m < 60) return `${m} 分钟`
  const h = Math.floor(m / 60)
  const rest = m % 60
  if (h < 24) return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
  const d = Math.floor(h / 24)
  return `${d} 天 ${h % 24} 小时`
}

function responseColor(minutes: number): string {
  if (minutes <= 30) return 'var(--color-success)'
  if (minutes <= 60) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

// ---------------- 统计与图表 ----------------
interface OutletStats {
  total: number
  engineerTotal: number
  byRegion: { region: string; value: number }[]
  avgScore: number
  avgResponse: number
  top: ServiceOutlet[]
}

const stats = ref<OutletStats>({
  total: 0,
  engineerTotal: 0,
  byRegion: [],
  avgScore: 0,
  avgResponse: 0,
  top: []
})
const allOutlets = ref<ServiceOutlet[]>([])

const byRegion = computed(() => stats.value.byRegion || [])
const topList = computed(() => stats.value.top || [])

const regionOptions = computed(() => Array.from(new Set(allOutlets.value.map((o) => o.region))).sort())

const metrics = computed(() => [
  { label: '网点总数', value: stats.value.total, icon: 'Shop', color: 'var(--color-primary)', suffix: '个', decimals: 0 },
  { label: '驻点工程师', value: stats.value.engineerTotal, icon: 'Avatar', color: '#8B5CF6', suffix: '人', decimals: 0 },
  { label: '平均响应时长', value: stats.value.avgResponse, icon: 'Timer', color: 'var(--color-warning)', suffix: '分钟', decimals: 0 },
  { label: '平均满意度', value: stats.value.avgScore, icon: 'Star', color: 'var(--color-success)', suffix: '分', decimals: 2 }
])

const regionOption = computed(() => ({
  grid: { left: 8, right: 20, top: 16, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个网点' },
  xAxis: { type: 'category', data: byRegion.value.map((b) => b.region), axisLabel: { fontSize: 11, interval: 0, rotate: 30 } },
  yAxis: { type: 'value', name: '网点数', nameTextStyle: { fontSize: 11 } },
  series: [
    {
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: byRegion.value.map((b) => b.value)
    }
  ]
}))

const scatterOption = computed(() => ({
  grid: { left: 8, right: 20, top: 20, bottom: 8, containLabel: true },
  tooltip: {
    trigger: 'item',
    formatter: (p: { data: { name: string; value: number[] } }) =>
      `${p.data.name}<br/>平均响应：${p.data.value[0]} 分钟<br/>满意度：${p.data.value[1]} 分`
  },
  xAxis: { type: 'value', name: '响应(分)', nameTextStyle: { fontSize: 11 } },
  yAxis: { type: 'value', name: '满意度', min: 3, max: 5.2, nameTextStyle: { fontSize: 11 } },
  series: [
    {
      type: 'scatter',
      symbolSize: 12,
      itemStyle: { color: '#0EA5E9', opacity: 0.75 },
      data: allOutlets.value.map((o) => ({
        name: o.name,
        value: [Math.round(o.avgResponseMinutes), Number(o.avgScore.toFixed(2))]
      }))
    }
  ]
}))

const topOption = computed(() => ({
  grid: { left: 12, right: 60, top: 16, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 单' },
  xAxis: { type: 'value', name: '本月工单量', nameTextStyle: { fontSize: 11 } },
  yAxis: {
    type: 'category',
    inverse: true,
    data: topList.value.map((o) => o.name),
    axisLabel: { fontSize: 11.5 }
  },
  series: [
    {
      type: 'bar',
      barWidth: 14,
      itemStyle: {
        borderRadius: [0, 4, 4, 0],
        color: (p: { dataIndex: number }) => (p.dataIndex < 3 ? 'var(--color-warning)' : '#2563EB')
      },
      label: { show: true, position: 'right', fontSize: 11 },
      data: topList.value.map((o) => o.monthOrders)
    }
  ]
}))

async function loadStat(): Promise<void> {
  const [stat, pages] = await Promise.all([
    outletApi.statistics(),
    outletApi.page({ page: 1, pageSize: 500 })
  ])
  stats.value = stat as unknown as OutletStats
  allOutlets.value = pages.list
}

function reloadAll(): void {
  load()
  loadStat()
}

// ---------------- 详情抽屉 ----------------
const detailVisible = ref(false)
const current = ref<ServiceOutlet | null>(null)
const outletEngineers = ref<Engineer[]>([])
const engineerLoading = ref(false)

async function openDetail(row: unknown): Promise<void> {
  const o = row as ServiceOutlet
  current.value = o
  detailVisible.value = true
  engineerLoading.value = true
  try {
    const res = await engineerApi.page({ page: 1, pageSize: 200, outletId: [o.id] })
    outletEngineers.value = res.list
  } finally {
    engineerLoading.value = false
  }
}

function goEngineers(row: unknown): void {
  const o = row as ServiceOutlet
  router.push({ path: '/partner/engineer', query: { outletId: o.id } })
}

function goEngineerDetail(row: unknown): void {
  const e = row as Engineer
  router.push({ path: `/partner/engineer-detail/${e.id}` })
}

// ---------------- 新建 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  name: '',
  region: '',
  managerName: '',
  managerPhone: '',
  engineerCount: 3,
  address: ''
})

const rules: FormRules = {
  name: [required('网点名称')],
  region: [requiredSelect('所在区域')],
  managerPhone: [phoneRule],
  address: [required('详细地址')]
}

function openDialog(): void {
  Object.assign(form, { name: '', region: '', managerName: '', managerPhone: '', engineerCount: 3, address: '' })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await outletApi.create({ ...form })
    ElMessage.success('网点已创建')
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '网点编号' },
  { key: 'name', label: '网点名称' },
  { key: 'region', label: '所在区域' },
  { key: 'address', label: '详细地址' },
  { key: 'managerName', label: '负责人' },
  { key: 'managerPhone', label: '联系电话' },
  { key: 'engineerCount', label: '工程师数量' },
  { key: 'monthOrders', label: '本月工单量' },
  { key: 'avgResponseMinutes', label: '平均响应(分钟)' },
  { key: 'avgScore', label: '满意度评分' }
]

onMounted(() => {
  loadStat()
})
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.sub {
  font-size: 11.5px;
  color: var(--text-placeholder);
  margin-top: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.strong {
  font-weight: 600;
  color: var(--text-primary);
}
.score {
  display: flex;
  align-items: center;
  gap: 6px;

  :deep(.el-rate) {
    height: 18px;
  }
  .tnum {
    font-size: 12px;
    color: var(--text-secondary);
  }
}
.drawer-block {
  margin-top: 18px;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 10px;
  }
}
</style>
