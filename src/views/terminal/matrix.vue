<template>
  <div class="page-container">
    <AppPageHeader title="兼容性矩阵" subtitle="以「设备型号 × 固件版本」为行、终端机型为列，直观呈现适配结果，点击单元格查看验证详情">
      <template #actions>
        <el-radio-group v-model="density" size="default">
          <el-radio-button value="compact">紧凑</el-radio-button>
          <el-radio-button value="comfortable">标准</el-radio-button>
        </el-radio-group>
        <el-button @click="loadMatrix">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="matrixLoading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="产品线">
        <el-select v-model="filter.productLineCode" multiple collapse-tags placeholder="全部产品线" clearable style="width: 190px">
          <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备型号">
        <el-select v-model="filter.deviceModel" multiple collapse-tags placeholder="全部型号" clearable filterable style="width: 210px">
          <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
        </el-select>
      </el-form-item>
      <el-form-item label="固件版本">
        <el-select v-model="filter.firmwareVersion" placeholder="全部固件版本" clearable filterable style="width: 170px">
          <el-option v-for="v in firmwareVersions" :key="v" :label="v" :value="v" />
        </el-select>
      </el-form-item>
      <el-form-item label="终端类型">
        <el-select v-model="filter.terminalTypeCode" multiple collapse-tags placeholder="全部类型" clearable style="width: 190px">
          <el-option v-for="t in TERMINAL_TYPES" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="系统平台">
        <el-select v-model="filter.platform" multiple collapse-tags placeholder="全部平台" clearable style="width: 190px">
          <el-option v-for="p in OS_PLATFORM" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="兼容等级">
        <el-select v-model="filter.level" multiple collapse-tags placeholder="全部等级" clearable style="width: 210px">
          <el-option v-for="l in legendList" :key="l.level" :label="l.label" :value="l.level" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <div class="app-card matrix-card">
      <div class="matrix-toolbar">
        <div class="legend">
          <span v-for="l in legendList" :key="l.level" class="legend__item">
            <i class="legend__box" :style="legendBoxStyle(l.level, l.color)" />
            <span>{{ l.label }}</span>
          </span>
        </div>
        <div class="matrix-toolbar__right">
          <span class="text-secondary">
            行 {{ rows.length }} / {{ matrix?.totalRows ?? 0 }} · 列
            {{ columnRange[0] }}–{{ columnRange[1] }} / {{ matrix?.totalColumns ?? 0 }}
          </span>
          <el-select v-model="rowLimit" style="width: 118px" @change="loadMatrix">
            <el-option :value="20" label="显示 20 行" />
            <el-option :value="40" label="显示 40 行" />
            <el-option :value="60" label="显示 60 行" />
            <el-option :value="80" label="显示 80 行" />
          </el-select>
          <el-button-group>
            <el-button :disabled="colPage <= 1" @click="colPage--">
              <el-icon><ArrowLeft /></el-icon>
            </el-button>
            <el-button :disabled="colPage >= colPageTotal" @click="colPage++">
              <el-icon><ArrowRight /></el-icon>
            </el-button>
          </el-button-group>
          <el-tooltip content="重置筛选条件" placement="top">
            <el-button circle @click="handleReset">
              <el-icon><RefreshLeft /></el-icon>
            </el-button>
          </el-tooltip>
        </div>
      </div>

      <div v-loading="matrixLoading" class="matrix-viewport">
        <table class="matrix" :class="[`density-${density}`]">
          <thead>
            <tr>
              <th class="corner">
                <div class="corner__title">设备型号 / 固件</div>
                <div class="corner__sub">终端机型 →</div>
              </th>
              <th
                v-for="c in visibleColumns"
                :key="c.key"
                class="col-head"
                :class="{ 'is-cross': hoverCol === c.key }"
                @mouseenter="hoverCol = c.key"
                @mouseleave="hoverCol = null"
              >
                <el-tooltip
                  :content="`${c.label} · ${c.sub} · ${terminalTypeLabel(c.terminalTypeCode)}`"
                  placement="top"
                  :show-after="120"
                >
                  <div class="col-head__inner">
                    <div class="col-head__label">{{ c.label }}</div>
                    <div class="col-head__sub">{{ c.sub }}</div>
                  </div>
                </el-tooltip>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in rows"
              :key="r.key"
              :class="{ 'is-cross': hoverRow === r.key }"
            >
              <td class="row-head" @mouseenter="hoverRow = r.key" @mouseleave="hoverRow = null">
                <div class="row-head__inner">
                  <div class="row-head__model" :title="r.model">{{ r.model }}</div>
                  <div class="row-head__sub">
                    <AppStatusTag dict="product_line" :value="r.productLineCode" />
                    <span class="tnum">{{ r.firmwareVersion }}</span>
                  </div>
                </div>
              </td>
              <td
                v-for="c in visibleColumns"
                :key="c.key"
                class="mx-cell"
                :class="{
                  'is-cross': hoverRow === r.key || hoverCol === c.key,
                  'is-peak': hoverRow === r.key && hoverCol === c.key
                }"
                @mouseenter="onCellEnter($event, r, c)"
                @mouseleave="tip = null"
                @click="openCell(r, c)"
              >
                <span class="mx-mark" :style="cellStyle(cellLevel(r, c))">
                  {{ MARK[cellLevel(r, c)] || '' }}
                </span>
                <i v-if="cellDefect(r, c) > 0" class="mx-defect" :title="`关联缺陷 ${cellDefect(r, c)} 个`" />
              </td>
            </tr>
            <tr v-if="!rows.length">
              <td class="matrix-empty" :colspan="visibleColumns.length + 1">
                <AppEmpty description="当前筛选条件下暂无矩阵数据" />
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="tip" class="matrix-tip" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }">
          <div class="matrix-tip__head">
            <span class="matrix-tip__level" :style="{ color: levelColor(tip.level) }">{{ levelLabel(tip.level) }}</span>
            <span class="matrix-tip__ver">{{ tip.osVersion }}</span>
          </div>
          <div class="matrix-tip__row">{{ tip.model }} · {{ tip.firmwareVersion }}</div>
          <div class="matrix-tip__row">终端：{{ tip.terminal }}</div>
          <div v-if="tip.verifiedBy" class="matrix-tip__row text-secondary">
            验证人：{{ tip.verifiedBy }} · {{ tip.verifiedAt }}
          </div>
          <div v-else class="matrix-tip__row text-secondary">尚未完成验证，点击创建记录</div>
          <div v-if="tip.conclusion" class="matrix-tip__conclusion">{{ tip.conclusion }}</div>
        </div>
      </div>
    </div>

    <!-- 单元格下钻抽屉 -->
    <el-drawer v-model="drawerVisible" title="兼容性验证详情" size="480px" :destroy-on-close="true">
      <div v-if="activeRow && activeCol" v-loading="detailLoading" class="cell-detail">
        <div class="cell-detail__banner" :style="{ background: softBg(activeLevel) }">
          <div class="cell-detail__level" :style="{ color: levelColor(activeLevel) }">{{ levelLabel(activeLevel) }}</div>
          <div class="cell-detail__combo">
            {{ activeRow.model }} <span class="sep">/</span> {{ activeRow.firmwareVersion }}
            <span class="sep">×</span> {{ activeCol.label }}
          </div>
          <div class="cell-detail__os">
            {{ activeCol.sub }} · {{ terminalTypeLabel(activeCol.terminalTypeCode) }}
          </div>
        </div>

        <el-descriptions :column="1" border class="cell-detail__desc">
          <el-descriptions-item label="产品线">
            <AppStatusTag dict="product_line" :value="activeRow.productLineCode" />
          </el-descriptions-item>
          <el-descriptions-item label="终端机型">{{ activeCol.label }}</el-descriptions-item>
          <el-descriptions-item label="系统版本">{{ activeCol.sub }}</el-descriptions-item>
          <el-descriptions-item label="兼容等级">
            <span :style="{ color: levelColor(activeLevel), fontWeight: 600 }">{{ levelLabel(activeLevel) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="验证人">{{ detail?.verifiedBy || activeCell?.verifiedBy || '—' }}</el-descriptions-item>
          <el-descriptions-item label="验证时间">{{ detail?.verifiedAt || activeCell?.verifiedAt || '—' }}</el-descriptions-item>
          <el-descriptions-item label="记录状态">
            <AppStatusTag v-if="detail" dict="compat_record_status" :value="detail.status" />
            <span v-else class="text-secondary">无记录</span>
          </el-descriptions-item>
          <el-descriptions-item label="关联缺陷">
            <el-tag v-if="defectCount > 0" size="small" type="danger" effect="plain">{{ defectCount }} 个</el-tag>
            <span v-else class="text-secondary">无</span>
          </el-descriptions-item>
        </el-descriptions>

        <template v-if="detail">
          <div class="cell-detail__block">
            <div class="cell-detail__block-title">验证结论</div>
            <p class="cell-detail__text">{{ detail.conclusion || '—' }}</p>
          </div>
          <div class="cell-detail__block">
            <div class="cell-detail__block-title">问题描述</div>
            <p class="cell-detail__text">{{ detail.issueDesc || '无已知问题' }}</p>
          </div>
          <div class="cell-detail__block">
            <div class="cell-detail__block-title">规避方案</div>
            <p class="cell-detail__text">{{ detail.solution || '无需特殊处理' }}</p>
          </div>
          <div class="cell-detail__actions">
            <el-button @click="goRecordDetail">
              <el-icon><Tickets /></el-icon>
              查看完整记录
            </el-button>
            <el-button type="primary" @click="quickEdit">调整兼容等级</el-button>
          </div>
        </template>

        <template v-else>
          <el-alert
            type="info"
            :closable="false"
            show-icon
            title="该组合尚未完成兼容性验证"
            description="可在此直接登记验证结果，登记后将同步写入兼容性记录列表。"
            style="margin: 12px 0"
          />
          <el-form ref="quickFormRef" :model="quickForm" :rules="quickRules" label-width="92px">
            <el-form-item label="兼容等级" prop="level">
              <el-select v-model="quickForm.level" style="width: 100%">
                <el-option v-for="l in legendList" :key="l.level" :label="l.label" :value="l.level" />
              </el-select>
            </el-form-item>
            <el-form-item label="验证结论" prop="conclusion">
              <el-input v-model="quickForm.conclusion" type="textarea" :rows="2" maxlength="120" show-word-limit placeholder="如：功能正常，界面存在轻微错位" />
            </el-form-item>
            <el-form-item label="问题描述">
              <el-input v-model="quickForm.issueDesc" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="暂无则留空" />
            </el-form-item>
            <el-form-item label="规避方案">
              <el-input v-model="quickForm.solution" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="暂无则留空" />
            </el-form-item>
          </el-form>
          <div class="cell-detail__actions">
            <el-button :loading="quickSubmitting" type="primary" @click="submitQuick">提交验证结果</el-button>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { compatApi, deviceApi, type MatrixCellDto, type MatrixResult } from '@/api/modules'
import { PRODUCT_LINES, TERMINAL_TYPES, OS_PLATFORM, dictLabel } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { CompatibilityRecord } from '@/types/models'

defineOptions({ name: 'CompatMatrix' })

const router = useRouter()

type MatrixRow = MatrixResult['rows'][number]
type MatrixColumn = MatrixResult['columns'][number]

const MARK: Record<string, string> = {
  FULL: '✓',
  COMPATIBLE: '✓',
  PARTIAL: '△',
  INCOMPATIBLE: '✕',
  UNTESTED: '?',
  NOT_APPLICABLE: '–'
}

// ---------------- 数据 ----------------
const matrix = ref<MatrixResult | null>(null)
const matrixLoading = ref(false)
const density = ref<'compact' | 'comfortable'>('compact')
const rowLimit = ref(40)

const rows = computed<MatrixRow[]>(() => matrix.value?.rows ?? [])
const legendList = computed(() => matrix.value?.legend ?? [])

const filter = reactive({
  productLineCode: [] as string[],
  deviceModel: [] as string[],
  firmwareVersion: '' as string,
  terminalTypeCode: [] as string[],
  platform: [] as string[],
  level: [] as string[]
})

const deviceModelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])
const firmwareVersions = ref<string[]>([])

async function loadMatrix(): Promise<void> {
  matrixLoading.value = true
  try {
    matrix.value = await compatApi.matrix({
      ...filter,
      rowLimit: rowLimit.value
    })
    colPage.value = 1
  } finally {
    matrixLoading.value = false
  }
}

async function loadCoverage(): Promise<void> {
  const res = await compatApi.coverage()
  coverage.value = res as unknown as typeof coverage.value
}

const coverage = ref<{
  total: number
  tested: number
  full: number
  compatible: number
  partial: number
  incompatible: number
  untested: number
  na: number
  coverageRate: number
} | null>(null)

const metrics = computed(() => {
  const c = coverage.value
  return [
    { label: '兼容性记录总数', value: c?.total ?? 0, icon: 'Files', color: 'var(--color-primary)', suffix: '条', decimals: 0 },
    { label: '验证覆盖率', value: c?.coverageRate ?? 0, icon: 'CircleCheck', color: 'var(--color-success)', suffix: '%', decimals: 1 },
    {
      label: '完全兼容 / 兼容',
      value: (c?.full ?? 0) + (c?.compatible ?? 0),
      icon: 'Select',
      color: '#0EA5E9',
      suffix: '条',
      decimals: 0
    },
    { label: '不兼容项', value: c?.incompatible ?? 0, icon: 'WarningFilled', color: 'var(--color-danger)', suffix: '条', decimals: 0 }
  ]
})

// ---------------- 列窗口分页 ----------------
const colPage = ref(1)
const colPageSize = 40
const colPageTotal = computed(() => Math.max(1, Math.ceil((matrix.value?.columns.length ?? 0) / colPageSize)))
const visibleColumns = computed<MatrixColumn[]>(() => {
  const all = matrix.value?.columns ?? []
  return all.slice((colPage.value - 1) * colPageSize, colPage.value * colPageSize)
})
const columnRange = computed<[number, number]>(() => {
  const total = matrix.value?.columns.length ?? 0
  if (!total) return [0, 0]
  const start = (colPage.value - 1) * colPageSize + 1
  return [start, Math.min(total, start + visibleColumns.value.length - 1)]
})

// ---------------- 单元格渲染 ----------------
const hoverRow = ref<string | null>(null)
const hoverCol = ref<string | null>(null)

function cellLevel(row: MatrixRow, col: MatrixColumn): string {
  return row.cells[col.key]?.level || 'UNTESTED'
}

function cellDefect(row: MatrixRow, col: MatrixColumn): number {
  return row.cells[col.key]?.defectCount || 0
}

function levelLabel(level: string): string {
  return legendList.value.find((l) => l.level === level)?.label || level
}

function levelColor(level: string): string {
  const fromApi = legendList.value.find((l) => l.level === level)?.color
  if (fromApi) return fromApi
  const fallback: Record<string, string> = {
    FULL: '#16A34A',
    COMPATIBLE: '#2563EB',
    PARTIAL: '#F59E0B',
    INCOMPATIBLE: '#DC2626',
    UNTESTED: '#94A3B8',
    NOT_APPLICABLE: '#CBD5E1'
  }
  return fallback[level] || '#94A3B8'
}

function softBg(level: string): string {
  return `${levelColor(level)}18`
}

function cellStyle(level: string): Record<string, string> {
  const color = levelColor(level)
  if (level === 'UNTESTED') {
    return { background: 'transparent', borderColor: color, color }
  }
  if (level === 'NOT_APPLICABLE') {
    return { background: 'var(--bg-hover)', borderColor: 'var(--border-color)', color: 'var(--text-placeholder)' }
  }
  return { background: color, borderColor: color, color: '#fff' }
}

function legendBoxStyle(level: string, color: string): Record<string, string> {
  if (level === 'UNTESTED') return { background: 'transparent', borderColor: color }
  if (level === 'NOT_APPLICABLE') return { background: 'var(--bg-hover)', borderColor: 'var(--border-color)' }
  return { background: color, borderColor: color }
}

function terminalTypeLabel(code: string): string {
  return dictLabel(TERMINAL_TYPES, code)
}

// ---------------- 悬浮提示 ----------------
const tip = ref<{
  x: number
  y: number
  level: string
  model: string
  firmwareVersion: string
  terminal: string
  osVersion: string
  verifiedBy: string
  verifiedAt: string
  conclusion: string
} | null>(null)

function onCellEnter(e: MouseEvent, row: MatrixRow, col: MatrixColumn): void {
  hoverRow.value = row.key
  hoverCol.value = col.key
  const cell: MatrixCellDto | undefined = row.cells[col.key]
  tip.value = {
    x: e.clientX + 14,
    y: e.clientY + 14,
    level: cell?.level || 'UNTESTED',
    model: row.model,
    firmwareVersion: row.firmwareVersion,
    terminal: `${col.label} · ${col.sub}`,
    osVersion: col.sub,
    verifiedBy: cell?.verifiedBy || '',
    verifiedAt: cell?.verifiedAt || '',
    conclusion: cell?.conclusion || ''
  }
}

// ---------------- 下钻抽屉 ----------------
const drawerVisible = ref(false)
const activeRow = ref<MatrixRow | null>(null)
const activeCol = ref<MatrixColumn | null>(null)
const activeCell = ref<MatrixCellDto | null>(null)
const detail = ref<CompatibilityRecord | null>(null)
const detailLoading = ref(false)

const activeLevel = computed(() => activeCell.value?.level || 'UNTESTED')
const defectCount = computed(() => detail.value?.defectIds?.length ?? activeCell.value?.defectCount ?? 0)

async function openCell(row: MatrixRow, col: MatrixColumn): Promise<void> {
  activeRow.value = row
  activeCol.value = col
  activeCell.value = row.cells[col.key] || null
  detail.value = null
  quickForm.terminalModelId = col.key.split('__')[0]
  quickForm.terminalModel = col.label
  quickForm.osVersion = col.sub
  quickForm.level = row.cells[col.key]?.level && row.cells[col.key].level !== 'UNTESTED' ? row.cells[col.key].level : 'FULL'
  quickForm.conclusion = ''
  quickForm.issueDesc = ''
  quickForm.solution = ''
  quickFormRef.value?.clearValidate()
  drawerVisible.value = true

  if (activeCell.value?.recordId) {
    detailLoading.value = true
    try {
      detail.value = await compatApi.detail(activeCell.value.recordId)
    } catch {
      detail.value = null
    } finally {
      detailLoading.value = false
    }
  }
}

function goRecordDetail(): void {
  if (activeCell.value?.recordId) {
    router.push({ path: '/terminal/record', query: { id: activeCell.value.recordId } })
  }
}

function quickEdit(): void {
  ElMessage.info('已定位到兼容性记录，请在记录页调整等级与结论')
  goRecordDetail()
}

// ---------------- 快速登记 ----------------
const quickFormRef = ref<FormInstance>()
const quickSubmitting = ref(false)
const quickForm = reactive({
  terminalModelId: '',
  terminalModel: '',
  osVersion: '',
  level: 'FULL',
  conclusion: '',
  issueDesc: '',
  solution: ''
})

const quickRules: FormRules = {
  level: [requiredSelect('兼容等级')],
  conclusion: [required('验证结论')]
}

async function submitQuick(): Promise<void> {
  const valid = await quickFormRef.value?.validate().catch(() => false)
  if (!valid || !activeRow.value) return
  quickSubmitting.value = true
  try {
    await compatApi.create({
      productLineCode: activeRow.value.productLineCode,
      deviceModel: activeRow.value.model,
      firmwareVersion: activeRow.value.firmwareVersion,
      terminalModelId: quickForm.terminalModelId,
      terminalModel: quickForm.terminalModel,
      osVersion: quickForm.osVersion,
      level: quickForm.level,
      conclusion: quickForm.conclusion,
      issueDesc: quickForm.issueDesc,
      solution: quickForm.solution,
      status: 'PENDING_REVIEW'
    })
    ElMessage.success('兼容性记录已创建，等待审核')
    drawerVisible.value = false
    await Promise.all([loadMatrix(), loadCoverage()])
  } finally {
    quickSubmitting.value = false
  }
}

// ---------------- 筛选 ----------------
function handleSearch(): void {
  loadMatrix()
}

function handleReset(): void {
  Object.assign(filter, {
    productLineCode: [],
    deviceModel: [],
    firmwareVersion: '',
    terminalTypeCode: [],
    platform: [],
    level: []
  })
  rowLimit.value = 40
  loadMatrix()
}

async function loadOptions(): Promise<void> {
  const [models, versions] = await Promise.all([deviceApi.models(), deviceApi.firmwareVersions()])
  deviceModelOptions.value = models
  firmwareVersions.value = versions
}

onMounted(() => {
  loadOptions()
  loadMatrix()
  loadCoverage()
})
</script>

<style scoped lang="scss">
.matrix-card {
  padding-bottom: 4px;
}
.matrix-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 0 0 12px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 10px;
}
.matrix-toolbar__right {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--text-regular);

  &__item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  &__box {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    border: 1px solid transparent;
    display: inline-block;
  }
}

.matrix-viewport {
  position: relative;
  overflow: auto;
  max-height: 620px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
}
.matrix {
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12px;

  th,
  td {
    padding: 0;
    border-right: 1px solid var(--border-color);
    border-bottom: 1px solid var(--border-color);
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 3;
    background: var(--bg-container);
    font-weight: 500;
    color: var(--text-regular);
  }

  .corner {
    position: sticky;
    left: 0;
    top: 0;
    z-index: 5;
    min-width: 190px;
    width: 190px;
    padding: 8px 10px;
    text-align: left;
    background: var(--bg-container);

    &__title {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-primary);
    }
    &__sub {
      font-size: 11px;
      color: var(--text-placeholder);
      margin-top: 2px;
    }
  }

  .col-head {
    height: 62px;
    vertical-align: bottom;
    border-top: 1px solid var(--border-color);
    transition: background 0.15s;
    &.is-cross {
      background: var(--bg-hover);
    }
    &__inner {
      padding: 4px 5px;
      text-align: center;
    }
    &__label {
      font-size: 11px;
      line-height: 1.25;
      color: var(--text-primary);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
      max-height: 28px;
    }
    &__sub {
      font-size: 10px;
      color: var(--text-placeholder);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .row-head {
    position: sticky;
    left: 0;
    z-index: 2;
    background: var(--bg-container);
    width: 190px;
    min-width: 190px;
    max-width: 190px;
    padding: 6px 10px;
    text-align: left;
    transition: background 0.15s;

    &__model {
      font-size: 12.5px;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    &__sub {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
      font-size: 11px;
      color: var(--text-secondary);
    }
  }

  tbody tr:hover .row-head,
  tbody tr.is-cross .row-head {
    background: var(--bg-hover);
  }

  .mx-cell {
    width: 38px;
    min-width: 38px;
    height: 34px;
    text-align: center;
    vertical-align: middle;
    cursor: pointer;
    transition: background 0.12s;
    position: relative;

    &.is-cross {
      background: var(--bg-hover);
    }
    &.is-peak {
      outline: 2px solid var(--color-primary);
      outline-offset: -2px;
    }
    &:hover .mx-mark {
      transform: scale(1.12);
    }
  }

  .mx-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 5px;
    border: 1px solid transparent;
    font-size: 12px;
    line-height: 1;
    transition: transform 0.12s;
  }

  .mx-defect {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #7f1d1d;
    box-shadow: 0 0 0 1.5px var(--bg-container);
  }

  .matrix-empty {
    padding: 40px 0;
    text-align: center;
  }

  &.density-comfortable {
    .mx-cell {
      height: 42px;
      width: 46px;
      min-width: 46px;
    }
    .mx-mark {
      width: 28px;
      height: 28px;
      font-size: 14px;
    }
    .col-head {
      height: 74px;
    }
    .col-head__label {
      max-height: 42px;
      font-size: 11.5px;
    }
  }
}

.matrix-tip {
  position: fixed;
  z-index: 2200;
  pointer-events: none;
  min-width: 210px;
  max-width: 300px;
  padding: 10px 12px;
  background: var(--bg-elevated, var(--bg-container));
  border: 1px solid var(--border-color);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  font-size: 12px;
  line-height: 1.6;

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }
  &__level {
    font-weight: 600;
  }
  &__ver {
    color: var(--text-placeholder);
    font-size: 11px;
  }
  &__row {
    color: var(--text-regular);
  }
  &__conclusion {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px dashed var(--border-color);
    color: var(--text-secondary);
  }
}

.cell-detail {
  &__banner {
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 16px;
  }
  &__level {
    font-size: 16px;
    font-weight: 600;
  }
  &__combo {
    margin-top: 6px;
    font-size: 13px;
    color: var(--text-primary);
    .sep {
      color: var(--text-placeholder);
      margin: 0 4px;
    }
  }
  &__os {
    margin-top: 2px;
    font-size: 12px;
    color: var(--text-secondary);
  }
  &__desc {
    margin-bottom: 16px;
  }
  &__block {
    margin-bottom: 14px;
  }
  &__block-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 6px;
    padding-left: 8px;
    border-left: 3px solid var(--color-primary);
  }
  &__text {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--text-regular);
    white-space: pre-wrap;
    word-break: break-word;
  }
  &__actions {
    display: flex;
    gap: 10px;
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid var(--border-color);
  }
}
</style>
