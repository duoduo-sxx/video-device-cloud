// ============================================================
// 主题组合式函数
// ============================================================
import { computed } from 'vue'
import { useAppStore } from '@/stores/modules/app'

export function useTheme() {
  const appStore = useAppStore()

  const isDark = computed(() => appStore.theme === 'dark')

  /** 图表配色（跟随主题） */
  const chartPalette = computed(() =>
    isDark.value
      ? ['#60A5FA', '#4ADE80', '#FBBF24', '#F87171', '#38BDF8', '#A78BFA', '#2DD4BF', '#FB923C']
      : ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#0EA5E9', '#8B5CF6', '#14B8A6', '#F97316']
  )

  const chartTextColor = computed(() => (isDark.value ? '#C7CCD6' : '#4B5563'))
  const chartAxisColor = computed(() => (isDark.value ? '#333A46' : '#E4E7ED'))
  const chartSplitColor = computed(() => (isDark.value ? '#2C323C' : '#EBEEF5'))
  const chartTooltipBg = computed(() => (isDark.value ? '#242832' : '#FFFFFF'))
  const chartTooltipBorder = computed(() => (isDark.value ? '#333A46' : '#E4E7ED'))

  return {
    isDark,
    chartPalette,
    chartTextColor,
    chartAxisColor,
    chartSplitColor,
    chartTooltipBg,
    chartTooltipBorder,
    toggleTheme: appStore.toggleTheme,
    applyTheme: appStore.applyTheme
  }
}
