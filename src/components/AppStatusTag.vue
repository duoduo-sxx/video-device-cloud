<template>
  <el-tag v-if="!dot" :type="tagType" :effect="effect" size="small" class="app-status-tag" disable-transitions>
    {{ text }}
  </el-tag>
  <span v-else class="app-status-dot">
    <i class="dot" :style="{ background: dotColor }" />
    <span>{{ text }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDict, BUILTIN_DICTS } from '@/composables/useDict'
import { dictLabel, dictType as dictTypeOf, dictColor } from '@/types/enums'

defineOptions({ name: 'AppStatusTag' })

const props = withDefaults(
  defineProps<{
    /** 字典编码，如 device_status */
    dict: string
    value: string | number | null | undefined
    /** 是否显示为圆点样式 */
    dot?: boolean
    effect?: 'dark' | 'light' | 'plain'
    /** 自定义文案 */
    text?: string
  }>(),
  {
    dot: false,
    effect: 'light'
  }
)

const dictApi = useDict(props.dict)
const builtin = BUILTIN_DICTS[props.dict] || []

const text = computed(() => {
  if (props.text) return props.text
  const v = props.value
  if (v === null || v === undefined || v === '') return '-'
  if (builtin.length) {
    const fromBuiltin = dictLabel(builtin, v)
    if (fromBuiltin !== String(v)) return fromBuiltin
  }
  return dictApi.label(v)
})

const tagType = computed(() => (builtin.length ? dictTypeOf(builtin, props.value) : dictApi.tagType(props.value)))

const dotColor = computed(() => (builtin.length ? dictColor(builtin, props.value) : dictApi.color(props.value)))
</script>

<style scoped lang="scss">
.app-status-tag {
  border-radius: 4px;
}
.app-status-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-regular);
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    display: inline-block;
  }
}
</style>
