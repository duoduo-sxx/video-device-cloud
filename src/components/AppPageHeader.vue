<template>
  <div class="app-page-header">
    <div class="app-page-header__main">
      <div class="app-page-header__left">
        <el-button v-if="showBack" link class="back-btn" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回</span>
        </el-button>
        <div class="titles">
          <div class="title">
            <slot name="title">{{ title }}</slot>
            <slot name="badge" />
          </div>
          <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
        </div>
      </div>
      <div class="app-page-header__right">
        <slot name="actions" />
      </div>
    </div>
    <div v-if="$slots.extra" class="app-page-header__extra">
      <slot name="extra" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

defineOptions({ name: 'AppPageHeader' })

withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    showBack?: boolean
  }>(),
  {
    showBack: false
  }
)

const router = useRouter()

function goBack(): void {
  if (window.history.length > 1) router.back()
  else router.push('/')
}
</script>

<style scoped lang="scss">
.app-page-header {
  margin-bottom: 16px;
}
.app-page-header__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.app-page-header__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.back-btn {
  color: var(--text-secondary);
  font-weight: 400;
  &:hover {
    color: var(--color-primary);
  }
}
.titles {
  min-width: 0;
}
.title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: $font-size-h1;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.4;
}
.subtitle {
  margin: 4px 0 0;
  font-size: $font-size-caption;
  color: var(--text-secondary);
}
.app-page-header__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.app-page-header__extra {
  margin-top: 12px;
}
</style>
