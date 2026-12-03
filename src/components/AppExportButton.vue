<template>
  <el-button :loading="loading" :type="type" :plain="plain" @click="handleExport">
    <el-icon><Download /></el-icon>
    <span>{{ text }}</span>
  </el-button>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { exportCsv } from '@/utils/download'

defineOptions({ name: 'AppExportButton' })

const props = withDefaults(
  defineProps<{
    /** 获取全部导出数据 */
    fetch: () => Promise<Record<string, unknown>[]>
    columns: { key: string; label: string; formatter?: (row: never) => string | number }[]
    filename: string
    text?: string
    type?: 'primary' | 'default' | 'success' | 'warning' | 'danger' | 'info'
    plain?: boolean
    disabled?: boolean
  }>(),
  {
    text: '导出',
    type: 'default',
    plain: true,
    disabled: false
  }
)

const emit = defineEmits<{ (e: 'exported', count: number): void }>()

const loading = ref(false)

async function handleExport(): Promise<void> {
  if (props.disabled) return
  loading.value = true
  try {
    const rows = await props.fetch()
    if (!rows.length) {
      ElMessage.warning('当前条件下没有可导出的数据')
      return
    }
    exportCsv(rows, props.columns as never, props.filename)
    ElMessage.success(`已导出 ${rows.length} 条数据`)
    emit('exported', rows.length)
  } catch {
    ElMessage.error('导出失败，请稍后重试')
  } finally {
    loading.value = false
  }
}
</script>
