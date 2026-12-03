<template>
  <el-popover placement="bottom-end" :width="360" trigger="click" popper-class="notice-popper">
    <template #reference>
      <el-badge :value="store.unreadCount" :hidden="store.unreadCount === 0" :max="99" class="notice-badge">
        <el-button link class="notice-btn">
          <el-icon :size="18"><Bell /></el-icon>
        </el-button>
      </el-badge>
    </template>

    <div class="notice-panel">
      <div class="notice-panel__header">
        <span class="title">消息通知</span>
        <el-button link type="primary" size="small" :disabled="store.unreadCount === 0" @click="readAll">
          全部已读
        </el-button>
      </div>
      <el-scrollbar max-height="330px">
        <div v-if="!store.list.length" class="notice-panel__empty">暂无消息</div>
        <div
          v-for="item in store.list"
          :key="item.id"
          class="notice-item"
          :class="{ unread: !item.read }"
          @click="open(item)"
        >
          <div class="notice-item__dot" :style="{ background: levelColor(item.level) }" />
          <div class="notice-item__body">
            <div class="notice-item__title">
              <AppStatusTag :dict="'notification_type'" :value="item.type" />
              <span class="t">{{ item.title }}</span>
            </div>
            <p class="notice-item__content">{{ item.content }}</p>
            <span class="notice-item__time">{{ fromNow(item.createdAt) }}</span>
          </div>
        </div>
      </el-scrollbar>
      <div class="notice-panel__footer">
        <el-button link type="primary" size="small" @click="goList">查看全部消息</el-button>
      </div>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useNotificationStore } from '@/stores/modules/notification'
import { NOTIFICATION_LEVEL } from '@/types/enums'
import { fromNow } from '@/utils/date'
import type { Notification } from '@/types/models'

defineOptions({ name: 'NotificationCenter' })

const store = useNotificationStore()
const router = useRouter()

function levelColor(level: string): string {
  return NOTIFICATION_LEVEL.find((l) => l.value === level)?.color || 'var(--color-primary)'
}

async function readAll(): Promise<void> {
  await store.markRead([])
  ElMessage.success('已全部标记为已读')
}

function open(item: Notification): void {
  if (!item.read) store.markRead([item.id])
  if (item.type === 'WORKORDER' && item.bizId) {
    router.push(`/service/workorder-detail/${item.bizId}`)
  } else if (item.type === 'OTA' && item.bizId) {
    router.push(`/firmware/ota-detail/${item.bizId}`)
  } else {
    router.push('/system/notification')
  }
}

function goList(): void {
  router.push('/system/notification')
}

onMounted(() => {
  store.fetchUnreadCount()
  store.fetchList({ pageSize: 10 })
})
</script>

<style scoped lang="scss">
.notice-badge {
  :deep(.el-badge__content) {
    top: 6px;
    right: 10px;
  }
}
.notice-btn {
  color: var(--text-regular);
  font-size: 18px;
  &:hover {
    color: var(--color-primary);
  }
}
.notice-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-color-light);
  .title {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }
}
.notice-panel__empty {
  padding: 32px 0;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}
.notice-item {
  display: flex;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--border-color-light);
  cursor: pointer;
  transition: background 0.2s;
  &:hover {
    background: var(--bg-hover);
  }
  &.unread .notice-item__title .t {
    font-weight: 600;
  }
}
.notice-item__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}
.notice-item__body {
  min-width: 0;
  flex: 1;
}
.notice-item__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-primary);
  .t {
    @include text-ellipsis(1);
  }
}
.notice-item__content {
  margin: 4px 0 2px;
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
  @include text-ellipsis(2);
}
.notice-item__time {
  font-size: 12px;
  color: var(--text-placeholder);
}
.notice-panel__footer {
  padding-top: 8px;
  text-align: center;
  border-top: 1px solid var(--border-color-light);
}
</style>
