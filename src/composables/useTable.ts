// ============================================================
// 列表页通用逻辑：查询 / 分页 / 排序 / 选择 / 重置
// ============================================================
import { computed, reactive, ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { PageResult } from '@/types/models'
import { exportCsv } from '@/utils/download'

export interface UseTableOptions<T> {
  /** 数据加载函数 */
  fetcher: (params: Record<string, unknown>) => Promise<PageResult<T>>
  /** 初始查询条件 */
  initialQuery?: Record<string, unknown>
  /** 是否立即加载 */
  immediate?: boolean
  /** 默认每页条数 */
  defaultPageSize?: number
  /** 默认排序 */
  defaultSort?: { field: string; order: 'asc' | 'desc' }
}

export function useTable<T>(options: UseTableOptions<T>) {
  const { fetcher, initialQuery = {}, immediate = true, defaultPageSize = 20, defaultSort } = options

  const loading = ref(false)
  const list = ref([]) as unknown as Ref<T[]>
  const total = ref(0)
  const selection = ref([]) as unknown as Ref<T[]>

  const query = reactive<Record<string, unknown>>({
    page: 1,
    pageSize: defaultPageSize,
    sortBy: defaultSort?.field,
    sortOrder: defaultSort?.order,
    ...JSON.parse(JSON.stringify(initialQuery))
  })

  const selectedIds = computed(() =>
    selection.value.map((i) => String((i as unknown as { id?: string }).id || ''))
  )

  async function load(): Promise<void> {
    loading.value = true
    try {
      const res = await fetcher({ ...query })
      list.value = res.list as T[]
      total.value = res.total
      query.page = res.page
      query.pageSize = res.pageSize
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function search(): void {
    query.page = 1
    load()
  }

  function reset(): void {
    Object.keys(query).forEach((k) => {
      if (!['page', 'pageSize', 'sortBy', 'sortOrder'].includes(k)) {
        query[k] = (initialQuery as Record<string, unknown>)[k] ?? undefined
      }
    })
    query.page = 1
    load()
  }

  function handlePageChange(page: number): void {
    query.page = page
    load()
  }

  function handleSizeChange(size: number): void {
    query.pageSize = size
    query.page = 1
    load()
  }

  function handleSortChange(payload: { prop?: string | null; order?: string | null }): void {
    if (!payload.order) {
      query.sortBy = defaultSort?.field
      query.sortOrder = defaultSort?.order
    } else {
      query.sortBy = payload.prop || undefined
      query.sortOrder = payload.order === 'ascending' ? 'asc' : 'desc'
    }
    load()
  }

  function handleSelectionChange(rows: T[]): void {
    selection.value = rows
  }

  /** 全量数据（用于导出：拉取大数据量分页） */
  async function fetchAll(maxPageSize = 5000): Promise<T[]> {
    const res = await fetcher({ ...query, page: 1, pageSize: maxPageSize })
    return res.list as T[]
  }

  /** 导出 CSV */
  async function exportData(
    columns: { key: string; label: string; formatter?: (row: T) => string | number }[],
    filename: string
  ): Promise<void> {
    try {
      const rows = await fetchAll()
      exportCsv(rows as unknown as Record<string, unknown>[], columns as never, filename)
      ElMessage.success(`已导出 ${rows.length} 条数据`)
    } catch {
      ElMessage.error('导出失败，请稍后重试')
    }
  }

  /** 删除后刷新（保留在当前页，若当前页为空则回退一页） */
  async function reloadAfterDelete(): Promise<void> {
    if (list.value.length === 1 && (query.page as number) > 1) {
      query.page = (query.page as number) - 1
    }
    await load()
  }

  if (immediate) load()

  return {
    loading,
    list,
    total,
    query,
    selection,
    selectedIds,
    load,
    search,
    reset,
    handlePageChange,
    handleSizeChange,
    handleSortChange,
    handleSelectionChange,
    fetchAll,
    exportData,
    reloadAfterDelete
  }
}
