<template>
  <el-config-provider :locale="zhCn" :size="appStore.tableDensity">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useAppStore } from '@/stores/modules/app'

defineOptions({ name: 'App' })

const appStore = useAppStore()

onMounted(() => {
  appStore.initTheme()
})
</script>
