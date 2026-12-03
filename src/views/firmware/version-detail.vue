<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="fw ? `${fw.model} ${fw.version}` : '固件详情'" :subtitle="fw ? `${fw.id} · ${fw.releaseNotes}` : ''" show-back>
      <template #badge>
        <AppStatusTag v-if="fw" dict="firmware_status" :value="fw.status" dot />
      </template>
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="router.push({ path: '/firmware/compare', query: { left: fw?.id } })">
          <el-icon><Switch /></el-icon>
          加入对比
        </el-button>
        <el-button type="primary" @click="goCreateOta">
          <el-icon><Upload /></el-icon>
          创建 OTA 任务
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header"><span class="title">版本信息</span></div>
          <el-descriptions v-if="fw" :column="3" border size="small">
            <el-descriptions-item label="版本号">{{ fw.version }}</el-descriptions-item>
            <el-descriptions-item label="设备型号">{{ fw.model }}</el-descriptions-item>
            <el-descriptions-item label="产品线">
              <AppStatusTag dict="product_line" :value="fw.productLineCode" />
            </el-descriptions-item>
            <el-descriptions-item label="固件类型">
              <AppStatusTag dict="firmware_type" :value="fw.type" />
            </el-descriptions-item>
            <el-descriptions-item label="发布状态">
              <AppStatusTag dict="firmware_status" :value="fw.status" />
            </el-descriptions-item>
            <el-descriptions-item label="文件大小">{{ formatFileSize(fw.fileSize) }}</el-descriptions-item>
            <el-descriptions-item label="最低硬件版本">{{ fw.minHardwareVersion }}</el-descriptions-item>
            <el-descriptions-item label="最低固件版本">{{ fw.minFirmwareVersion }}</el-descriptions-item>
            <el-descriptions-item label="覆盖率设备数">{{ fw.deviceCount }} 台</el-descriptions-item>
            <el-descriptions-item label="升级成功率">
              <span :style="{ color: rateColor(fw.upgradeSuccessRate) }">{{ formatPercent(fw.upgradeSuccessRate) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="下载量">{{ formatNumber(fw.downloadCount) }}</el-descriptions-item>
            <el-descriptions-item label="发布人">{{ fw.releasedBy }}</el-descriptions-item>
            <el-descriptions-item label="发布时间">{{ formatDateTime(fw.releasedAt) }}</el-descriptions-item>
            <el-descriptions-item label="MD5" :span="2"><span class="mono">{{ fw.md5 }}</span></el-descriptions-item>
            <el-descriptions-item label="SHA256" :span="3"><span class="mono break">{{ fw.sha256 }}</span></el-descriptions-item>
            <el-descriptions-item label="更新说明" :span="3">{{ fw.releaseNotes }}</el-descriptions-item>
          </el-descriptions>
        </div>

        <div class="app-card">
          <div class="app-card__header"><span class="title">变更日志</span></div>
          <el-timeline v-if="fw?.changeLog?.length" class="change-log">
            <el-timeline-item
              v-for="(c, i) in fw.changeLog"
              :key="i"
              :type="c.type === 'FIX' ? 'danger' : c.type === 'FEATURE' ? 'success' : 'primary'"
              :hollow="true"
            >
              <div class="log-item">
                <el-tag size="small" :type="c.type === 'FIX' ? 'danger' : c.type === 'FEATURE' ? 'success' : 'primary'" effect="light">
                  {{ c.type === 'FIX' ? '缺陷修复' : c.type === 'FEATURE' ? '新增功能' : '体验优化' }}
                </el-tag>
                <span class="desc">{{ c.desc }}</span>
              </div>
            </el-timeline-item>
          </el-timeline>
          <AppEmpty v-else description="暂无变更日志" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">关联兼容性记录</span>
            <el-button link type="primary" size="small" @click="gotoRecords">查看全部</el-button>
          </div>
          <AppTable :data="compatRecords" :loading="subLoading" :show-pagination="false" empty-text="暂无关联兼容性记录">
            <el-table-column prop="terminalModel" label="终端机型" min-width="180" />
            <el-table-column prop="osVersion" label="系统版本" width="150" />
            <el-table-column prop="level" label="兼容等级" width="120">
              <template #default="{ row }"><AppStatusTag dict="compat_level" :value="row.level" /></template>
            </el-table-column>
            <el-table-column prop="verifiedBy" label="验证人" width="110" />
            <el-table-column prop="verifiedAt" label="验证时间" width="170" />
          </AppTable>
        </div>
      </el-col>

      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">近 14 天升级趋势</span>
          </div>
          <AppChart
            :option="trendOption"
            :height="240"
            :loading="subLoading"
            :empty="!trend.length"
            empty-text="暂无升级数据"
          />
          <div class="trend-summary">
            <div class="item">
              <span class="label">累计成功</span>
              <span class="value tnum text-success">{{ formatNumber(trendTotal.success) }}</span>
            </div>
            <div class="item">
              <span class="label">累计失败</span>
              <span class="value tnum text-danger">{{ formatNumber(trendTotal.failed) }}</span>
            </div>
            <div class="item">
              <span class="label">成功率</span>
              <span class="value tnum" :style="{ color: rateColor(trendRate) }">{{ formatPercent(trendRate) }}</span>
            </div>
          </div>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">升级成功率构成</span>
          </div>
          <AppChart :option="coverOption" :height="230" :empty="!fw" />
        </div>

        <div class="app-card">
          <div class="app-card__header"><span class="title">关联 OTA 任务</span></div>
          <div v-if="otaTasks.length" class="ota-list">
            <div
              v-for="t in otaTasks"
              :key="t.id"
              class="ota-item"
              @click="router.push(`/firmware/ota-detail/${t.id}`)"
            >
              <div class="t">{{ t.name }}</div>
              <div class="m">
                <AppStatusTag dict="ota_status" :value="t.status" />
                <span class="tnum">{{ t.progress.success }}/{{ t.deviceTotal }}</span>
              </div>
            </div>
          </div>
          <AppEmpty v-else description="暂无关联 OTA 任务" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { compatApi, firmwareApi, otaApi } from '@/api/modules'
import { formatDateTime } from '@/utils/date'
import { formatFileSize, formatNumber, formatPercent } from '@/utils/format'
import type { CompatibilityRecord, Firmware, OtaTask } from '@/types/models'

defineOptions({ name: 'FirmwareDetail' })

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const subLoading = ref(false)
const fw = ref<Firmware>()
const trend = ref<{ date: string; success: number; failed: number }[]>([])
const compatRecords = ref<CompatibilityRecord[]>([])
const otaTasks = ref<OtaTask[]>([])

function rateColor(rate: number): string {
  if (rate >= 98) return 'var(--color-success)'
  if (rate >= 94) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

const trendTotal = computed(() => ({
  success: trend.value.reduce((s, i) => s + i.success, 0),
  failed: trend.value.reduce((s, i) => s + i.failed, 0)
}))

const trendRate = computed(() => {
  const total = trendTotal.value.success + trendTotal.value.failed
  return total ? Number(((trendTotal.value.success / total) * 100).toFixed(1)) : 0
})

const trendOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['成功', '失败'], right: 0, top: 0 },
  grid: { left: 8, right: 8, top: 34, bottom: 4, containLabel: true },
  xAxis: { type: 'category', data: trend.value.map((t) => t.date) },
  yAxis: { type: 'value' },
  series: [
    {
      name: '成功',
      type: 'bar',
      stack: 'total',
      barMaxWidth: 16,
      itemStyle: { color: 'var(--color-success)', borderRadius: [0, 0, 0, 0] },
      data: trend.value.map((t) => t.success)
    },
    {
      name: '失败',
      type: 'bar',
      stack: 'total',
      barMaxWidth: 16,
      itemStyle: { color: 'var(--color-danger)', borderRadius: [3, 3, 0, 0] },
      data: trend.value.map((t) => t.failed)
    }
  ]
}))

const coverOption = computed(() => {
  const rate = fw.value?.upgradeSuccessRate ?? 0
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['52%', '74%'],
        center: ['50%', '44%'],
        itemStyle: { borderWidth: 0 },
        label: {
          show: true,
          position: 'center',
          formatter: `{a|${rate}%}\n{b|升级成功率}`,
          rich: {
            a: { fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 26 },
            b: { fontSize: 12, color: 'var(--text-secondary)' }
          }
        },
        emphasis: { label: { show: true } },
        data: [
          { name: '升级成功', value: rate, itemStyle: { color: 'var(--color-success)' } },
          { name: '升级失败', value: Number((100 - rate).toFixed(1)), itemStyle: { color: 'var(--color-danger)' } }
        ]
      }
    ]
  }
})

async function load(): Promise<void> {
  const id = String(route.params.id)
  loading.value = true
  try {
    fw.value = await firmwareApi.detail(id)
  } finally {
    loading.value = false
  }
}

async function loadRelated(): Promise<void> {
  const f = fw.value
  if (!f) return
  subLoading.value = true
  try {
    const [t, records, tasks] = await Promise.all([
      firmwareApi.upgradeTrend(f.id),
      compatApi.records({ deviceModel: [f.model], firmwareVersion: [f.version], page: 1, pageSize: 8 }),
      otaApi.page({ keyword: f.version, page: 1, pageSize: 5 })
    ])
    trend.value = t
    compatRecords.value = records.list
    otaTasks.value = tasks.list
  } finally {
    subLoading.value = false
  }
}

function gotoRecords(): void {
  router.push({ path: '/terminal/record', query: { deviceModel: fw.value?.model, firmwareVersion: fw.value?.version } })
}

function goCreateOta(): void {
  router.push({ path: '/firmware/ota-create', query: { firmwareId: fw.value?.id } })
}

onMounted(async () => {
  await load()
  await loadRelated()
})

watch(
  () => route.params.id,
  async () => {
    await load()
    await loadRelated()
  }
)
</script>

<style scoped lang="scss">
.mono {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
  &.break {
    word-break: break-all;
  }
}
.change-log {
  padding-left: 4px;
  .log-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    .desc {
      font-size: 13px;
      color: var(--text-regular);
      line-height: 1.6;
    }
  }
}
.trend-summary {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
  .item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    .label {
      font-size: 12px;
      color: var(--text-secondary);
    }
    .value {
      font-size: 15px;
      font-weight: 600;
    }
  }
}
.ota-list {
  display: flex;
  flex-direction: column;
}
.ota-item {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color);
  cursor: pointer;
  &:last-child {
    border-bottom: none;
  }
  &:hover .t {
    color: var(--color-primary);
  }
  .t {
    font-size: 13px;
    color: var(--text-primary);
    margin-bottom: 6px;
    @include text-ellipsis(1);
  }
  .m {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    color: var(--text-secondary);
  }
}
</style>
