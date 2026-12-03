<template>
  <div class="page-container">
    <AppPageHeader title="消息通知" subtitle="集中管理平台系统通知、任务提醒、告警与业务消息，支持按类型级别筛选与批量已读">
      <template #actions>
        <el-button :disabled="!unreadCount" @click="readAll">
          <el-icon><Select /></el-icon>
          全部标为已读
        </el-button>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="exportData(EXPORT_COLUMNS, '消息通知')">
          <el-icon><Download /></el-icon>
          导出 CSV
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard
          :label="m.label"
          :value="m.value"
          :icon="m.icon"
          :color="m.color"
          :suffix="m.suffix"
          :tip="m.tip"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
        <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="关键词">
            <el-input
              v-model="searchForm.keyword"
              placeholder="标题 / 内容"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item label="消息类型">
            <el-select v-model="searchForm.type" multiple collapse-tags placeholder="全部类型" clearable style="width: 200px">
              <el-option v-for="t in NOTIFICATION_TYPE" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="级别">
            <el-select v-model="searchForm.level" multiple collapse-tags placeholder="全部级别" clearable style="width: 160px">
              <el-option v-for="l in NOTIFICATION_LEVEL" :key="l.value" :label="l.label" :value="l.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="读取状态">
            <el-select v-model="searchForm.read" placeholder="全部" clearable style="width: 130px">
              <el-option label="未读" value="false" />
              <el-option label="已读" value="true" />
            </el-select>
          </el-form-item>
        </AppSearchBar>

        <AppTable
          :data="list"
          :loading="loading"
          :total="total"
          :page="state.page"
          :page-size="state.pageSize"
          :default-sort="{ prop: 'createdAt', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">
              共 <b class="tnum">{{ total }}</b> 条消息，未读 <b class="tnum text-danger">{{ unreadCount }}</b> 条
            </span>
          </template>

          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <span v-if="!row.read" class="unread-dot" />
              <span v-else class="read-dot" />
            </template>
          </el-table-column>
          <el-table-column prop="title" label="消息标题" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="['title-cell', { unread: !row.read }]" @click="openDetail(row)">{{ row.title }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="type" label="类型" width="120">
            <template #default="{ row }">
              <AppStatusTag dict="notification_type" :value="row.type" />
            </template>
          </el-table-column>
          <el-table-column prop="level" label="级别" width="96">
            <template #default="{ row }">
              <AppStatusTag dict="notification_level" :value="row.level" />
            </template>
          </el-table-column>
          <el-table-column label="业务关联" min-width="170" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.bizId" class="text-secondary">{{ bizTypeText(row.bizType) }} · {{ row.bizId }}</span>
              <span v-else class="text-secondary">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="receiverId" label="接收人" width="120">
            <template #default="{ row }">{{ receiverName(row) }}</template>
          </el-table-column>
          <el-table-column prop="createdAt" label="时间" width="170" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.createdAt }}</span></template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" size="small" :disabled="row.read" @click="markOne(row)">标记已读</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">消息类型分布</span>
            <span class="text-secondary">按类型统计</span>
          </div>
          <AppChart :option="typeOption" :height="260" :empty="!allNotices.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">消息级别分布</span>
            <span class="text-secondary">提示 / 警告 / 错误</span>
          </div>
          <AppChart :option="levelOption" :height="230" :empty="!allNotices.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">未读占比</span>
            <span class="text-secondary">待处理消息比例</span>
          </div>
          <AppChart :option="readOption" :height="230" :empty="!allNotices.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 消息详情抽屉 -->
    <el-drawer v-model="drawerVisible" title="消息详情" size="480px" :destroy-on-close="true">
      <div v-if="current" class="notice-detail">
        <div class="notice-detail__head">
          <AppStatusTag dict="notification_type" :value="current.type" />
          <AppStatusTag dict="notification_level" :value="current.level" />
          <span class="notice-detail__time tnum">{{ current.createdAt }}</span>
        </div>
        <h3 class="notice-detail__title">{{ current.title }}</h3>
        <p class="notice-detail__content">{{ current.content }}</p>

        <el-descriptions :column="1" border size="small" class="notice-detail__desc">
          <el-descriptions-item label="消息编号">
            <span class="mono">{{ current.id }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="业务关联">
            <template v-if="current.bizId">
              {{ bizTypeText(current.bizType) }} · <span class="mono">{{ current.bizId }}</span>
            </template>
            <template v-else>—</template>
          </el-descriptions-item>
          <el-descriptions-item label="接收人">{{ receiverName(current) }}</el-descriptions-item>
          <el-descriptions-item label="读取状态">
            <el-tag :type="current.read ? 'info' : 'warning'" size="small" effect="light">
              {{ current.read ? '已读' : '未读' }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="current.bizId" class="notice-detail__actions">
          <el-button type="primary" plain @click="goBiz(current)">
            <el-icon><Link /></el-icon>
            前往业务详情
          </el-button>
        </div>
      </div>
      <AppEmpty v-else description="未选择消息" />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { NOTIFICATION_TYPE, NOTIFICATION_LEVEL, dictLabel } from '@/types/enums'
import type { Notification } from '@/types/models'

defineOptions({ name: 'SysNotification' })

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  type: [] as string[],
  level: [] as string[],
  read: ''
})

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange,
  exportData
} = useTable<Notification>({
  fetcher: (params) => systemApi.notifications(params),
  initialQuery: { keyword: '', type: [], level: [], read: '' },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, {
    keyword: searchForm.keyword,
    type: searchForm.type,
    level: searchForm.level,
    read: searchForm.read,
    page: 1
  })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', type: [], level: [], read: '' })
  reset()
}

// ---------------- 统计与图表 ----------------
const allNotices = ref<Notification[]>([])
const userMap = ref<Record<string, string>>({})

const today = new Date().toISOString().slice(0, 10)

const unreadCount = computed(() => allNotices.value.filter((n) => !n.read).length)

const metrics = computed(() => {
  const all = allNotices.value
  return [
    { label: '消息总数', value: all.length, icon: 'Bell', color: 'var(--color-primary)', suffix: '条', tip: '当前账号可见的全部消息' },
    { label: '未读消息', value: unreadCount.value, icon: 'Warning', color: 'var(--color-danger)', suffix: '条', tip: '尚未查看的消息数量' },
    { label: '告警类消息', value: all.filter((n) => n.type === 'ALARM').length, icon: 'AlarmClock', color: '#F59E0B', suffix: '条', tip: '设备离线、阈值超限等告警通知' },
    { label: '今日新增', value: all.filter((n) => n.createdAt.startsWith(today)).length, icon: 'Clock', color: 'var(--color-success)', suffix: '条', tip: '今天推送的消息条数' }
  ]
})

const TYPE_COLOR: Record<string, string> = {
  SYSTEM: '#64748B',
  TASK: '#2563EB',
  ALARM: '#DC2626',
  WORKORDER: '#F59E0B',
  OTA: '#16A34A'
}

const typeDist = computed(() => {
  const map: Record<string, number> = {}
  allNotices.value.forEach((n) => {
    map[n.type] = (map[n.type] || 0) + 1
  })
  return NOTIFICATION_TYPE.map((t) => ({
    name: t.label,
    value: map[t.value] || 0,
    color: TYPE_COLOR[t.value] || '#64748B'
  })).filter((i) => i.value > 0)
})

const levelDist = computed(() => {
  const map: Record<string, number> = {}
  allNotices.value.forEach((n) => {
    map[n.level] = (map[n.level] || 0) + 1
  })
  return NOTIFICATION_LEVEL.map((l) => ({
    name: l.label,
    value: map[l.value] || 0,
    color: l.color || '#64748B'
  }))
})

const readDist = computed(() => {
  const unread = unreadCount.value
  return [
    { name: '未读', value: unread, color: '#F59E0B' },
    { name: '已读', value: allNotices.value.length - unread, color: '#16A34A' }
  ].filter((i) => i.value > 0)
})

const typeOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['38%', '64%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: typeDist.value.map((t) => ({ name: t.name, value: t.value, itemStyle: { color: t.color } }))
    }
  ]
}))

const levelOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['0%', '62%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: levelDist.value.map((l) => ({ name: l.name, value: l.value, itemStyle: { color: l.color } }))
    }
  ]
}))

const readOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 条 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['52%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: {
        show: true,
        position: 'center',
        formatter: `${unreadCount.value}\n未读`,
        fontSize: 15,
        fontWeight: 600,
        lineHeight: 18,
        color: 'var(--text-primary)'
      },
      data: readDist.value.map((r) => ({ name: r.name, value: r.value, itemStyle: { color: r.color } }))
    }
  ]
}))

function bizTypeText(bizType: string): string {
  const map: Record<string, string> = {
    DEVICE: '设备',
    OTA: 'OTA 任务',
    WORKORDER: '工单',
    DEFECT: '缺陷',
    TEST_PLAN: '测试计划'
  }
  return map[bizType] || bizType || '业务'
}

function receiverName(row: unknown): string {
  const n = row as Notification
  return userMap.value[n.receiverId] || n.receiverId || '—'
}

async function loadStat(): Promise<void> {
  const res = await systemApi.notifications({ page: 1, pageSize: 500 })
  allNotices.value = res.list
}

function reloadAll(): void {
  load()
  loadStat()
}

// ---------------- 已读与详情 ----------------
async function readAll(): Promise<void> {
  await ElMessageBox.confirm('确认将全部未读消息标记为已读？', '批量已读', {
    type: 'warning',
    confirmButtonText: '确认标记',
    cancelButtonText: '取消'
  })
  const res = await systemApi.markRead([])
  ElMessage.success(`已将 ${res.updated} 条消息标记为已读`)
  reloadAll()
}

async function markOne(row: unknown): Promise<void> {
  const n = row as Notification
  await systemApi.markRead([n.id])
  n.read = true
  ElMessage.success('已标记为已读')
  loadStat()
}

const drawerVisible = ref(false)
const current = ref<Notification | null>(null)

async function openDetail(row: unknown): Promise<void> {
  const n = row as Notification
  drawerVisible.value = true
  const detail = await systemApi.notificationDetail(n.id)
  current.value = detail
  if (!n.read) {
    n.read = true
    loadStat()
  }
}

function goBiz(row: unknown): void {
  const n = row as Notification
  if (n.type === 'WORKORDER') router.push(`/service/workorder-detail/${n.bizId}`)
  else if (n.type === 'OTA') router.push(`/firmware/ota-detail/${n.bizId}`)
  else if (n.bizType === 'DEVICE') router.push(`/device/detail/${n.bizId}`)
  else if (n.bizType === 'DEFECT') router.push('/test/defect')
  else ElMessage.info('该消息暂无可跳转的业务详情')
}

const EXPORT_COLUMNS = [
  { key: 'title', label: '消息标题' },
  { key: 'type', label: '类型', formatter: (r: Notification) => dictLabel(NOTIFICATION_TYPE, r.type) },
  { key: 'level', label: '级别', formatter: (r: Notification) => dictLabel(NOTIFICATION_LEVEL, r.level) },
  { key: 'bizType', label: '业务类型' },
  { key: 'bizId', label: '业务编号' },
  { key: 'receiverId', label: '接收人', formatter: (r: Notification) => userMap.value[r.receiverId] || r.receiverId },
  { key: 'read', label: '状态', formatter: (r: Notification) => (r.read ? '已读' : '未读') },
  { key: 'createdAt', label: '时间' },
  { key: 'content', label: '内容' }
]

onMounted(async () => {
  await loadStat()
  const opts = await systemApi.userOptions()
  userMap.value = opts.reduce<Record<string, string>>((acc, u) => {
    acc[u.id] = u.label
    return acc
  }, {})
})
</script>

<style scoped lang="scss">
.unread-dot,
.read-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.unread-dot {
  background: var(--color-danger);
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12);
}
.read-dot {
  background: var(--border-color);
}
.title-cell {
  cursor: pointer;
  color: var(--text-regular);
  &:hover {
    color: var(--color-primary);
  }
  &.unread {
    font-weight: 600;
    color: var(--text-primary);
  }
}
.text-danger {
  color: var(--color-danger);
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.notice-detail__head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.notice-detail__time {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-secondary);
}
.notice-detail__title {
  margin: 14px 0 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.5;
}
.notice-detail__content {
  margin: 10px 0 18px;
  font-size: 13px;
  color: var(--text-regular);
  line-height: 1.8;
  padding: 12px 14px;
  background: var(--bg-hover);
  border-radius: 8px;
}
.notice-detail__actions {
  margin-top: 20px;
}
</style>
