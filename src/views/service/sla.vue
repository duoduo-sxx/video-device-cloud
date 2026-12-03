<template>
  <div class="page-container">
    <AppPageHeader title="SLA 管理" subtitle="按客户等级与工单优先级配置响应与解决时限，是工单超时判定的唯一依据">
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'service:sla:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增策略
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="app-card__header">
        <span class="title">SLA 策略列表</span>
        <span class="text-secondary">共 {{ policies.length }} 条策略</span>
      </div>
      <AppTable :data="policies" :loading="loading" :show-pagination="false" row-key="id" empty-text="暂无 SLA 策略">
        <el-table-column prop="id" label="策略编号" width="120">
          <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
        </el-table-column>
        <el-table-column prop="name" label="策略名称" min-width="220" show-overflow-tooltip />
        <el-table-column prop="customerLevel" label="客户等级" width="130">
          <template #default="{ row }"><AppStatusTag dict="customer_level" :value="row.customerLevel" /></template>
        </el-table-column>
        <el-table-column prop="priority" label="工单优先级" width="130">
          <template #default="{ row }"><AppStatusTag dict="wo_priority" :value="row.priority" /></template>
        </el-table-column>
        <el-table-column prop="responseMinutes" label="响应时限" width="130" sortable>
          <template #default="{ row }">
            <span class="tnum" :style="{ color: timeColor(row.responseMinutes) }">{{ formatMinutes(row.responseMinutes) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="resolveMinutes" label="解决时限" width="130" sortable>
          <template #default="{ row }">
            <span class="tnum" :style="{ color: timeColor(row.resolveMinutes) }">{{ formatMinutes(row.resolveMinutes) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="计时范围" width="140">
          <template #default="{ row }">
            <el-tag size="small" :type="row.businessHoursOnly ? 'warning' : 'info'" effect="plain">
              {{ row.businessHoursOnly ? '仅工作时间' : '7×24 自然时间' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="状态" width="110">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" @change="toggleEnabled(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
          </template>
        </el-table-column>
      </AppTable>
    </div>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">时限矩阵</span>
            <span class="text-secondary">行：客户等级 · 列：工单优先级 · 单元格：响应 / 解决</span>
          </div>
          <div class="sla-matrix-wrap">
            <table class="sla-matrix">
              <thead>
                <tr>
                  <th class="corner">客户等级</th>
                  <th v-for="p in WO_PRIORITY" :key="p.value">
                    <AppStatusTag dict="wo_priority" :value="p.value" />
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in CUSTOMER_LEVEL" :key="l.value">
                  <td class="row-head">
                    <AppStatusTag dict="customer_level" :value="l.value" />
                  </td>
                  <td v-for="p in WO_PRIORITY" :key="p.value" class="cell">
                    <template v-if="cellOf(l.value, p.value)">
                      <div class="cell__resp">{{ formatMinutes(cellOf(l.value, p.value)!.responseMinutes) }}</div>
                      <div class="cell__resolve">{{ formatMinutes(cellOf(l.value, p.value)!.resolveMinutes) }}</div>
                      <i v-if="!cellOf(l.value, p.value)!.enabled" class="cell__off" title="已停用" />
                    </template>
                    <span v-else class="cell__empty">未配置</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </el-col>
      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">解决时限对比</span>
            <span class="text-secondary">按客户等级分组</span>
          </div>
          <AppChart :option="resolveBarOption" :height="300" :empty="!policies.length" />
        </div>
        <div class="app-card">
          <div class="app-card__header"><span class="title">策略数量分布</span></div>
          <AppChart :option="policyPieOption" :height="240" :empty="!policies.length" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑 SLA 策略' : '新增 SLA 策略'"
      :confirm-loading="submitting"
      width="620px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="118px">
        <el-form-item label="策略名称" prop="name">
          <el-input v-model="form.name" placeholder="如：S 级客户-紧急工单 SLA" maxlength="40" show-word-limit />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="客户等级" prop="customerLevel">
              <el-select v-model="form.customerLevel" style="width: 100%">
                <el-option v-for="l in CUSTOMER_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="工单优先级" prop="priority">
              <el-select v-model="form.priority" style="width: 100%">
                <el-option v-for="p in WO_PRIORITY" :key="p.value" :label="p.label" :value="p.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="响应时限" prop="responseMinutes">
              <el-input-number v-model="form.responseMinutes" :min="5" :max="14400" :step="15" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="解决时限" prop="resolveMinutes">
              <el-input-number v-model="form.resolveMinutes" :min="10" :max="43200" :step="60" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert type="info" :closable="false" show-icon style="margin-bottom: 14px"
          :title="`换算结果：响应 ${formatMinutes(form.responseMinutes)}，解决 ${formatMinutes(form.resolveMinutes)}`"
          description="时限单位为分钟，解决时限应大于响应时限。"
        />
        <el-form-item label="仅工作时间计时">
          <el-switch v-model="form.businessHoursOnly" />
          <span class="text-secondary" style="margin-left: 10px">开启后仅按工作日 9:00–18:00 计时</span>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { slaApi } from '@/api/modules'
import { CUSTOMER_LEVEL, WO_PRIORITY } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { SlaPolicy } from '@/types/models'

defineOptions({ name: 'SlaManage' })

const loading = ref(false)
const policies = ref<SlaPolicy[]>([])

const metrics = computed(() => {
  const list = policies.value
  const enabled = list.filter((p) => p.enabled).length
  const avgResp = list.length ? Number((list.reduce((s, p) => s + p.responseMinutes, 0) / list.length).toFixed(0)) : 0
  const avgResolve = list.length ? Number((list.reduce((s, p) => s + p.resolveMinutes, 0) / list.length).toFixed(0)) : 0
  return [
    { label: '策略总数', value: list.length, icon: 'Timer', color: 'var(--color-primary)', suffix: '条', decimals: 0 },
    { label: '启用中策略', value: enabled, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '条', decimals: 0 },
    { label: '平均响应时限', value: avgResp, icon: 'AlarmClock', color: 'var(--color-warning)', suffix: '分钟', decimals: 0 },
    { label: '平均解决时限', value: avgResolve, icon: 'Clock', color: '#0EA5E9', suffix: '分钟', decimals: 0 }
  ]
})

function formatMinutes(minutes: number | undefined): string {
  if (!minutes && minutes !== 0) return '—'
  if (minutes < 60) return `${minutes} 分钟`
  if (minutes < 1440) return `${(minutes / 60).toFixed(minutes % 60 === 0 ? 0 : 1)} 小时`
  return `${(minutes / 1440).toFixed(minutes % 1440 === 0 ? 0 : 1)} 天`
}

function timeColor(minutes: number): string {
  if (minutes <= 120) return 'var(--color-danger)'
  if (minutes <= 1440) return 'var(--color-warning)'
  return 'var(--color-success)'
}

function cellOf(level: string, priority: string): SlaPolicy | undefined {
  return policies.value.find((p) => p.customerLevel === level && p.priority === priority)
}

const resolveBarOption = computed(() => {
  const levels = CUSTOMER_LEVEL.map((l) => l.value)
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (value: unknown) => formatMinutes(Number(value))
    },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    grid: { left: 8, right: 16, top: 24, bottom: 40, containLabel: true },
    xAxis: { type: 'category', data: levels.map((l) => CUSTOMER_LEVEL.find((c) => c.value === l)?.label || l), axisLabel: { fontSize: 11 } },
    yAxis: { type: 'value', name: '解决时限(分钟)', nameTextStyle: { fontSize: 11 } },
    series: WO_PRIORITY.map((p) => ({
      name: p.label,
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color: p.color },
      data: levels.map((l) => cellOf(l, p.value)?.resolveMinutes ?? 0)
    }))
  }
})

const policyPieOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: CUSTOMER_LEVEL.map((l) => ({
        name: l.label,
        value: policies.value.filter((p) => p.customerLevel === l.value).length,
        itemStyle: { color: l.color }
      })).filter((d) => d.value > 0)
    }
  ]
}))

async function load(): Promise<void> {
  loading.value = true
  try {
    policies.value = await slaApi.list()
  } finally {
    loading.value = false
  }
}

async function toggleEnabled(row: unknown): Promise<void> {
  const p = row as SlaPolicy
  await slaApi.update(p.id, { enabled: p.enabled })
  ElMessage.success(p.enabled ? '策略已启用' : '策略已停用')
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  name: '',
  customerLevel: 'S',
  priority: 'URGENT',
  responseMinutes: 30,
  resolveMinutes: 240,
  businessHoursOnly: false,
  enabled: true
})

const rules: FormRules = {
  name: [required('策略名称')],
  customerLevel: [requiredSelect('客户等级')],
  priority: [requiredSelect('工单优先级')],
  responseMinutes: [required('响应时限', 'change')],
  resolveMinutes: [required('解决时限', 'change')]
}

function openDialog(row?: unknown): void {
  const p = row as SlaPolicy | undefined
  Object.assign(form, {
    id: p?.id || '',
    name: p?.name || '',
    customerLevel: p?.customerLevel || 'S',
    priority: p?.priority || 'URGENT',
    responseMinutes: p?.responseMinutes ?? 30,
    resolveMinutes: p?.resolveMinutes ?? 240,
    businessHoursOnly: p?.businessHoursOnly ?? false,
    enabled: p?.enabled ?? true
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.resolveMinutes <= form.responseMinutes) {
    ElMessage.warning('解决时限必须大于响应时限')
    return
  }
  submitting.value = true
  try {
    if (form.id) {
      await slaApi.update(form.id, { ...form })
      ElMessage.success('SLA 策略已更新')
    } else {
      await slaApi.create({ ...form })
      ElMessage.success('SLA 策略已创建')
    }
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.chart-row {
  margin-top: 16px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.sla-matrix-wrap {
  overflow-x: auto;
}
.sla-matrix {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12px;

  th,
  td {
    border-right: 1px solid var(--border-color);
    border-bottom: 1px solid var(--border-color);
    padding: 10px 8px;
    text-align: center;
    vertical-align: middle;
  }
  thead th {
    background: var(--bg-hover);
    font-weight: 600;
    color: var(--text-regular);
    white-space: nowrap;
  }
  .corner {
    text-align: left;
    min-width: 110px;
  }
  .row-head {
    background: var(--bg-hover);
    text-align: left;
    white-space: nowrap;
  }
  .cell {
    min-width: 108px;
    position: relative;

    &__resp {
      font-size: 12px;
      color: var(--color-primary);
      font-weight: 600;
    }
    &__resolve {
      font-size: 11.5px;
      color: var(--text-secondary);
      margin-top: 2px;
    }
    &__empty {
      color: var(--text-placeholder);
      font-size: 11.5px;
    }
    &__off {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--text-placeholder);
    }
  }
}
</style>
