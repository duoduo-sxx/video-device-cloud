<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="width"
    :top="top"
    :close-on-click-modal="false"
    :destroy-on-close="destroyOnClose"
    append-to-body
    class="app-dialog"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="emit('closed')"
  >
    <div v-loading="loading" class="app-dialog__body">
      <slot />
    </div>
    <template v-if="showFooter" #footer>
      <div class="app-dialog__footer">
        <slot name="footer-left" />
        <div class="right">
          <el-button @click="emit('update:modelValue', false)">{{ cancelText }}</el-button>
          <el-button type="primary" :loading="confirmLoading" @click="emit('confirm')">
            {{ confirmText }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
defineOptions({ name: 'AppDialog' })

withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    width?: string | number
    top?: string
    loading?: boolean
    confirmLoading?: boolean
    confirmText?: string
    cancelText?: string
    showFooter?: boolean
    destroyOnClose?: boolean
  }>(),
  {
    width: '620px',
    top: '8vh',
    loading: false,
    confirmLoading: false,
    confirmText: '确定',
    cancelText: '取消',
    showFooter: true,
    destroyOnClose: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm'): void
  (e: 'closed'): void
}>()
</script>

<style scoped lang="scss">
.app-dialog__body {
  max-height: 66vh;
  overflow-y: auto;
  padding-right: 4px;
}
.app-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  .right {
    margin-left: auto;
    display: flex;
    gap: 8px;
  }
}
</style>
