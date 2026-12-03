<template>
  <div class="app-chart" :style="{ height: typeof height === 'number' ? `${height}px` : height }">
    <!-- echarts 专用挂载点：必须是独立空节点。zrender 的 canvas Painter
         在 init/refresh/dispose 时会执行 root.innerHTML = ''，若挂载点内
         含有 v-if 等 vdom 管理的节点（如加载遮罩），会被命令式摘除，
         导致 vdom 与真实 DOM 失同步，后续 patch 抛 insertBefore of null，
         页面渲染中断并永久卡死（切路由无响应）。 -->
    <div ref="canvasRef" class="app-chart__canvas"></div>
    <div v-if="loading" class="app-chart__mask">
      <el-icon class="is-loading"><Loading /></el-icon>
      <span>加载中…</span>
    </div>
    <div v-else-if="empty" class="app-chart__empty">
      <AppEmpty :description="emptyText" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useTheme } from '@/composables/useTheme'
import AppEmpty from './AppEmpty.vue'

const props = withDefaults(
  defineProps<{
    option: Record<string, unknown>
    height?: number | string
    loading?: boolean
    empty?: boolean
    emptyText?: string
  }>(),
  {
    height: 300,
    loading: false,
    empty: false,
    emptyText: '暂无数据'
  }
)

const canvasRef = ref<HTMLElement>()
let chart: echarts.ECharts | null = null
const { chartTextColor, chartAxisColor, chartSplitColor, chartTooltipBg, chartTooltipBorder, chartPalette, isDark } = useTheme()

/** 自动补全主题与通用样式 */
const mergedOption = computed(() => {
  const base = { ...(props.option as Record<string, unknown>) }
  const textStyle = { color: chartTextColor.value, fontFamily: 'inherit', fontSize: 12 }
  const tooltip = {
    backgroundColor: chartTooltipBg.value,
    borderColor: chartTooltipBorder.value,
    textStyle: { color: chartTextColor.value, fontSize: 12 },
    extraCssText: 'box-shadow: 0 4px 12px rgba(0,0,0,.12); border-radius: 8px;',
    ...((base.tooltip as Record<string, unknown>) || {})
  }

  const patchAxis = (axis: unknown): unknown => {
    if (!axis) return axis
    const apply = (a: Record<string, unknown>) => ({
      axisLine: { lineStyle: { color: chartAxisColor.value } },
      axisTick: { lineStyle: { color: chartAxisColor.value } },
      axisLabel: { color: chartTextColor.value, ...((a.axisLabel as Record<string, unknown>) || {}) },
      splitLine: { lineStyle: { color: chartSplitColor.value, type: 'dashed' } },
      ...a
    })
    return Array.isArray(axis) ? axis.map((a) => apply(a as Record<string, unknown>)) : apply(axis as Record<string, unknown>)
  }

  const color = (base.color as string[]) || chartPalette.value

  return {
    color,
    textStyle,
    tooltip,
    grid: { left: 12, right: 18, top: 36, bottom: 8, containLabel: true, ...((base.grid as Record<string, unknown>) || {}) },
    ...base,
    xAxis: patchAxis(base.xAxis),
    yAxis: patchAxis(base.yAxis),
    legend: base.legend
      ? { textStyle: { color: chartTextColor.value }, ...(base.legend as Record<string, unknown>) }
      : undefined
  } as echarts.EChartsOption
})

function render(): void {
  if (!canvasRef.value) return
  if (!chart) {
    chart = echarts.init(canvasRef.value, undefined, { renderer: 'canvas' })
  }
  chart.setOption(mergedOption.value, true)
  chart.resize()
}

function resize(): void {
  chart?.resize()
}

onMounted(() => {
  nextTick(render)
  window.addEventListener('resize', resize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  chart?.dispose()
  chart = null
})

watch(
  () => [props.option, props.loading, props.empty, isDark.value],
  () => {
    nextTick(render)
  },
  { deep: true }
)

defineExpose({ resize, getInstance: () => chart })
</script>

<style scoped lang="scss">
.app-chart {
  position: relative;
  width: 100%;
}
.app-chart__canvas {
  width: 100%;
  height: 100%;
}
.app-chart__mask,
.app-chart__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  gap: 8px;
  background: var(--bg-container);
  z-index: 2;
  font-size: 13px;
}
</style>
