<template>
  <div class="app-stat-card hover-lift">
    <div class="app-stat-card__icon" :style="{ background: softColor, color: accentColor }">
      <el-icon :size="22"><component :is="icon" /></el-icon>
    </div>
    <div class="app-stat-card__body">
      <div class="app-stat-card__label">
        {{ label }}
        <el-tooltip v-if="tip" :content="tip" placement="top">
          <el-icon class="tip"><QuestionFilled /></el-icon>
        </el-tooltip>
      </div>
      <div class="app-stat-card__value tnum">
        <span>{{ displayValue }}</span>
        <span v-if="suffix" class="suffix">{{ suffix }}</span>
      </div>
      <div v-if="trend !== undefined && trend !== null" class="app-stat-card__trend" :class="trend >= 0 ? 'up' : 'down'">
        <el-icon><component :is="trend >= 0 ? 'Top' : 'Bottom'" /></el-icon>
        <span class="tnum">{{ Math.abs(trend) }}%</span>
        <span class="text-secondary">较上期</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

defineOptions({ name: 'AppStatCard' })

const props = withDefaults(
  defineProps<{
    label: string
    value: number | string
    suffix?: string
    icon?: string
    color?: string
    trend?: number
    tip?: string
    /** 数字滚动动画 */
    animation?: boolean
    decimals?: number
  }>(),
  {
    icon: 'DataLine',
    color: 'var(--color-primary)',
    animation: true,
    decimals: 0
  }
)

const animated = ref(0)

const target = computed(() => {
  const v = typeof props.value === 'string' ? Number(props.value) : props.value
  return Number.isNaN(v) ? 0 : v
})

const displayValue = computed(() => {
  if (typeof props.value === 'string' && Number.isNaN(Number(props.value))) return props.value
  return animated.value.toLocaleString('zh-CN', {
    minimumFractionDigits: props.decimals,
    maximumFractionDigits: props.decimals
  })
})

function runAnimation(): void {
  if (!props.animation || typeof props.value === 'string') {
    animated.value = target.value
    return
  }
  const start = animated.value
  const end = target.value
  const duration = 600
  const startTime = performance.now()
  const step = (now: number) => {
    const progress = Math.min(1, (now - startTime) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    animated.value = Number((start + (end - start) * eased).toFixed(props.decimals))
    if (progress < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

watch(
  () => props.value,
  () => runAnimation(),
  { immediate: true }
)

const accentColor = computed(() => props.color)
const softColor = computed(() => {
  const c = props.color
  if (c.startsWith('var(')) return 'var(--bg-hover)'
  return `${c}1a`
})
</script>

<style scoped lang="scss">
.app-stat-card {
  @include card;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  height: 100%;
}
.app-stat-card__icon {
  width: 46px;
  height: 46px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.app-stat-card__body {
  min-width: 0;
  flex: 1;
}
.app-stat-card__label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 4px;
  .tip {
    font-size: 12px;
    cursor: help;
  }
}
.app-stat-card__value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.2;
  display: flex;
  align-items: baseline;
  gap: 2px;

  .suffix {
    font-size: 13px;
    font-weight: 400;
    color: var(--text-secondary);
    margin-left: 2px;
  }
}
.app-stat-card__trend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  margin-top: 4px;

  &.up {
    color: var(--color-success);
  }
  &.down {
    color: var(--color-danger);
  }
  .text-secondary {
    margin-left: 2px;
  }
}
</style>
