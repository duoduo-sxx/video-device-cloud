// ============================================================
// 应用全局状态
// ============================================================
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '@/utils/storage'

export type ThemeMode = 'light' | 'dark'
export type TableDensity = 'default' | 'large' | 'small'

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref<boolean>(storage.get<boolean>('sidebar_collapsed', false) ?? false)
  const theme = ref<ThemeMode>(storage.get<ThemeMode>('theme', 'light') ?? 'light')
  const tableDensity = ref<TableDensity>(storage.get<TableDensity>('table_density', 'default') ?? 'default')
  const pageSize = ref<number>(storage.get<number>('page_size', 20) ?? 20)
  const productLineCode = ref<string>(storage.get<string>('product_line', '') ?? '')
  const systemName = ref('智能硬件多终端兼容管理系统与技术服务')
  const systemShortName = ref('智能硬件兼容管理平台')
  const copyright = ref('© 2026 星越智联科技（苏州）有限公司')

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
    storage.set('sidebar_collapsed', sidebarCollapsed.value)
  }

  function setSidebar(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed
    storage.set('sidebar_collapsed', collapsed)
  }

  function applyTheme(mode: ThemeMode): void {
    theme.value = mode
    storage.set('theme', mode)
    const html = document.documentElement
    if (mode === 'dark') html.classList.add('dark')
    else html.classList.remove('dark')
  }

  function toggleTheme(): void {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  function setTableDensity(density: TableDensity): void {
    tableDensity.value = density
    storage.set('table_density', density)
  }

  function setPageSize(size: number): void {
    pageSize.value = size
    storage.set('page_size', size)
  }

  function setProductLine(code: string): void {
    productLineCode.value = code
    storage.set('product_line', code)
  }

  function setSystemInfo(info: { systemName?: string; shortName?: string; copyright?: string }): void {
    if (info.systemName) systemName.value = info.systemName
    if (info.shortName) systemShortName.value = info.shortName
    if (info.copyright) copyright.value = info.copyright
  }

  function initTheme(): void {
    applyTheme(theme.value)
  }

  return {
    sidebarCollapsed,
    theme,
    tableDensity,
    pageSize,
    productLineCode,
    systemName,
    systemShortName,
    copyright,
    toggleSidebar,
    setSidebar,
    applyTheme,
    toggleTheme,
    setTableDensity,
    setPageSize,
    setProductLine,
    setSystemInfo,
    initTheme
  }
})
