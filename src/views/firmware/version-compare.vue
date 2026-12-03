<template>
  <div class="page-container">
    <AppPageHeader title="版本对比" subtitle="对比两个固件版本的属性差异与变更内容" show-back>
      <template #actions>
        <el-button @click="loadCompare" :disabled="!leftId || !rightId" :loading="loading">
          <el-icon><Refresh /></el-icon>
          重新对比
        </el-button>
      </template>
    </AppPageHeader>

    <div class="app-card">
      <el-row :gutter="16" align="middle">
        <el-col :xs="24" :sm="11">
          <div class="picker">
            <span class="label">基准版本</span>
            <el-select v-model="leftId" placeholder="请选择设备型号与版本" filterable style="width: 100%" @change="loadCompare">
              <el-option-group v-for="g in groupedOptions" :key="g.model" :label="g.model">
                <el-option v-for="f in g.items" :key="f.id" :label="`${f.version}（${typeLabel(f.type)}）`" :value="f.id" />
              </el-option-group>
            </el-select>
          </div>
        </el-col>
        <el-col :xs="24" :sm="2" class="swap-col">
          <el-button circle @click="swap">
            <el-icon><Sort /></el-icon>
          </el-button>
        </el-col>
        <el-col :xs="24" :sm="11">
          <div class="picker">
            <span class="label">对比版本</span>
            <el-select v-model="rightId" placeholder="请选择设备型号与版本" filterable style="width: 100%" @change="loadCompare">
              <el-option-group v-for="g in groupedOptions" :key="g.model" :label="g.model">
                <el-option v-for="f in g.items" :key="f.id" :label="`${f.version}（${typeLabel(f.type)}）`" :value="f.id" />
              </el-option-group>
            </el-select>
          </div>
        </el-col>
      </el-row>
    </div>

    <div v-if="!result" class="app-card">
      <AppEmpty description="请选择两个固件版本后开始对比" />
    </div>

    <template v-else>
      <div class="app-card">
        <div class="app-card__header"><span class="title">版本属性对比</span></div>
        <el-table :data="rows" border size="default" :cell-class-name="cellClass">
          <el-table-column prop="label" label="对比项" width="180" />
          <el-table-column prop="left" label="基准版本" min-width="180">
            <template #default="{ row }">
              <span :class="{ diff: row.diff }">{{ row.left }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="right" label="对比版本" min-width="180">
            <template #default="{ row }">
              <span :class="{ diff: row.diff }">{{ row.right }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="delta" label="差异" width="200">
            <template #default="{ row }">
              <span class="delta" :class="row.trend">{{ row.delta }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="12">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">仅基准版本包含</span>
              <el-tag size="small" type="info">{{ result.onlyLeft.length }} 项</el-tag>
            </div>
            <el-timeline v-if="result.onlyLeft.length">
              <el-timeline-item v-for="(c, i) in result.onlyLeft" :key="i" :type="typeTag(c.type)" :hollow="true">
                <div class="log-item">
                  <el-tag size="small" :type="typeTag(c.type)" effect="light">{{ typeLabel(c.type) }}</el-tag>
                  <span>{{ c.desc }}</span>
                </div>
              </el-timeline-item>
            </el-timeline>
            <AppEmpty v-else description="无独有变更" />
          </div>
        </el-col>
        <el-col :xs="24" :lg="12">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">仅对比版本包含</span>
              <el-tag size="small" type="success">{{ result.onlyRight.length }} 项</el-tag>
            </div>
            <el-timeline v-if="result.onlyRight.length">
              <el-timeline-item v-for="(c, i) in result.onlyRight" :key="i" :type="typeTag(c.type)" :hollow="true">
                <div class="log-item">
                  <el-tag size="small" :type="typeTag(c.type)" effect="light">{{ typeLabel(c.type) }}</el-tag>
                  <span>{{ c.desc }}</span>
                </div>
              </el-timeline-item>
            </el-timeline>
            <AppEmpty v-else description="无独有变更" />
          </div>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { firmwareApi } from '@/api/modules'
import { formatDateTime } from '@/utils/date'
import { formatFileSize, formatNumber, formatPercent } from '@/utils/format'

defineOptions({ name: 'FirmwareCompare' })

interface CompareSide {
  id: string
  version: string
  model: string
  type: string
  status: string
  fileSize: number
  releasedAt: string
  downloadCount: number
  upgradeSuccessRate: number
}

interface CompareResult {
  left: CompareSide
  right: CompareSide
  onlyLeft: { type: 'FEATURE' | 'FIX' | 'OPTIMIZE'; desc: string }[]
  onlyRight: { type: 'FEATURE' | 'FIX' | 'OPTIMIZE'; desc: string }[]
  sizeDiff: number
}

/** 下拉可选固件（接口返回 Partial，此处补全必需字段以用于选择器绑定） */
interface FirmwareOption {
  id: string
  model: string
  version: string
  type: string
  status: string
  fileSize: number
}

const route = useRoute()

const loading = ref(false)
const leftId = ref(String(route.query.left || ''))
const rightId = ref(String(route.query.right || ''))
const result = ref<CompareResult>()
const options = ref<FirmwareOption[]>([])

const groupedOptions = computed(() => {
  const map = new Map<string, FirmwareOption[]>()
  options.value.forEach((f) => {
    const model = f.model || '其他'
    if (!map.has(model)) map.set(model, [])
    map.get(model)!.push(f)
  })
  return Array.from(map.entries()).map(([model, items]) => ({ model, items }))
})

function typeLabel(type?: string): string {
  const map: Record<string, string> = { RELEASE: '正式版', BETA: '公测版', HOTFIX: '热修复', PATCH: '补丁' }
  return map[type || ''] || type || '-'
}

function typeTag(type: string): 'success' | 'danger' | 'primary' {
  return type === 'FIX' ? 'danger' : type === 'FEATURE' ? 'success' : 'primary'
}

const rows = computed(() => {
  const r = result.value
  if (!r) return []
  const rateDiff = Number((r.right.upgradeSuccessRate - r.left.upgradeSuccessRate).toFixed(1))
  return [
    { label: '设备型号', left: r.left.model, right: r.right.model, diff: r.left.model !== r.right.model, delta: r.left.model === r.right.model ? '一致' : '跨型号对比', trend: '' },
    { label: '版本号', left: r.left.version, right: r.right.version, diff: r.left.version !== r.right.version, delta: r.left.version === r.right.version ? '一致' : `→ ${r.right.version}`, trend: '' },
    { label: '固件类型', left: typeLabel(r.left.type), right: typeLabel(r.right.type), diff: r.left.type !== r.right.type, delta: r.left.type === r.right.type ? '一致' : '类型变更', trend: '' },
    { label: '发布状态', left: r.left.status, right: r.right.status, diff: r.left.status !== r.right.status, delta: r.left.status === r.right.status ? '一致' : '状态变更', trend: '' },
    {
      label: '文件大小',
      left: formatFileSize(r.left.fileSize),
      right: formatFileSize(r.right.fileSize),
      diff: r.left.fileSize !== r.right.fileSize,
      delta: `${r.sizeDiff >= 0 ? '+' : '-'}${formatFileSize(Math.abs(r.sizeDiff))}`,
      trend: r.sizeDiff > 0 ? 'up' : r.sizeDiff < 0 ? 'down' : ''
    },
    {
      label: '升级成功率',
      left: formatPercent(r.left.upgradeSuccessRate),
      right: formatPercent(r.right.upgradeSuccessRate),
      diff: r.left.upgradeSuccessRate !== r.right.upgradeSuccessRate,
      delta: `${rateDiff >= 0 ? '+' : ''}${rateDiff}%`,
      trend: rateDiff > 0 ? 'up' : rateDiff < 0 ? 'down' : ''
    },
    {
      label: '下载量',
      left: formatNumber(r.left.downloadCount),
      right: formatNumber(r.right.downloadCount),
      diff: r.left.downloadCount !== r.right.downloadCount,
      delta: `${r.right.downloadCount - r.left.downloadCount >= 0 ? '+' : ''}${formatNumber(r.right.downloadCount - r.left.downloadCount)}`,
      trend: r.right.downloadCount > r.left.downloadCount ? 'up' : 'down'
    },
    { label: '发布时间', left: formatDateTime(r.left.releasedAt, 'YYYY-MM-DD'), right: formatDateTime(r.right.releasedAt, 'YYYY-MM-DD'), diff: r.left.releasedAt !== r.right.releasedAt, delta: '', trend: '' }
  ]
})

function cellClass({ columnIndex }: { columnIndex: number }): string {
  return columnIndex === 0 ? 'compare-label' : ''
}

function swap(): void {
  const t = leftId.value
  leftId.value = rightId.value
  rightId.value = t
  loadCompare()
}

async function loadOptions(): Promise<void> {
  options.value = (await firmwareApi.byModel()) as unknown as FirmwareOption[]
}

async function loadCompare(): Promise<void> {
  if (!leftId.value || !rightId.value) return
  if (leftId.value === rightId.value) {
    ElMessage.warning('请选择两个不同的固件版本')
    return
  }
  loading.value = true
  try {
    result.value = (await firmwareApi.compare(leftId.value, rightId.value)) as unknown as CompareResult
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await loadOptions()
  if (leftId.value && rightId.value) await loadCompare()
})
</script>

<style scoped lang="scss">
.picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  .label {
    font-size: 13px;
    color: var(--text-secondary);
  }
}
.swap-col {
  display: flex;
  justify-content: center;
  padding-top: 24px;
}
:deep(.el-table) {
  .diff {
    color: var(--color-warning);
    font-weight: 600;
  }
  .delta {
    font-size: 13px;
    &.up {
      color: var(--color-success);
    }
    &.down {
      color: var(--color-danger);
    }
  }
}
.log-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  color: var(--text-regular);
  line-height: 1.6;
}
</style>
