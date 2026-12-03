<template>
  <el-dropdown trigger="click" @command="onCommand">
    <div class="user-dropdown">
      <el-avatar :size="28" class="avatar">
        {{ userStore.name.slice(0, 1) }}
      </el-avatar>
      <div class="info">
        <span class="name">{{ userStore.name }}</span>
        <span class="role">{{ userStore.roleNames.join(' / ') }}</span>
      </div>
      <el-icon class="arrow"><ArrowDown /></el-icon>
    </div>
    <template #dropdown>
      <el-dropdown-menu>
        <div class="dropdown-header">
          <div class="n">{{ userStore.userInfo?.name }}</div>
          <div class="d">{{ userStore.userInfo?.deptName }} · {{ userStore.userInfo?.username }}</div>
        </div>
        <el-dropdown-item command="profile">
          <el-icon><User /></el-icon>个人中心
        </el-dropdown-item>
        <el-dropdown-item command="password">
          <el-icon><Lock /></el-icon>修改密码
        </el-dropdown-item>
        <el-dropdown-item command="preference">
          <el-icon><Operation /></el-icon>偏好设置
        </el-dropdown-item>
        <el-dropdown-item divided command="logout">
          <el-icon><SwitchButton /></el-icon>退出登录
        </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/modules/user'
import { useTagsViewStore } from '@/stores/modules/tagsView'
import { resetRouteState } from '@/router/guard'

defineOptions({ name: 'UserDropdown' })

const router = useRouter()
const userStore = useUserStore()
const tagsStore = useTagsViewStore()

async function onCommand(command: string): Promise<void> {
  if (command === 'profile') router.push('/profile')
  else if (command === 'password') router.push('/profile/password')
  else if (command === 'preference') router.push('/profile')
  else if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出当前账号吗？未保存的内容将会丢失。', '退出登录', {
        type: 'warning',
        confirmButtonText: '确定退出',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    userStore.logout()
    tagsStore.reset()
    resetRouteState()
    ElMessage.success('已安全退出')
    router.push('/login')
  }
}
</script>

<style scoped lang="scss">
.user-dropdown {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 8px;
  transition: background 0.2s;
  &:hover {
    background: var(--bg-hover);
  }
  .avatar {
    background: var(--color-primary);
    color: #fff;
    font-size: 13px;
    flex-shrink: 0;
  }
  .info {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    .name {
      font-size: 13px;
      color: var(--text-primary);
      font-weight: 500;
    }
    .role {
      font-size: 11px;
      color: var(--text-secondary);
      max-width: 120px;
      @include text-ellipsis(1);
    }
  }
  .arrow {
    color: var(--text-secondary);
    font-size: 12px;
  }
}
:deep(.dropdown-header) {
  padding: 8px 16px 6px;
  .n {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
  }
  .d {
    font-size: 12px;
    color: var(--text-secondary);
    margin-top: 2px;
  }
}

@media (max-width: 1200px) {
  .user-dropdown .info {
    display: none;
  }
}
</style>
