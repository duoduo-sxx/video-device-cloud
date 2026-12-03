<template>
  <div class="app-empty">
    <div class="app-empty__icon" v-html="iconSvg" />
    <p class="app-empty__desc">{{ description }}</p>
    <div v-if="$slots.default" class="app-empty__action">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    description?: string
    type?: 'default' | 'search' | 'error'
  }>(),
  {
    description: '暂无数据',
    type: 'default'
  }
)

const iconSvg = `<svg width="96" height="72" viewBox="0 0 96 72" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="16" width="76" height="44" rx="8" fill="var(--bg-hover)" stroke="var(--border-color)"/>
  <rect x="22" y="28" width="30" height="6" rx="3" fill="var(--border-color)"/>
  <rect x="22" y="42" width="52" height="6" rx="3" fill="var(--border-color)"/>
  <circle cx="70" cy="31" r="7" fill="none" stroke="var(--border-color)" stroke-width="2.5"/>
  <path d="M75.5 36.5L82 43" stroke="var(--border-color)" stroke-width="2.5" stroke-linecap="round"/>
</svg>`
</script>

<style scoped lang="scss">
.app-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: var(--text-secondary);
}
.app-empty__icon {
  line-height: 0;
  margin-bottom: 12px;
  opacity: 0.9;
}
.app-empty__desc {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--text-secondary);
}
.app-empty__action {
  margin-top: 4px;
}
</style>
