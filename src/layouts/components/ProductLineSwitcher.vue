<template>
  <el-select
    :model-value="appStore.productLineCode"
    placeholder="全部产品线"
    clearable
    size="default"
    class="product-line-switcher"
    @update:model-value="onChange"
  >
    <template #prefix>
      <el-icon><Connection /></el-icon>
    </template>
    <el-option label="全部产品线" value="" />
    <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value">
      <span class="dot" :style="{ background: p.color }" />
      <span>{{ p.label }}</span>
    </el-option>
  </el-select>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores/modules/app'
import { PRODUCT_LINES } from '@/types/enums'

defineOptions({ name: 'ProductLineSwitcher' })

const appStore = useAppStore()

function onChange(value: string): void {
  appStore.setProductLine(value || '')
}
</script>

<style scoped lang="scss">
.product-line-switcher {
  width: 148px;
  :deep(.el-select__wrapper) {
    box-shadow: none;
    background: var(--bg-hover);
  }
}
.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 8px;
  vertical-align: middle;
}
</style>
