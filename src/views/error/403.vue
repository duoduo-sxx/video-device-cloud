<template>
  <div class="error-page">
    <div class="error-page__code">403</div>
    <h2 class="error-page__title">抱歉，你没有访问该页面的权限</h2>
    <p class="error-page__desc">
      当前账号角色为「{{ userStore.roleNames.join(' / ') || '未知角色' }}」，如需访问请联系系统管理员开通相应权限。
    </p>
    <div class="error-page__actions">
      <el-button type="primary" @click="router.push('/dashboard')">返回工作台</el-button>
      <el-button @click="router.back()">返回上一页</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/modules/user'

defineOptions({ name: 'ForbiddenPage' })

const router = useRouter()
const userStore = useUserStore()
</script>

<style scoped lang="scss">
.error-page {
  height: 100%;
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px;
}
.error-page__code {
  font-size: 96px;
  font-weight: 700;
  line-height: 1;
  background: linear-gradient(135deg, var(--color-primary), #8b5cf6);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.error-page__title {
  margin: 12px 0 0;
  font-size: 18px;
  color: var(--text-primary);
}
.error-page__desc {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--text-secondary);
  text-align: center;
  max-width: 520px;
  line-height: 1.7;
}
</style>
