<template>
  <div class="page-container">
    <AppPageHeader title="系统设置" subtitle="维护平台基础信息、业务阈值与界面交互偏好，配置保存后即时生效">
      <template #actions>
        <el-button @click="loadSettings">
          <el-icon><Refresh /></el-icon>
          重新加载
        </el-button>
        <el-button type="primary" v-permission="'system:setting:manage'" :loading="saving" @click="save">
          <el-icon><Check /></el-icon>
          保存设置
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="15">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">基础信息</span>
            <span class="text-secondary">平台名称与品牌信息，用于页头、浏览器标题与导出文件</span>
          </div>
          <el-form :model="form" label-width="140px" class="setting-form">
            <el-form-item label="系统名称" required>
              <el-input v-model="form.systemName" placeholder="请输入系统全称" maxlength="60" show-word-limit />
            </el-form-item>
            <el-form-item label="系统简称">
              <el-input v-model="form.shortName" placeholder="侧边栏折叠时展示" maxlength="30" show-word-limit />
            </el-form-item>
            <el-form-item label="版权信息">
              <el-input v-model="form.copyright" placeholder="页脚版权声明" maxlength="80" show-word-limit />
            </el-form-item>
            <el-form-item label="Logo 地址">
              <div class="logo-row">
                <el-input v-model="form.logo" placeholder="留空则使用内置图标" />
                <div class="logo-preview">
                  <img v-if="form.logo" :src="form.logo" alt="logo" />
                  <el-icon v-else :size="20"><Platform /></el-icon>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">业务阈值</span>
            <span class="text-secondary">影响告警判定、OTA 风险识别与 SLA 预警的全局参数</span>
          </div>
          <el-form :model="form" label-width="140px" class="setting-form">
            <el-form-item label="列表默认条数">
              <el-select v-model="form.pageSize" style="width: 180px">
                <el-option v-for="s in PAGE_SIZE_OPTIONS" :key="s" :label="`${s} 条 / 页`" :value="s" />
              </el-select>
              <span class="form-tip">新建列表页的默认每页条数</span>
            </el-form-item>
            <el-form-item label="离线告警时长">
              <el-input-number v-model="form.offlineAlarmMinutes" :min="5" :max="240" :step="5" />
              <span class="form-tip">设备失联超过该时长即判定为离线告警</span>
            </el-form-item>
            <el-form-item label="OTA 失败率阈值">
              <el-input-number v-model="form.otaFailRateThreshold" :min="0" :max="100" :step="0.5" :precision="1" />
              <span class="form-tip">% — 升级任务失败率超过该值标记为高风险</span>
            </el-form-item>
            <el-form-item label="SLA 预警阈值">
              <el-input-number v-model="form.slaWarningPercent" :min="5" :max="80" :step="5" />
              <span class="form-tip">% — 剩余响应时间低于该比例时提前预警</span>
            </el-form-item>
          </el-form>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">界面与交互</span>
            <span class="text-secondary">主题、表格密度与实时监控刷新策略</span>
          </div>
          <el-form :model="form" label-width="140px" class="setting-form">
            <el-form-item label="默认主题">
              <el-radio-group v-model="form.defaultTheme">
                <el-radio-button value="light">亮色模式</el-radio-button>
                <el-radio-button value="dark">暗色模式</el-radio-button>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="表格密度">
              <el-radio-group v-model="form.tableDensity">
                <el-radio-button value="default">标准</el-radio-button>
                <el-radio-button value="small">紧凑</el-radio-button>
                <el-radio-button value="large">宽松</el-radio-button>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="监控自动刷新">
              <el-switch v-model="form.autoRefreshMonitor" />
              <span class="form-tip">设备监控页是否自动轮询最新状态</span>
            </el-form-item>
            <el-form-item label="刷新间隔">
              <el-input-number
                v-model="form.monitorRefreshSeconds"
                :min="5"
                :max="300"
                :step="5"
                :disabled="!form.autoRefreshMonitor"
              />
              <span class="form-tip">秒 — 自动刷新时的轮询周期</span>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <el-col :xs="24" :lg="9">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">系统概览</span>
            <span class="text-secondary">平台数据资产总览</span>
          </div>
          <div class="overview-grid">
            <div v-for="o in overviewItems" :key="o.label" class="overview-item">
              <div class="overview-item__value tnum">{{ o.value }}</div>
              <div class="overview-item__label">{{ o.label }}</div>
            </div>
          </div>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">模块操作分布</span>
            <span class="text-secondary">按业务模块统计操作次数</span>
          </div>
          <AppChart :option="moduleOption" :height="300" :empty="!byModule.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">配置说明</span>
          </div>
          <ul class="setting-notes">
            <li>配置保存在本地 Mock 数据层，刷新页面后仍会保留。</li>
            <li>主题、表格密度与分页条数会同步写入本地偏好，立即作用于全局。</li>
            <li>业务阈值用于告警与风险判定，修改后需重新进入相关页面方可见效。</li>
            <li>该页面需要「系统设置管理」权限（system:setting:manage）后方可保存。</li>
          </ul>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { systemApi } from '@/api/modules'
import { useAppStore, type TableDensity, type ThemeMode } from '@/stores/modules/app'

defineOptions({ name: 'SysSetting' })

const appStore = useAppStore()

interface SystemSettings {
  systemName: string
  shortName: string
  copyright: string
  logo: string
  pageSize: number
  offlineAlarmMinutes: number
  otaFailRateThreshold: number
  slaWarningPercent: number
  defaultTheme: string
  tableDensity: string
  autoRefreshMonitor: boolean
  monitorRefreshSeconds: number
}

const form = reactive<SystemSettings>({
  systemName: '智能硬件多终端兼容管理系统与技术服务',
  shortName: '智能硬件兼容管理平台',
  copyright: '© 2026 星越智联科技（苏州）有限公司',
  logo: '',
  pageSize: 20,
  offlineAlarmMinutes: 30,
  otaFailRateThreshold: 5,
  slaWarningPercent: 20,
  defaultTheme: 'light',
  tableDensity: 'default',
  autoRefreshMonitor: true,
  monitorRefreshSeconds: 15
})

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100]

const saving = ref(false)

async function loadSettings(): Promise<void> {
  const res = await systemApi.settings()
  Object.assign(form, res)
}

async function save(): Promise<void> {
  saving.value = true
  try {
    await systemApi.updateSettings({ ...form })
    appStore.setSystemInfo({
      systemName: form.systemName,
      shortName: form.shortName,
      copyright: form.copyright
    })
    appStore.setPageSize(form.pageSize)
    appStore.setTableDensity(form.tableDensity as TableDensity)
    appStore.applyTheme(form.defaultTheme as ThemeMode)
    ElMessage.success('系统设置已保存并生效')
  } finally {
    saving.value = false
  }
}

// ---------------- 系统概览 ----------------
const overview = ref<Record<string, number>>({})

const overviewItems = computed(() => [
  { label: '用户总数', value: overview.value.userTotal ?? 0 },
  { label: '启用用户', value: overview.value.userActive ?? 0 },
  { label: '角色数量', value: overview.value.roleTotal ?? 0 },
  { label: '部门数量', value: overview.value.deptTotal ?? 0 },
  { label: '字典类型', value: overview.value.dictTotal ?? 0 },
  { label: '字典项', value: overview.value.dictItemTotal ?? 0 },
  { label: '今日登录', value: overview.value.loginToday ?? 0 },
  { label: '今日操作', value: overview.value.operationToday ?? 0 }
])

const byModule = computed(() => {
  const raw = (overview.value.byModule as unknown as { module: string; value: number }[]) || []
  return raw
})

const moduleOption = computed(() => {
  const data = [...byModule.value].sort((a, b) => a.value - b.value)
  return {
    grid: { left: 8, right: 42, top: 16, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 次' },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: data.map((m) => m.module), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 14,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#2563EB' },
        label: { show: true, position: 'right', fontSize: 11, color: '#6B7280' },
        data: data.map((m) => m.value)
      }
    ]
  }
})

async function loadOverview(): Promise<void> {
  const res = await systemApi.statistics()
  overview.value = res as unknown as Record<string, number>
}

onMounted(() => {
  loadSettings()
  loadOverview()
})
</script>

<style scoped lang="scss">
.setting-form {
  max-width: 620px;
  padding-top: 4px;
}
.form-tip {
  margin-left: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}
.logo-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  .el-input {
    flex: 1;
  }
}
.logo-preview {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--border-color-light);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: var(--color-primary);
  flex-shrink: 0;
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}
.overview-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.overview-item {
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--bg-hover);
}
.overview-item__value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.3;
}
.overview-item__label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}
.setting-notes {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  color: var(--text-secondary);
  line-height: 2;
}
</style>
