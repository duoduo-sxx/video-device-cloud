<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAppStore } from '@/stores/modules/app'

defineOptions({ name: 'BlankLayout' })

const appStore = useAppStore()

onMounted(() => {
  appStore.initTheme()
})
</script>
