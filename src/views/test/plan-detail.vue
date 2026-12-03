<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="plan?.name || '测试计划详情'" :subtitle="plan ? `${plan.deviceModel} · ${plan.firmwareVersion}` : ''">
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" @click="goExecute">
          <el-icon><VideoPlay /></el-icon>
          去执行用例
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="plan">
      <el-row :gutter="16">
        <el-col :xs="24" :lg="16">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">计划信息</span>
              <div class="header-tags">
                <AppStatusTag dict="plan_status" :value="plan.status" />
                <el-tag size="small" type="info" effect="plain">{{ plan.id }}</el-tag>
              </div>
            </div>
            <el-descriptions :column="2" border>
              <el-descriptions-item label="产品线">
                <AppStatusTag dict="product_line" :value="plan.productLineCode" />
              </el-descriptions-item>
              <el-descriptions-item label="设备型号">{{ plan.deviceModel }}</el-descriptions-item>
              <el-descriptions-item label="固件版本">{{ plan.firmwareVersion }}</el-descriptions-item>
              <el-descriptions-item label="负责人">{{ plan.ownerName }}</el-descriptions-item>
              <el-descriptions-item label="开始日期">{{ plan.startDate }}</el-descriptions-item>
              <el-descriptions-item label="结束日期">{{ plan.endDate }}</el-descriptions-item>
              <el-descriptions-item label="终端范围" :span="2">{{ plan.terminalScope }}</el-descriptions-item>
              <el-descriptions-item label="参与人" :span="2">
                <div v-if="plan.participants.length" class="participants">
                  <el-tag v-for="p in plan.participants" :key="p" size="small" effect="plain">{{ p }}</el-tag>
                </div>
                <span v-else class="text-secondary">暂无参与人</span>
              </el-descriptions-item>
              <el-descriptions-item label="计划说明" :span="2">
                {{ plan.description || '—' }}
              </el-descriptions-item>
              <el-descriptions-item label="创建时间" :span="2">{{ plan.createdAt }}</el-descriptions-item>
            </el-descriptions>
          </div>
        </el-col>

        <el-col :xs="24" :lg="8">
          <div class="app-card">
            <div class="app-card__header"><span class="title">执行进度</span></div>
            <AppChart :option="gaugeOption" :height="200" />
            <div class="progress-legend">
              <div v-for="r in resultSummary" :key="r.label" class="progress-legend__item">
                <i class="dot" :style="{ background: r.color }" />
                <span class="label">{{ r.label }}</span>
                <span class="tnum value">{{ r.value }}</span>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16" class="metric-row">
        <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6" :lg="4">
          <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="12">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">执行结果分布</span>
              <span class="text-secondary">共 {{ executions.length }} 次执行</span>
            </div>
            <AppChart :option="resultPieOption" :height="280" :empty="!executions.length" />
          </div>
        </el-col>
        <el-col :xs="24" :lg="12">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">缺陷严重程度分布</span>
              <span class="text-secondary">共 {{ defects.length }} 个缺陷</span>
            </div>
            <AppChart :option="defectSeverityOption" :height="280" :empty="!defects.length" />
          </div>
        </el-col>
      </el-row>

      <div class="app-card">
        <div class="app-card__header">
          <span class="title">执行记录</span>
          <span class="text-secondary">最近 {{ executions.length }} 条</span>
        </div>
        <AppTable :data="executions" :loading="loading" :show-pagination="false" row-key="id" empty-text="暂无执行记录">
          <el-table-column prop="id" label="执行编号" width="140">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="caseId" label="用例编号" width="160">
            <template #default="{ row }"><span class="mono">{{ row.caseId }}</span></template>
          </el-table-column>
          <el-table-column prop="caseTitle" label="用例标题" min-width="220" show-overflow-tooltip />
          <el-table-column prop="terminalModel" label="终端机型" min-width="160" show-overflow-tooltip />
          <el-table-column prop="osVersion" label="系统版本" width="130" />
          <el-table-column prop="result" label="结果" width="100">
            <template #default="{ row }"><AppStatusTag dict="case_result" :value="row.result" /></template>
          </el-table-column>
          <el-table-column prop="duration" label="耗时" width="100" align="right">
            <template #default="{ row }"><span class="tnum">{{ row.duration }}s</span></template>
          </el-table-column>
          <el-table-column prop="executorName" label="执行人" width="110" />
          <el-table-column prop="executedAt" label="执行时间" width="160" />
          <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
        </AppTable>
      </div>

      <div class="app-card">
        <div class="app-card__header">
          <span class="title">关联缺陷</span>
          <span class="text-secondary">共 {{ defects.length }} 个</span>
        </div>
        <AppTable :data="defects" :loading="loading" :show-pagination="false" row-key="id" empty-text="暂无关联缺陷">
          <el-table-column prop="id" label="缺陷编号" width="150">
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="goDefect(row)"><span class="mono">{{ row.id }}</span></el-link>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="缺陷标题" min-width="240" show-overflow-tooltip />
          <el-table-column prop="module" label="模块" width="110" />
          <el-table-column prop="severity" label="严重程度" width="110">
            <template #default="{ row }"><AppStatusTag dict="defect_severity" :value="row.severity" /></template>
          </el-table-column>
          <el-table-column prop="priority" label="优先级" width="100" />
          <el-table-column prop="status" label="状态" width="110">
            <template #default="{ row }"><AppStatusTag dict="defect_status" :value="row.status" dot /></template>
          </el-table-column>
          <el-table-column prop="terminalModel" label="终端机型" min-width="160" show-overflow-tooltip />
          <el-table-column prop="assigneeName" label="指派给" width="110" />
          <el-table-column prop="foundAt" label="发现时间" width="160" />
        </AppTable>
      </div>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该测试计划" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { testApi } from '@/api/modules'
import { CASE_RESULT, DEFECT_SEVERITY } from '@/types/enums'
import type { Defect, TestExecution, TestPlan } from '@/types/models'

defineOptions({ name: 'TestPlanDetail' })

const route = useRoute()
const router = useRouter()
const planId = String(route.params.id || '')

const loading = ref(false)
const plan = ref<TestPlan | null>(null)
const executions = ref<TestExecution[]>([])
const defects = ref<Defect[]>([])
const byResult = ref<Record<string, number>>({})
const avgDuration = ref(0)

const metrics = computed(() => [
  {
    label: '用例总数',
    value: plan.value?.progress.total ?? 0,
    icon: 'Files',
    color: 'var(--color-primary)',
    suffix: '条',
    decimals: 0
  },
  {
    label: '已执行',
    value: plan.value?.progress.executed ?? 0,
    icon: 'Finished',
    color: '#0EA5E9',
    suffix: '条',
    decimals: 0
  },
  {
    label: '通过率',
    value: plan.value?.passRate ?? 0,
    icon: 'CircleCheck',
    color: 'var(--color-success)',
    suffix: '%',
    decimals: 1
  },
  { label: '失败用例', value: byResult.value.FAIL ?? 0, icon: 'CircleClose', color: 'var(--color-danger)', suffix: '条', decimals: 0 },
  { label: '阻塞用例', value: byResult.value.BLOCKED ?? 0, icon: 'Warning', color: 'var(--color-warning)', suffix: '条', decimals: 0 },
  { label: '平均耗时', value: avgDuration.value, icon: 'Timer', color: 'var(--color-info, #8B5CF6)', suffix: '秒', decimals: 0 }
])

const resultSummary = computed(() =>
  CASE_RESULT.map((r) => ({
    label: r.label,
    color: r.color || 'var(--text-secondary)',
    value: byResult.value[r.value] ?? 0
  })).filter((r) => r.value > 0)
)

const gaugeOption = computed(() => {
  const total = plan.value?.progress.total ?? 0
  const executed = plan.value?.progress.executed ?? 0
  const percent = total ? Number(((executed / total) * 100).toFixed(1)) : 0
  return {
    series: [
      {
        type: 'gauge',
        startAngle: 210,
        endAngle: -30,
        min: 0,
        max: 100,
        radius: '96%',
        center: ['50%', '62%'],
        progress: { show: true, width: 14, itemStyle: { color: 'var(--color-primary)' } },
        axisLine: { lineStyle: { width: 14, color: [[1, 'var(--bg-hover)']] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { show: false },
        detail: {
          offsetCenter: [0, 0],
          fontSize: 26,
          fontWeight: 600,
          color: 'var(--text-primary)',
          formatter: '{value}%'
        },
        data: [{ value: percent }]
      }
    ]
  }
})

const resultPieOption = computed(() => {
  const data = CASE_RESULT.map((r) => ({
    name: r.label,
    value: byResult.value[r.value] ?? 0,
    itemStyle: { color: r.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 次 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      { type: 'pie', radius: ['44%', '68%'], center: ['50%', '42%'], itemStyle: { borderWidth: 0 }, label: { show: false }, data }
    ]
  }
})

const defectSeverityOption = computed(() => {
  const data = DEFECT_SEVERITY.map((s) => ({
    name: s.label,
    value: defects.value.filter((d) => d.severity === s.value).length,
    itemStyle: { color: s.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个' },
    grid: { left: 8, right: 24, top: 16, bottom: 4, containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', inverse: true, data: data.map((d) => d.name) },
    series: [
      {
        type: 'bar',
        barMaxWidth: 18,
        label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
        data: data.map((d) => ({ value: d.value, itemStyle: { color: d.itemStyle.color, borderRadius: [0, 4, 4, 0] } }))
      }
    ]
  }
})

async function load(): Promise<void> {
  if (!planId) return
  loading.value = true
  try {
    const [detail, summary] = await Promise.all([testApi.planDetail(planId), testApi.planSummary(planId)])
    plan.value = detail
    executions.value = (summary.executions as TestExecution[]) || []
    defects.value = (summary.defects as Defect[]) || []
    byResult.value = (summary.byResult as Record<string, number>) || {}
    avgDuration.value = Number(summary.avgDuration || 0)
  } catch {
    ElMessage.error('测试计划不存在或已被删除')
    plan.value = null
  } finally {
    loading.value = false
  }
}

function goBack(): void {
  router.push({ path: '/test/plan' })
}

function goExecute(): void {
  router.push({ path: `/test/execute/${planId}` })
}

function goDefect(row: unknown): void {
  const d = row as Defect
  router.push({ path: '/test/defect', query: { keyword: d.id } })
}

onMounted(load)
</script>

<style scoped lang="scss">
.header-tags {
  display: flex;
  align-items: center;
  gap: 8px;
}
.participants {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.progress-legend {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px 12px;
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
  font-size: 12px;

  &__item {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .label {
    color: var(--text-secondary);
  }
  .value {
    margin-left: auto;
    color: var(--text-primary);
    font-weight: 600;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
