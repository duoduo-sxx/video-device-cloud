<template>
  <div class="page-container">
    <AppPageHeader title="客户管理" subtitle="维护客户档案、服务等级与合约周期，识别到期风险与设备规模分布">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'customer:list:manage'" type="primary" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建客户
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
          placeholder="客户名称 / 编号 / 联系人 / 合同号"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="客户等级">
        <el-select v-model="searchForm.level" multiple collapse-tags placeholder="全部等级" clearable style="width: 210px">
          <el-option v-for="l in CUSTOMER_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属行业">
        <el-select v-model="searchForm.industry" multiple collapse-tags placeholder="全部行业" clearable style="width: 240px">
          <el-option v-for="i in INDUSTRY" :key="i.value" :label="i.label" :value="i.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所在区域">
        <el-select v-model="searchForm.region" multiple collapse-tags placeholder="全部区域" clearable style="width: 220px">
          <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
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
          :default-sort="{ prop: 'deviceCount', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 家客户</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '客户清单')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="id" label="客户编号" width="110" fixed="left">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="name" label="客户名称" min-width="240" show-overflow-tooltip>
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="goDetail(row)">{{ row.name }}</el-link>
              <div class="sub">
                <span>{{ row.contactName }}</span>
                <span class="sep">·</span>
                <span class="tnum">{{ row.contactPhone }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="level" label="等级" width="120">
            <template #default="{ row }"><AppStatusTag dict="customer_level" :value="row.level" /></template>
          </el-table-column>
          <el-table-column prop="industry" label="行业" width="130">
            <template #default="{ row }"><AppStatusTag dict="industry" :value="row.industry" /></template>
          </el-table-column>
          <el-table-column prop="region" label="区域" width="110" show-overflow-tooltip />
          <el-table-column prop="deviceCount" label="设备数" width="110" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum strong">{{ row.deviceCount }}</span></template>
          </el-table-column>
          <el-table-column prop="contractNo" label="合同编号" width="150">
            <template #default="{ row }"><span class="mono">{{ row.contractNo }}</span></template>
          </el-table-column>
          <el-table-column prop="serviceEndAt" label="服务到期" width="170" sortable="custom">
            <template #default="{ row }">
              <div class="expire">
                <span class="tnum">{{ row.serviceEndAt }}</span>
                <el-tag :type="expireTagType(row)" size="small" effect="light">
                  {{ expireText(row) }}
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="managerName" label="客户经理" width="110" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.managerName">{{ row.managerName }}</span>
              <span v-else class="text-secondary">未分配</span>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="170" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="goDetail(row)">详情</el-button>
              <el-button v-permission="'customer:list:manage'" link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-button v-permission="'customer:list:manage'" link type="danger" size="small" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">客户等级分布</span>
            <span class="text-secondary">按服务等级</span>
          </div>
          <AppChart :option="levelOption" :height="240" :empty="!byLevel.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">行业分布 TOP8</span>
            <span class="text-secondary">客户数量</span>
          </div>
          <AppChart :option="industryOption" :height="280" :empty="!byIndustry.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">合约到期预警</span>
            <span class="text-secondary">90 天内</span>
          </div>
          <div v-if="expiringList.length" class="expire-list">
            <div v-for="c in expiringList" :key="c.id" class="expire-item" @click="goDetail(c)">
              <div class="expire-item__body">
                <div class="expire-item__name">{{ c.name }}</div>
                <div class="expire-item__meta">
                  <AppStatusTag dict="customer_level" :value="c.level" />
                  <span class="tnum">{{ c.serviceEndAt }}</span>
                </div>
              </div>
              <el-tag :type="expireTagType(c)" size="small">{{ expireText(c) }}</el-tag>
            </div>
          </div>
          <AppEmpty v-else description="暂无即将到期合约" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑客户' : '新建客户'"
      :confirm-loading="submitting"
      width="820px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="16">
            <el-form-item label="客户名称" prop="name">
              <el-input v-model="form.name" placeholder="如：深圳市某某科技有限公司" maxlength="60" show-word-limit />
            </el-form-item>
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
            <el-form-item label="所在区域" prop="region">
              <el-select v-model="form.region" filterable allow-create default-first-option style="width: 100%" placeholder="选择或输入城市">
                <el-option v-for="r in regionOptions" :key="r" :label="r" :value="r" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="合同编号" prop="contractNo">
              <el-input v-model="form.contractNo" placeholder="如：HT-2026-0231" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="联系人" prop="contactName">
              <el-input v-model="form.contactName" placeholder="客户侧对接人" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="联系电话" prop="contactPhone">
              <el-input v-model="form.contactPhone" placeholder="11 位手机号" maxlength="11" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="联系邮箱" prop="contactEmail">
              <el-input v-model="form.contactEmail" placeholder="用于发送服务报告" />
            </el-form-item>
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
            <el-form-item label="通讯地址">
              <el-input v-model="form.address" placeholder="省 / 市 / 区 + 详细地址" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="120" show-word-limit placeholder="服务偏好、历史问题等" />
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
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { customerApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { CUSTOMER_LEVEL, INDUSTRY, dictLabel } from '@/types/enums'
import { required, requiredSelect, phoneRule, emailRule } from '@/utils/validate'
import type { Customer } from '@/types/models'

defineOptions({ name: 'CustomerList' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  level: [] as string[],
  industry: [] as string[],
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
  exportData,
  reloadAfterDelete
} = useTable<Customer>({
  fetcher: (params) => customerApi.page(params),
  initialQuery: { keyword: '', level: [], industry: [], region: [] },
  defaultSort: { field: 'deviceCount', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', level: [], industry: [], region: [] })
  reset()
}

// ---------------- 统计与图表 ----------------
interface StatOverview {
  total: number
  deviceTotal: number
  byLevel: { level: string; value: number }[]
  byIndustry: { industry: string; value: number }[]
  expiringSoon: number
}

const allCustomers = ref<Customer[]>([])
const regionOptions = ref<string[]>([])
const overview = ref<StatOverview>({ total: 0, deviceTotal: 0, byLevel: [], byIndustry: [], expiringSoon: 0 })

const byLevel = computed(() => overview.value.byLevel || [])
const byIndustry = computed(() =>
  [...(overview.value.byIndustry || [])].sort((a, b) => b.value - a.value).slice(0, 8)
)

const metrics = computed(() => {
  const all = allCustomers.value
  const topLevel = all.filter((c) => c.level === 'S' || c.level === 'A').length
  return [
    { label: '客户总数', value: overview.value.total || all.length, icon: 'OfficeBuilding', color: 'var(--color-primary)', suffix: '家', decimals: 0 },
    { label: '管理设备总数', value: overview.value.deviceTotal, icon: 'Cpu', color: '#0EA5E9', suffix: '台', decimals: 0 },
    { label: '重点客户（S/A）', value: topLevel, icon: 'Medal', color: 'var(--color-warning)', suffix: '家', decimals: 0 },
    { label: '90 天内到期', value: overview.value.expiringSoon, icon: 'Warning', color: 'var(--color-danger)', suffix: '家', decimals: 0 }
  ]
})

const levelOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 家 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['46%', '70%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: byLevel.value.map((b) => ({ name: dictLabel(CUSTOMER_LEVEL, b.level), value: b.value }))
    }
  ]
}))

const industryOption = computed(() => ({
  grid: { left: 8, right: 28, top: 12, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 家' },
  xAxis: { type: 'value', splitLine: { show: true } },
  yAxis: {
    type: 'category',
    inverse: true,
    data: byIndustry.value.map((b) => b.industry),
    axisLabel: { fontSize: 11 }
  },
  series: [
    {
      type: 'bar',
      barWidth: 14,
      itemStyle: { borderRadius: [0, 4, 4, 0], color: '#0EA5E9' },
      label: { show: true, position: 'right', fontSize: 11 },
      data: byIndustry.value.map((b) => b.value)
    }
  ]
}))

// ---------------- 合约到期 ----------------
const DAY = 86400000

function daysLeft(row: unknown): number {
  const c = row as Customer
  const end = new Date(`${c.serviceEndAt}T23:59:59`).getTime()
  if (Number.isNaN(end)) return Number.POSITIVE_INFINITY
  return Math.ceil((end - Date.now()) / DAY)
}

function expireText(row: unknown): string {
  const d = daysLeft(row)
  if (!Number.isFinite(d)) return '—'
  if (d < 0) return `已到期 ${Math.abs(d)} 天`
  if (d === 0) return '今日到期'
  return `剩余 ${d} 天`
}

function expireTagType(row: unknown): 'danger' | 'warning' | 'success' {
  const d = daysLeft(row)
  if (d < 0) return 'danger'
  if (d <= 90) return 'warning'
  return 'success'
}

const expiringList = computed(() =>
  allCustomers.value
    .filter((c) => {
      const d = daysLeft(c)
      return Number.isFinite(d) && d <= 90
    })
    .sort((a, b) => daysLeft(a) - daysLeft(b))
    .slice(0, 8)
)

async function loadStat(): Promise<void> {
  const [all, stat, options] = await Promise.all([
    customerApi.page({ page: 1, pageSize: 500 }),
    customerApi.statistics(),
    customerApi.options()
  ])
  allCustomers.value = all.list
  overview.value = stat as unknown as StatOverview
  regionOptions.value = Array.from(new Set(options.map((o) => o.region))).sort()
}

function reloadAll(): void {
  load()
  loadStat()
}

function goDetail(row: unknown): void {
  const c = row as Customer
  router.push({ path: `/partner/customer-detail/${c.id}` })
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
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
  region: [requiredSelect('所在区域')],
  contractNo: [required('合同编号')],
  contactName: [required('联系人')],
  contactPhone: [required('联系电话'), phoneRule],
  contactEmail: [emailRule],
  serviceStartAt: [requiredSelect('服务起始日期')],
  serviceEndAt: [requiredSelect('服务到期日期')]
}

function openDialog(row?: unknown): void {
  const c = row as Customer | undefined
  Object.assign(form, {
    id: c?.id || '',
    name: c?.name || '',
    level: c?.level || 'B',
    industry: c?.industry || '智慧城市',
    region: c?.region || '',
    contractNo: c?.contractNo || '',
    contactName: c?.contactName || '',
    contactPhone: c?.contactPhone || '',
    contactEmail: c?.contactEmail || '',
    serviceStartAt: c?.serviceStartAt || '',
    serviceEndAt: c?.serviceEndAt || '',
    address: c?.address || '',
    remark: c?.remark || ''
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.serviceStartAt && form.serviceEndAt && form.serviceStartAt > form.serviceEndAt) {
    ElMessage.warning('服务起始日期不能晚于到期日期')
    return
  }
  submitting.value = true
  try {
    if (form.id) {
      await customerApi.update(form.id, { ...form })
      ElMessage.success('客户信息已更新')
    } else {
      await customerApi.create({ ...form })
      ElMessage.success('客户已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const c = row as Customer
  await ElMessageBox.confirm(
    `确认删除客户「${c.name}」？该客户下的 ${c.deviceCount} 台设备将解除归属关系。`,
    '删除确认',
    { type: 'warning', confirmButtonText: '删除', confirmButtonClass: 'el-button--danger' }
  )
  await customerApi.remove(c.id)
  ElMessage.success('客户已删除')
  reloadAfterDelete()
  loadStat()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '客户编号' },
  { key: 'name', label: '客户名称' },
  { key: 'level', label: '客户等级', formatter: (row: Customer) => dictLabel(CUSTOMER_LEVEL, row.level) },
  { key: 'industry', label: '所属行业' },
  { key: 'region', label: '所在区域' },
  { key: 'deviceCount', label: '设备数量' },
  { key: 'contractNo', label: '合同编号' },
  { key: 'contactName', label: '联系人' },
  { key: 'contactPhone', label: '联系电话' },
  { key: 'contactEmail', label: '联系邮箱' },
  { key: 'serviceStartAt', label: '服务起始' },
  { key: 'serviceEndAt', label: '服务到期' },
  { key: 'managerName', label: '客户经理' },
  { key: 'address', label: '通讯地址' }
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
.strong {
  font-weight: 600;
  color: var(--text-primary);
}
.sub {
  font-size: 11.5px;
  color: var(--text-placeholder);
  margin-top: 3px;
  .sep {
    margin: 0 4px;
  }
}
.expire {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: flex-start;
  font-size: 12px;
}
.expire-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.expire-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;

  &:hover {
    background: var(--bg-hover);
  }
  &__body {
    min-width: 0;
    flex: 1;
  }
  &__name {
    font-size: 12.5px;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: var(--text-placeholder);
    margin-top: 3px;
  }
}
</style>
