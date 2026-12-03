<template>
  <div class="page-container report-page" v-loading="loading">
    <AppPageHeader :title="report?.title || '测试报告详情'" :subtitle="report ? `报告编号 ${report.id} · 关联计划 ${report.planId}` : ''">
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="print">
          <el-icon><Printer /></el-icon>
          打印报告
        </el-button>
        <el-button type="primary" @click="exportExecutions">
          <el-icon><Download /></el-icon>
          导出执行明细
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="report">
      <!-- 封面 -->
      <div class="app-card cover">
        <div class="cover__main">
          <div class="cover__badge">兼容性测试报告</div>
          <h2 class="cover__title">{{ report.title }}</h2>
          <div class="cover__meta">
            <span>关联计划：{{ report.planName }}</span>
            <span class="divider" />
            <span v-if="plan">设备型号：{{ plan.deviceModel }}</span>
            <span class="divider" />
            <span v-if="plan">固件版本：{{ plan.firmwareVersion }}</span>
          </div>
          <div class="cover__meta">
            <span>生成人：{{ report.generatedBy }}</span>
            <span class="divider" />
            <span>生成时间：{{ report.generatedAt }}</span>
            <span class="divider" />
            <el-tag size="small" :type="report.status === 'PUBLISHED' ? 'success' : 'info'" effect="light">
              {{ report.status === 'PUBLISHED' ? '已发布' : '草稿' }}
            </el-tag>
          </div>
        </div>
        <div class="cover__gauge">
          <AppChart :option="gaugeOption" :height="180" />
          <div class="cover__gauge-label">用例通过率</div>
        </div>
      </div>

      <!-- 结论 -->
      <el-alert
        class="conclusion"
        :type="conclusionType"
        :closable="false"
        show-icon
        title="测试结论"
        :description="report.conclusion"
      />

      <el-row :gutter="16" class="metric-row">
        <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6" :lg="3">
          <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="8">
          <div class="app-card">
            <div class="app-card__header"><span class="title">缺陷严重程度</span></div>
            <AppChart :option="severityOption" :height="260" :empty="!report.defectTotal" />
          </div>
        </el-col>
        <el-col :xs="24" :lg="8">
          <div class="app-card">
            <div class="app-card__header"><span class="title">缺陷模块分布</span></div>
            <AppChart :option="defectModuleOption" :height="260" :empty="!report.defectByModule.length" />
          </div>
        </el-col>
        <el-col :xs="24" :lg="8">
          <div class="app-card">
            <div class="app-card__header"><span class="title">用例执行结果</span></div>
            <AppChart :option="resultOption" :height="260" :empty="!executions.length" />
          </div>
        </el-col>
      </el-row>

      <div class="app-card">
        <div class="app-card__header">
          <span class="title">执行明细</span>
          <span class="text-secondary">最近 {{ executions.length }} 条</span>
        </div>
        <AppTable :data="executions" :loading="loading" :show-pagination="false" row-key="id" empty-text="暂无执行记录">
          <el-table-column prop="id" label="执行编号" width="140">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="caseId" label="用例编号" width="170">
            <template #default="{ row }"><span class="mono">{{ row.caseId }}</span></template>
          </el-table-column>
          <el-table-column prop="caseTitle" label="用例标题" min-width="240" show-overflow-tooltip />
          <el-table-column prop="terminalModel" label="终端机型" min-width="170" show-overflow-tooltip />
          <el-table-column prop="osVersion" label="系统版本" width="130" />
          <el-table-column prop="result" label="结果" width="100">
            <template #default="{ row }"><AppStatusTag dict="case_result" :value="row.result" /></template>
          </el-table-column>
          <el-table-column prop="duration" label="耗时" width="90" align="right">
            <template #default="{ row }"><span class="tnum">{{ row.duration }}s</span></template>
          </el-table-column>
          <el-table-column prop="executorName" label="执行人" width="110" />
          <el-table-column prop="executedAt" label="执行时间" width="160" />
          <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        </AppTable>
      </div>

      <div class="app-card">
        <div class="app-card__header">
          <span class="title">缺陷清单</span>
          <span class="text-secondary">共 {{ defects.length }} 个</span>
        </div>
        <AppTable :data="defects" :loading="loading" :show-pagination="false" row-key="id" empty-text="本轮测试未发现缺陷">
          <el-table-column prop="id" label="缺陷编号" width="150">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="title" label="缺陷标题" min-width="260" show-overflow-tooltip />
          <el-table-column prop="module" label="模块" width="110" />
          <el-table-column prop="severity" label="严重程度" width="110">
            <template #default="{ row }"><AppStatusTag dict="defect_severity" :value="row.severity" /></template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="110">
            <template #default="{ row }"><AppStatusTag dict="defect_status" :value="row.status" dot /></template>
          </el-table-column>
          <el-table-column prop="terminalModel" label="终端机型" min-width="170" show-overflow-tooltip />
          <el-table-column prop="osVersion" label="系统版本" width="130" />
          <el-table-column prop="assigneeName" label="指派给" width="110" />
          <el-table-column prop="foundAt" label="发现时间" width="160" />
        </AppTable>
      </div>

      <div v-if="plan" class="app-card">
        <div class="app-card__header"><span class="title">测试计划概要</span></div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="计划名称">{{ plan.name }}</el-descriptions-item>
          <el-descriptions-item label="产品线">
            <AppStatusTag dict="product_line" :value="plan.productLineCode" />
          </el-descriptions-item>
          <el-descriptions-item label="计划状态">
            <AppStatusTag dict="plan_status" :value="plan.status" />
          </el-descriptions-item>
          <el-descriptions-item label="设备型号">{{ plan.deviceModel }}</el-descriptions-item>
          <el-descriptions-item label="固件版本">{{ plan.firmwareVersion }}</el-descriptions-item>
          <el-descriptions-item label="负责人">{{ plan.ownerName }}</el-descriptions-item>
          <el-descriptions-item label="起止日期">{{ plan.startDate }} ~ {{ plan.endDate }}</el-descriptions-item>
          <el-descriptions-item label="终端范围" :span="2">{{ plan.terminalScope }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该测试报告" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { testApi } from '@/api/modules'
import { CASE_RESULT, DEFECT_SEVERITY, dictLabel } from '@/types/enums'
import { exportCsv } from '@/utils/download'
import type { Defect, TestExecution, TestPlan, TestReport } from '@/types/models'

defineOptions({ name: 'TestReportDetail' })

const route = useRoute()
const router = useRouter()
const reportId = String(route.params.id || '')

const loading = ref(false)
const report = ref<TestReport | null>(null)
const plan = ref<TestPlan | null>(null)
const executions = ref<TestExecution[]>([])
const defects = ref<Defect[]>([])

const metrics = computed(() => {
  const r = report.value
  const executedRate = r && r.caseTotal ? Number(((r.caseExecuted / r.caseTotal) * 100).toFixed(1)) : 0
  const reqFail = r ? r.caseTotal - r.caseExecuted : 0
  const passed = executions.value.filter((e) => e.result === 'PASS').length
  const failed = executions.value.filter((e) => e.result === 'FAIL').length
  return [
    { label: '用例总数', value: r?.caseTotal ?? 0, icon: 'Files', color: 'var(--color-primary)', suffix: '条', decimals: 0 },
    { label: '已执行', value: r?.caseExecuted ?? 0, icon: 'Finished', color: '#0EA5E9', suffix: '条', decimals: 0 },
    { label: '未执行', value: reqFail, icon: 'Clock', color: 'var(--color-warning)', suffix: '条', decimals: 0 },
    { label: '通过用例', value: passed, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '条', decimals: 0 },
    { label: '失败用例', value: failed, icon: 'CircleClose', color: 'var(--color-danger)', suffix: '条', decimals: 0 },
    { label: '缺陷总数', value: r?.defectTotal ?? 0, icon: 'Warning', color: 'var(--color-danger)', suffix: '个', decimals: 0 },
    { label: '执行完成度', value: executedRate, icon: 'DataLine', color: '#8B5CF6', suffix: '%', decimals: 1 },
    { label: '通过率', value: r?.passRate ?? 0, icon: 'TrendCharts', color: 'var(--color-success)', suffix: '%', decimals: 1 }
  ]
})

const conclusionType = computed<'success' | 'warning' | 'error'>(() => {
  const rate = report.value?.passRate ?? 0
  if (rate >= 92) return 'success'
  if (rate >= 80) return 'warning'
  return 'error'
})

const gaugeOption = computed(() => ({
  series: [
    {
      type: 'gauge',
      startAngle: 210,
      endAngle: -30,
      min: 0,
      max: 100,
      radius: '100%',
      center: ['50%', '62%'],
      progress: {
        show: true,
        width: 16,
        itemStyle: {
          color: report.value && report.value.passRate >= 92 ? '#16A34A' : report.value && report.value.passRate >= 80 ? '#F59E0B' : '#DC2626'
        }
      },
      axisLine: { lineStyle: { width: 16, color: [[1, 'var(--bg-hover)']] } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      pointer: { show: false },
      anchor: { show: false },
      title: { show: false },
      detail: {
        offsetCenter: [0, 0],
        fontSize: 30,
        fontWeight: 600,
        color: 'var(--text-primary)',
        formatter: '{value}%'
      },
      data: [{ value: report.value?.passRate ?? 0 }]
    }
  ]
}))

const severityOption = computed(() => {
  const data = DEFECT_SEVERITY.map((s) => ({
    name: s.label,
    value: report.value?.defectBySeverity?.find((d) => d.severity === s.value)?.count ?? 0,
    itemStyle: { color: s.color }
  })).filter((d) => d.value > 0)
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
    series: [
      { type: 'pie', radius: ['44%', '68%'], center: ['50%', '42%'], itemStyle: { borderWidth: 0 }, label: { show: false }, data }
    ]
  }
})

const defectModuleOption = computed(() => {
  const list = [...(report.value?.defectByModule || [])].sort((a, b) => b.count - a.count)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 个' },
    grid: { left: 4, right: 30, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', inverse: true, data: list.map((d) => d.module), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barMaxWidth: 14,
        itemStyle: { color: 'var(--color-warning)', borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
        data: list.map((d) => d.count)
      }
    ]
  }
})

const resultOption = computed(() => {
  const data = CASE_RESULT.map((r) => ({
    name: r.label,
    value: executions.value.filter((e) => e.result === r.value).length,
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

async function load(): Promise<void> {
  if (!reportId) return
  loading.value = true
  try {
    const res = await testApi.reportDetail(reportId)
    report.value = res.report
    plan.value = res.plan
    executions.value = res.executions
    defects.value = res.defects
  } catch {
    ElMessage.error('测试报告不存在或已被删除')
    report.value = null
  } finally {
    loading.value = false
  }
}

function goBack(): void {
  router.push({ path: '/test/report' })
}

function print(): void {
  window.print()
}

function exportExecutions(): void {
  const columns = [
    { key: 'id', label: '执行编号' },
    { key: 'caseId', label: '用例编号' },
    { key: 'caseTitle', label: '用例标题' },
    { key: 'terminalModel', label: '终端机型' },
    { key: 'osVersion', label: '系统版本' },
    { key: 'result', label: '执行结果', formatter: (row: TestExecution) => dictLabel(CASE_RESULT, row.result) },
    { key: 'duration', label: '耗时(秒)' },
    { key: 'executorName', label: '执行人' },
    { key: 'executedAt', label: '执行时间' },
    { key: 'remark', label: '备注' }
  ]
  exportCsv(
    executions.value as unknown as Record<string, unknown>[],
    columns as never,
    `测试报告-${reportId}-执行明细`
  )
}

onMounted(load)
</script>

<style scoped lang="scss">
.cover {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 28px;
  background: linear-gradient(135deg, var(--bg-container) 0%, var(--bg-hover) 100%);

  &__main {
    min-width: 0;
    flex: 1;
  }
  &__badge {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 4px;
    font-size: 12px;
    color: var(--color-primary);
    background: var(--color-primary-light-9, rgba(37, 99, 235, 0.1));
    margin-bottom: 10px;
  }
  &__title {
    margin: 0 0 12px;
    font-size: 20px;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.4;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--text-secondary);
    margin-top: 6px;

    .divider {
      width: 1px;
      height: 12px;
      background: var(--border-color);
    }
  }
  &__gauge {
    width: 200px;
    flex-shrink: 0;
    text-align: center;
  }
  &__gauge-label {
    font-size: 12.5px;
    color: var(--text-secondary);
    margin-top: -8px;
  }
}
.conclusion {
  margin-top: 16px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}

@media print {
  .cover {
    background: #fff;
  }
}
</style>
