<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader
      :title="engineer?.name || '工程师详情'"
      :subtitle="engineer ? `${engineer.employeeNo} · ${engineer.outletName} · ${levelLabel}` : ''"
    >
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="goWorkorders">
          <el-icon><Tickets /></el-icon>
          工单管理
        </el-button>
        <el-button v-permission="'engineer:list:manage'" type="primary" @click="editVisible = true">
          <el-icon><Edit /></el-icon>
          编辑档案
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="engineer">
      <div class="app-card cover">
        <div class="cover__left">
          <div class="cover__avatar">{{ engineer.name.slice(0, 1) }}</div>
          <div class="cover__info">
            <div class="cover__title">
              <span>{{ engineer.name }}</span>
              <AppStatusTag dict="engineer_level" :value="engineer.level" />
              <el-tag :type="STATUS_TYPE[engineer.status] || 'info'" size="small" effect="dark">
                {{ STATUS_LABEL[engineer.status] || engineer.status }}
              </el-tag>
            </div>
            <div class="cover__meta">
              <span><el-icon><OfficeBuilding /></el-icon>{{ engineer.outletName }}</span>
              <span><el-icon><Postcard /></el-icon>{{ engineer.employeeNo }}</span>
              <span><el-icon><Timer /></el-icon>在途 {{ engineer.currentOrders }} 单</span>
              <span><el-icon><Medal /></el-icon>累计 {{ engineer.totalOrders }} 单</span>
            </div>
            <div class="cover__tags">
              <el-tag v-for="t in engineer.skillTags" :key="t" size="small" effect="plain"># {{ t }}</el-tag>
              <el-tag v-for="c in engineer.certs" :key="c" size="small" type="warning" effect="plain">{{ c }}</el-tag>
            </div>
          </div>
        </div>
        <div class="cover__right">
          <div class="cover__kpi">
            <span class="value tnum" :style="{ color: usageColor(detail.stats.slaRate) }">
              {{ detail.stats.slaRate.toFixed(1) }}%
            </span>
            <span class="label">SLA 达成率</span>
          </div>
          <div class="cover__kpi">
            <span class="value tnum">{{ detail.stats.avgScore ? detail.stats.avgScore.toFixed(2) : '—' }}</span>
            <span class="label">平均满意度</span>
          </div>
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
              <span class="text-secondary">累计 {{ detail.stats.total }} 单，已关闭 {{ detail.stats.closed }} 单</span>
            </div>
            <AppChart :option="trendOption" :height="270" :empty="!detail.trend.length" />
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">负责工单</span>
              <span class="text-secondary">展示最近 {{ detail.workorders.length }} 条</span>
            </div>
            <el-table :data="detail.workorders" size="default" border max-height="440">
              <el-table-column prop="id" label="工单编号" width="170">
                <template #default="{ row }">
                  <el-link type="primary" underline="never" @click="goWorkorder(row)">
                    <span class="mono">{{ row.id }}</span>
                  </el-link>
                </template>
              </el-table-column>
              <el-table-column prop="title" label="工单标题" min-width="230" show-overflow-tooltip />
              <el-table-column prop="customerName" label="客户" min-width="150" show-overflow-tooltip />
              <el-table-column prop="priority" label="优先级" width="100">
                <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="118">
                <template #default="{ row }"><AppStatusTag dict="wo_status" :value="row.status" dot /></template>
              </el-table-column>
              <el-table-column prop="slaState" label="SLA" width="106">
                <template #default="{ row }"><AppStatusTag dict="sla_state" :value="row.slaState" /></template>
              </el-table-column>
              <el-table-column prop="satisfaction" label="评价" width="80" align="center">
                <template #default="{ row }">
                  <span v-if="row.satisfaction" class="tnum score-text">{{ row.satisfaction.toFixed(1) }}</span>
                  <span v-else class="text-secondary">—</span>
                </template>
              </el-table-column>
              <el-table-column prop="createdAt" label="创建时间" width="165" />
            </el-table>
            <AppEmpty v-if="!detail.workorders.length" description="暂未分配工单" />
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">知识贡献</span>
              <span class="text-secondary">{{ detail.knowledge.length }} 篇技术文章</span>
            </div>
            <div v-if="detail.knowledge.length" class="kb-list">
              <div v-for="k in detail.knowledge" :key="k.id" class="kb-item" @click="goKnowledge(k.id)">
                <div class="kb-item__body">
                  <div class="kb-item__title">{{ k.title }}</div>
                  <div class="kb-item__meta">
                    <AppStatusTag dict="kb_category" :value="k.category" />
                    <span class="tnum">{{ formatNumber(k.views) }} 浏览</span>
                    <span class="tnum">{{ k.likes }} 赞</span>
                    <span>更新于 {{ k.updatedAt }}</span>
                  </div>
                </div>
                <el-icon class="kb-item__arrow"><ArrowRight /></el-icon>
              </div>
            </div>
            <AppEmpty v-else description="暂无知识库贡献" />
          </div>
        </el-col>

        <el-col :xs="24" :lg="7">
          <div class="app-card">
            <div class="app-card__header"><span class="title">个人档案</span></div>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="姓名">{{ engineer.name }}</el-descriptions-item>
              <el-descriptions-item label="工号"><span class="mono">{{ engineer.employeeNo }}</span></el-descriptions-item>
              <el-descriptions-item label="所属网点">{{ engineer.outletName }}</el-descriptions-item>
              <el-descriptions-item label="工程师等级">
                <AppStatusTag dict="engineer_level" :value="engineer.level" />
              </el-descriptions-item>
              <el-descriptions-item label="在岗状态">
                <el-tag :type="STATUS_TYPE[engineer.status] || 'info'" size="small" effect="plain">
                  {{ STATUS_LABEL[engineer.status] || engineer.status }}
                </el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="当前在途">{{ engineer.currentOrders }} 单</el-descriptions-item>
              <el-descriptions-item label="累计工单">{{ engineer.totalOrders }} 单</el-descriptions-item>
              <el-descriptions-item label="技能标签">
                <div class="tag-row">
                  <el-tag v-for="t in engineer.skillTags" :key="t" size="small" effect="plain">{{ t }}</el-tag>
                </div>
              </el-descriptions-item>
              <el-descriptions-item label="资质认证">
                <div class="tag-row">
                  <el-tag v-for="c in engineer.certs" :key="c" size="small" type="warning" effect="plain">{{ c }}</el-tag>
                </div>
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">能力画像</span>
              <span class="text-secondary">归一化 0-100</span>
            </div>
            <AppChart :option="radarOption" :height="290" :empty="!engineer" />
          </div>

          <div class="app-card">
            <div class="app-card__header"><span class="title">服务质量</span></div>
            <div class="quality">
              <div class="quality__item">
                <div class="quality__head">
                  <span class="label">SLA 达成率</span>
                  <span class="tnum" :style="{ color: usageColor(detail.stats.slaRate) }">
                    {{ detail.stats.slaRate.toFixed(1) }}%
                  </span>
                </div>
                <el-progress
                  :percentage="Math.round(detail.stats.slaRate)"
                  :stroke-width="8"
                  :color="usageColor(detail.stats.slaRate)"
                  :show-text="false"
                />
              </div>
              <div class="quality__item">
                <div class="quality__head">
                  <span class="label">工单关闭率</span>
                  <span class="tnum" :style="{ color: usageColor(closedRate) }">{{ closedRate }}%</span>
                </div>
                <el-progress :percentage="closedRate" :stroke-width="8" :color="usageColor(closedRate)" :show-text="false" />
              </div>
              <el-descriptions :column="2" border size="small" class="quality__table">
                <el-descriptions-item label="已完成">{{ detail.stats.closed }}</el-descriptions-item>
                <el-descriptions-item label="超时">{{ detail.stats.overdue }}</el-descriptions-item>
                <el-descriptions-item label="总工单">{{ detail.stats.total }}</el-descriptions-item>
                <el-descriptions-item label="在途">{{ engineer.currentOrders }}</el-descriptions-item>
              </el-descriptions>
            </div>
          </div>
        </el-col>
      </el-row>

      <!-- 编辑档案 -->
      <AppDialog v-model="editVisible" title="编辑工程师档案" :confirm-loading="submitting" width="640px" @confirm="submitEdit">
        <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item label="姓名" prop="name"><el-input v-model="form.name" maxlength="20" /></el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="所属网点" prop="outletId">
                <el-select v-model="form.outletId" filterable style="width: 100%">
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
                <el-select v-model="form.skillTags" multiple filterable allow-create default-first-option style="width: 100%">
                  <el-option v-for="t in SKILL_PRESET" :key="t" :label="t" :value="t" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="资质认证">
                <el-select v-model="form.certs" multiple filterable allow-create default-first-option style="width: 100%">
                  <el-option v-for="c in CERT_PRESET" :key="c" :label="c" :value="c" />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </AppDialog>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该工程师，可能已离职或删除" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { engineerApi, outletApi } from '@/api/modules'
import { ENGINEER_LEVEL } from '@/types/enums'
import { usageColor, formatNumber } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { Engineer, KnowledgeArticle, ServiceOutlet, Workorder } from '@/types/models'

defineOptions({ name: 'EngineerDetail' })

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
const STATUS_LABEL: Record<string, string> = { ACTIVE: '在岗', LEAVE: '休假', DISABLED: '停用' }
const STATUS_TYPE: Record<string, 'success' | 'warning' | 'info'> = {
  ACTIVE: 'success',
  LEAVE: 'warning',
  DISABLED: 'info'
}

interface EngineerDetailData {
  workorders: Workorder[]
  trend: { month: string; orders: number }[]
  stats: { total: number; closed: number; overdue: number; avgScore: number; slaRate: number }
  knowledge: KnowledgeArticle[]
}

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const engineer = ref<Engineer | null>(null)
const detail = reactive<EngineerDetailData>({
  workorders: [],
  trend: [],
  stats: { total: 0, closed: 0, overdue: 0, avgScore: 0, slaRate: 0 },
  knowledge: []
})

const engineerId = computed(() => String(route.params.id || ''))
const levelLabel = computed(() => ENGINEER_LEVEL.find((l) => l.value === engineer.value?.level)?.label || '')

async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await engineerApi.detail(engineerId.value)
    engineer.value = res.engineer
    detail.workorders = res.workorders
    detail.trend = res.trend
    detail.stats = res.stats
    detail.knowledge = res.knowledge
    Object.assign(form, {
      name: res.engineer.name,
      outletId: res.engineer.outletId,
      level: res.engineer.level,
      status: res.engineer.status,
      skillTags: [...res.engineer.skillTags],
      certs: [...res.engineer.certs]
    })
  } finally {
    loading.value = false
  }
}

// ---------------- 指标 ----------------
const closedRate = computed(() =>
  detail.stats.total ? Math.round((detail.stats.closed / detail.stats.total) * 100) : 0
)

const metrics = computed(() => {
  const s = detail.stats
  return [
    { label: '累计工单', value: s.total, icon: 'Tickets', color: 'var(--color-primary)', suffix: '单', decimals: 0 },
    { label: '已关闭工单', value: s.closed, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '单', decimals: 0 },
    { label: '超时工单', value: s.overdue, icon: 'Warning', color: 'var(--color-danger)', suffix: '单', decimals: 0 },
    { label: '客户满意度', value: s.avgScore, icon: 'Star', color: 'var(--color-warning)', suffix: '分', decimals: 2 }
  ]
})

// ---------------- 图表 ----------------
const trendOption = computed(() => ({
  grid: { left: 8, right: 20, top: 30, bottom: 8, containLabel: true },
  tooltip: { trigger: 'axis', formatter: '{b}：{c} 单' },
  xAxis: { type: 'category', boundaryGap: false, data: detail.trend.map((t) => t.month) },
  yAxis: { type: 'value', name: '工单量', nameTextStyle: { fontSize: 11 } },
  series: [
    {
      name: '工单量',
      type: 'bar',
      barWidth: 16,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: '#2563EB' },
      data: detail.trend.map((t) => t.orders)
    }
  ]
}))

const radarOption = computed(() => {
  const e = engineer.value
  const sla = detail.stats.slaRate || (e ? e.slaRate : 0)
  const score = detail.stats.avgScore || (e ? e.avgScore : 0)
  const capability = Math.min(100, Math.round(((e?.totalOrders || 0) / 620) * 100))
  const loadHealth = 100 - Math.min(100, Math.round(((e?.currentOrders || 0) / 10) * 100))
  const contribution = Math.min(100, detail.knowledge.length * 20)
  return {
    tooltip: {},
    radar: {
      radius: '66%',
      center: ['50%', '52%'],
      indicator: [
        { name: '服务产能', max: 100 },
        { name: 'SLA 达成', max: 100 },
        { name: '客户满意度', max: 100 },
        { name: '负载健康度', max: 100 },
        { name: '知识贡献', max: 100 }
      ],
      axisName: { fontSize: 11 },
      splitArea: { areaStyle: { opacity: 0.06 } }
    },
    series: [
      {
        type: 'radar',
        symbolSize: 5,
        areaStyle: { opacity: 0.22 },
        lineStyle: { width: 2 },
        data: [
          {
            value: [
              capability,
              Math.round(sla),
              Math.round((score / 5) * 100),
              loadHealth,
              contribution
            ]
          }
        ]
      }
    ]
  }
})

// ---------------- 跳转 ----------------
function goBack(): void {
  router.push('/partner/engineer')
}

function goWorkorders(): void {
  router.push('/service/workorder')
}

function goWorkorder(row: unknown): void {
  const w = row as Workorder
  router.push({ path: `/service/workorder-detail/${w.id}` })
}

function goKnowledge(id: string): void {
  router.push({ path: `/service/knowledge-detail/${id}` })
}

// ---------------- 编辑 ----------------
const editVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const outletOptions = ref<ServiceOutlet[]>([])

const form = reactive({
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

async function submitEdit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const outlet = outletOptions.value.find((o) => o.id === form.outletId)
  submitting.value = true
  try {
    await engineerApi.update(engineerId.value, { ...form, outletName: outlet?.name || '' })
    ElMessage.success('工程师档案已更新')
    editVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  load()
  const res = await outletApi.page({ page: 1, pageSize: 500 })
  outletOptions.value = res.list
})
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
  background: linear-gradient(120deg, rgba(139, 92, 246, 0.14), rgba(37, 99, 235, 0.04));
  border: 1px solid var(--border-color);

  &__left {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    min-width: 0;
  }
  &__avatar {
    width: 54px;
    height: 54px;
    flex-shrink: 0;
    border-radius: 50%;
    background: #8b5cf6;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
    font-weight: 600;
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
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }
  &__right {
    display: flex;
    gap: 28px;
    padding-right: 8px;
  }
  &__kpi {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;

    .value {
      font-size: 22px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .label {
      font-size: 12px;
      color: var(--text-secondary);
    }
  }
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.score-text {
  color: var(--color-warning);
  font-weight: 600;
}
.kb-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.kb-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;

  &:hover {
    background: var(--bg-hover);
  }
  &__body {
    min-width: 0;
    flex: 1;
  }
  &__title {
    font-size: 13px;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 14px;
    font-size: 11.5px;
    color: var(--text-placeholder);
    margin-top: 5px;
  }
  &__arrow {
    color: var(--text-placeholder);
    flex-shrink: 0;
  }
}
.quality {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__item {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    color: var(--text-secondary);

    .tnum {
      font-weight: 600;
    }
  }
  &__table {
    margin-top: 4px;
  }
}
</style>
