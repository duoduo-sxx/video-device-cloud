// ============================================================
// 字典缓存状态（页面统一从字典读取标签与颜色）
// ============================================================
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { systemApi } from '@/api/modules/system'
import type { DictItemModel } from '@/types/models'
import type { DictOption } from '@/types/enums'

export const useDictStore = defineStore('dict', () => {
  const cache = ref<Record<string, DictOption[]>>({})
  const loadedTypes = ref<string[]>([])

  async function loadType(code: string): Promise<DictOption[]> {
    if (cache.value[code]) return cache.value[code]
    const res = await systemApi.dictItems({ dictTypeCode: code, page: 1, pageSize: 200 })
    const options: DictOption[] = res.list.map((item: DictItemModel) => ({
      label: item.label,
      value: item.value,
      color: item.color || undefined
    }))
    cache.value[code] = options
    if (!loadedTypes.value.includes(code)) loadedTypes.value.push(code)
    return options
  }

  async function loadMany(codes: string[]): Promise<void> {
    await Promise.all(codes.map((c) => loadType(c)))
  }

  function get(code: string): DictOption[] {
    return cache.value[code] || []
  }

  function label(code: string, value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '-'
    return cache.value[code]?.find((d) => d.value === value)?.label || String(value)
  }

  function color(code: string, value: string | number | null | undefined): string {
    return cache.value[code]?.find((d) => d.value === value)?.color || 'var(--text-secondary)'
  }

  function reset(): void {
    cache.value = {}
    loadedTypes.value = []
  }

  return { cache, loadedTypes, loadType, loadMany, get, label, color, reset }
})
