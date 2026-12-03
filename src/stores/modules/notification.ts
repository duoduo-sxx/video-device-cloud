// ============================================================
// 消息通知状态
// ============================================================
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { systemApi } from '@/api/modules/system'
import type { Notification } from '@/types/models'

export const useNotificationStore = defineStore('notification', () => {
  const unreadCount = ref(0)
  const list = ref<Notification[]>([])
  const loading = ref(false)

  async function fetchUnreadCount(): Promise<void> {
    const res = await systemApi.unreadCount()
    unreadCount.value = res.count
  }

  async function fetchList(params: Record<string, unknown> = {}): Promise<void> {
    loading.value = true
    try {
      const res = await systemApi.notifications({ page: 1, pageSize: 20, ...params })
      list.value = res.list
    } finally {
      loading.value = false
    }
  }

  async function markRead(ids: string[] = []): Promise<void> {
    await systemApi.markRead(ids)
    if (ids.length === 0) {
      list.value = list.value.map((n) => ({ ...n, read: true }))
      unreadCount.value = 0
    } else {
      list.value = list.value.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))
      unreadCount.value = Math.max(0, unreadCount.value - ids.length)
    }
  }

  return { unreadCount, list, loading, fetchUnreadCount, fetchList, markRead }
})
