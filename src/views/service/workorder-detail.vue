<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="wo ? wo.title : '工单详情'" :subtitle="wo ? `${wo.id} · ${wo.customerName} · ${wo.deviceModel}` : ''">
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="wo">
      <el-row :gutter="16">
        <!-- 左栏：工单与客户信息 -->
        <el-col :xs="24" :lg="7">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">工单信息</span>
              <AppStatusTag dict="wo_status" :value="wo.status" dot />
            </div>

            <div class="tag-line">
              <AppStatusTag dict="wo_priority" :value="wo.priority" />
              <AppStatusTag dict="wo_category" :value="wo.category" />
              <AppStatusTag dict="wo_source" :value="wo.source" />
            </div>

            <div class="sla-panel" :class="`sla-${wo.slaState.toLowerCase()}`">
              <div class="sla-panel__head">
                <span>SLA 履约</span>
                <AppStatusTag dict="sla_state" :value="wo.slaState" />
              </div>
              <div class="sla-panel__item">
                <div class="line">
                  <span>首次响应</span>
                  <span class="tnum">{{ firstResponseText }}</span>
                </div>
                <el-progress :percentage="responsePercent" :stroke-width="7" :show-text="false" :color="progressColor(wo.slaState)" />
                <div class="sub">时限 {{ wo.responseDeadline }}</div>
              </div>
              <div class="sla-panel__item">
                <div class="line">
                  <span>问题解决</span>
                  <span class="tnum">{{ resolveText }}</span>
                </div>
                <el-progress :percentage="resolvePercent" :stroke-width="7" :show-text="false" :color="progressColor(wo.slaState)" />
                <div class="sub">时限 {{ wo.resolveDeadline }}</div>
              </div>
              <div class="sla-panel__policy">策略：{{ wo.slaPolicyName }}</div>
            </div>

            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="客户">{{ wo.customerName }}<span v-if="customer?.level" class="level-tag">（{{ customer.level }} 级）</span></el-descriptions-item>
              <el-descriptions-item label="联系人">{{ wo.contactName }} · {{ maskPhone(wo.contactPhone) }}</el-descriptions-item>
              <el-descriptions-item label="处理人">
                <span :class="{ 'text-secondary': !wo.assigneeName }">{{ wo.assigneeName || '未指派' }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="创建人">{{ wo.creatorName }}</el-descriptions-item>
              <el-descriptions-item label="创建时间">{{ wo.createdAt }}</el-descriptions-item>
              <el-descriptions-item label="首次响应">{{ wo.firstResponseAt || '—' }}</el-descriptions-item>
              <el-descriptions-item label="解决时间">{{ wo.resolvedAt || '—' }}</el-descriptions-item>
              <el-descriptions-item label="关闭时间">{{ wo.closedAt || '—' }}</el-descriptions-item>
              <el-descriptions-item label="满意度">
                <el-rate v-if="wo.satisfaction" :model-value="wo.satisfaction" disabled size="small" allow-half />
                <span v-else class="text-secondary">待评价</span>
              </el-descriptions-item>
            </el-descriptions>

            <div class="block">
              <div class="block__title">问题描述</div>
              <p class="block__text">{{ wo.description || '—' }}</p>
            </div>
          </div>

          <div v-if="device" class="app-card">
            <div class="app-card__header">
              <span class="title">关联设备</span>
              <el-link type="primary" underline="never" @click="goDevice">设备详情</el-link>
            </div>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="设备名称">{{ device.name }}</el-descriptions-item>
              <el-descriptions-item label="设备 SN"><span class="mono">{{ device.sn }}</span></el-descriptions-item>
              <el-descriptions-item label="型号">{{ device.model }}</el-descriptions-item>
              <el-descriptions-item label="固件版本">{{ device.firmwareVersion }}</el-descriptions-item>
              <el-descriptions-item label="设备状态">
                <AppStatusTag dict="device_status" :value="device.status" dot />
              </el-descriptions-item>
              <el-descriptions-item label="所属区域">{{ device.region }}</el-descriptions-item>
            </el-descriptions>
          </div>
        </el-col>

        <!-- 中栏：处理记录 -->
        <el-col :xs="24" :lg="10">
          <div class="app-card">
            <div class="app-card__header">
              <span class="title">处理记录</span>
              <span class="text-secondary">{{ wo.logs.length }} 条</span>
            </div>

            <div class="timeline-wrap">
              <el-timeline>
                <el-timeline-item
                  v-for="log in wo.logs"
                  :key="log.id"
                  :timestamp="log.createdAt"
                  placement="top"
                  :color="logColor(log.type)"
                  :type="logDotType(log.type)"
                >
                  <div class="log-item">
                    <div class="log-item__head">
                      <AppStatusTag dict="wo_log_type" :value="log.type" />
                      <span class="operator">{{ log.operatorName }}</span>
                    </div>
                    <div class="log-item__content">{{ log.content }}</div>
                    <div v-if="log.fromStatus && log.toStatus" class="log-item__flow">
                      <AppStatusTag dict="wo_status" :value="log.fromStatus" />
                      <el-icon><Right /></el-icon>
                      <AppStatusTag dict="wo_status" :value="log.toStatus" />
                    </div>
                  </div>
                </el-timeline-item>
              </el-timeline>
            </div>

            <div class="composer">
              <el-radio-group v-model="composerType" size="small">
                <el-radio-button value="reply">回复客户</el-radio-button>
                <el-radio-button value="note">内部备注</el-radio-button>
              </el-radio-group>
              <el-input
                v-model="composerContent"
                type="textarea"
                :rows="3"
                maxlength="300"
                show-word-limit
                :placeholder="composerType === 'reply' ? '向客户说明处理进展或解决方案…' : '仅内部可见的处理备注…'"
              />
              <div class="composer__actions">
                <span class="text-secondary">提交后将记录到处理时间轴</span>
                <el-button type="primary" :loading="composing" :disabled="!composerContent.trim()" @click="submitComposer">
                  提交{{ composerType === 'reply' ? '回复' : '备注' }}
                </el-button>
              </div>
            </div>
          </div>
        </el-col>

        <!-- 右栏：操作与关联 -->
        <el-col :xs="24" :lg="7">
          <div class="app-card">
            <div class="app-card__header"><span class="title">工单操作</span></div>
            <div class="action-block">
              <div class="action-block__label">状态流转</div>
              <div class="action-block__buttons">
                <el-button
                  v-for="a in actions"
                  :key="a.action"
                  :type="a.type"
                  :loading="acting === a.action"
                  @click="doAction(a.action, a.label)"
                >
                  {{ a.label }}
                </el-button>
                <span v-if="!actions.length" class="text-secondary">工单已关闭，无可用操作</span>
              </div>
            </div>

            <div class="action-block">
              <div class="action-block__label">指派处理人</div>
              <div class="assign-row">
                <el-select v-model="assigneeId" filterable placeholder="选择处理人" style="flex: 1">
                  <el-option v-for="a in assignees" :key="a.id" :label="`${a.name}（${a.deptName}）`" :value="a.id" />
                </el-select>
                <el-button type="primary" :disabled="!assigneeId" @click="submitAssign">指派</el-button>
              </div>
            </div>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">关联知识</span>
              <span class="text-secondary">{{ relatedKnowledge.length }} 篇</span>
            </div>
            <div v-if="relatedKnowledge.length" class="kb-list">
              <div v-for="k in relatedKnowledge" :key="k.id" class="kb-item" @click="goKnowledge(k.id)">
                <div class="kb-item__title">{{ k.title }}</div>
                <div class="kb-item__meta">
                  <AppStatusTag dict="kb_category" :value="k.category" />
                  <span class="text-secondary">{{ k.views }} 次浏览</span>
                </div>
              </div>
            </div>
            <p v-else class="text-secondary empty-tip">暂无关联知识，可在处理完成后沉淀为知识库文章</p>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">SLA 关键指标</span>
            </div>
            <div class="kv-list">
              <div class="kv-item">
                <span class="k">超时时长</span>
                <span class="v tnum" :style="{ color: wo.overdueMinutes > 0 ? 'var(--color-danger)' : 'var(--color-success)' }">
                  {{ formatMinutes(wo.overdueMinutes) }}
                </span>
              </div>
              <div class="kv-item">
                <span class="k">响应耗时</span>
                <span class="v tnum">{{ wo.firstResponseAt ? formatMinutes(diffMinutes(wo.createdAt, wo.firstResponseAt)) : '未响应' }}</span>
              </div>
              <div class="kv-item">
                <span class="k">解决耗时</span>
                <span class="v tnum">{{ wo.resolvedAt ? formatMinutes(diffMinutes(wo.createdAt, wo.resolvedAt)) : '未解决' }}</span>
              </div>
              <div class="kv-item">
                <span class="k">工单时长</span>
                <span class="v tnum">{{ formatMinutes(diffMinutes(wo.createdAt, wo.closedAt || nowText)) }}</span>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该工单" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { workorderApi } from '@/api/modules'
import { maskPhone } from '@/utils/format'
import type { Customer, Device, KnowledgeArticle, Workorder } from '@/types/models'

defineOptions({ name: 'WorkorderDetail' })

type DetailPayload = Workorder & {
  device?: Device
  customer?: Customer
  relatedKnowledge: KnowledgeArticle[]
  timeline: Workorder['logs']
}

const route = useRoute()
const router = useRouter()
const woId = String(route.params.id || '')

const loading = ref(false)
const wo = ref<DetailPayload | null>(null)
const device = ref<Device | null>(null)
const customer = ref<Customer | null>(null)
const relatedKnowledge = ref<KnowledgeArticle[]>([])
const assignees = ref<{ id: string; name: string; deptName: string }[]>([])

const nowText = new Date().toISOString().slice(0, 19).replace('T', ' ')
const nowMs = Date.now()

function diffMinutes(from: string, to: string): number {
  return Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000))
}

function formatMinutes(minutes: number): string {
  const m = Math.abs(minutes)
  const sign = minutes < 0 ? '-' : ''
  if (m < 60) return `${sign}${Math.round(m)} 分钟`
  if (m < 1440) return `${sign}${(m / 60).toFixed(1)} 小时`
  return `${sign}${(m / 1440).toFixed(1)} 天`
}

function progressColor(state: string): string {
  if (state === 'OVERDUE') return '#DC2626'
  if (state === 'WARNING') return '#F59E0B'
  return '#16A34A'
}

/** 线性推算进度（未完成时按当前时间，已完成时按实际完成时间） */
function percentOf(startAt: string, deadlineAt: string, doneAt: string | null): number {
  const start = new Date(startAt).getTime()
  const end = new Date(deadlineAt).getTime()
  const total = end - start
  if (total <= 0) return 100
  const cursor = doneAt ? new Date(doneAt).getTime() : nowMs
  return Math.max(0, Math.min(100, Math.round(((cursor - start) / total) * 100)))
}

const responsePercent = computed(() =>
  wo.value ? percentOf(wo.value.createdAt, wo.value.responseDeadline, wo.value.firstResponseAt) : 0
)
const resolvePercent = computed(() =>
  wo.value ? percentOf(wo.value.createdAt, wo.value.resolveDeadline, wo.value.resolvedAt || wo.value.closedAt) : 0
)

const firstResponseText = computed(() => {
  const w = wo.value
  if (!w) return '—'
  if (w.firstResponseAt) return `${formatMinutes(diffMinutes(w.createdAt, w.firstResponseAt))} 已响应`
  return `已用 ${formatMinutes(diffMinutes(w.createdAt, nowText))}`
})

const resolveText = computed(() => {
  const w = wo.value
  if (!w) return '—'
  if (w.resolvedAt) return `${formatMinutes(diffMinutes(w.createdAt, w.resolvedAt))} 已解决`
  return `已用 ${formatMinutes(diffMinutes(w.createdAt, nowText))}`
})

// ---------------- 时间轴样式 ----------------
const LOG_COLOR: Record<string, string> = {
  SYSTEM: '#94A3B8',
  REPLY: '#2563EB',
  ASSIGN: '#8B5CF6',
  STATUS_CHANGE: '#0EA5E9',
  INTERNAL_NOTE: '#F59E0B'
}

function logColor(type: string): string {
  return LOG_COLOR[type] || '#94A3B8'
}

function logDotType(type: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' | '' {
  if (type === 'REPLY') return 'primary'
  if (type === 'STATUS_CHANGE') return 'success'
  if (type === 'INTERNAL_NOTE') return 'warning'
  if (type === 'ASSIGN') return 'info'
  return ''
}

// ---------------- 操作 ----------------
interface ActionItem {
  action: string
  label: string
  type: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'default'
}

const acting = ref('')

const actions = computed<ActionItem[]>(() => {
  const status = wo.value?.status
  const map: Record<string, ActionItem[]> = {
    PENDING: [{ action: 'accept', label: '受理工单', type: 'primary' }],
    ACCEPTED: [
      { action: 'start', label: '开始处理', type: 'primary' },
      { action: 'close', label: '直接关闭', type: 'danger' }
    ],
    PROCESSING: [
      { action: 'confirm', label: '提交客户确认', type: 'primary' },
      { action: 'suspend', label: '挂起工单', type: 'warning' }
    ],
    WAIT_CONFIRM: [{ action: 'close', label: '确认关闭', type: 'success' }],
    SUSPENDED: [{ action: 'resume', label: '恢复处理', type: 'primary' }]
  }
  return (status && map[status]) || []
})

const assigneeId = ref('')

async function doAction(action: string, label: string): Promise<void> {
  acting.value = action
  try {
    await ElMessageBox.confirm(`确认对工单「${woId}」执行「${label}」操作？`, '操作确认', { type: 'info' })
    await workorderApi.action(woId, action)
    ElMessage.success(`${label}成功`)
    load()
  } finally {
    acting.value = ''
  }
}

async function submitAssign(): Promise<void> {
  const user = assignees.value.find((a) => a.id === assigneeId.value)
  if (!user) return
  await workorderApi.action(woId, 'assign', { assigneeId: user.id, assigneeName: user.name })
  ElMessage.success(`已指派给 ${user.name}`)
  assigneeId.value = ''
  load()
}

// ---------------- 回复 / 备注 ----------------
const composerType = ref<'reply' | 'note'>('reply')
const composerContent = ref('')
const composing = ref(false)

async function submitComposer(): Promise<void> {
  const content = composerContent.value.trim()
  if (!content) return
  composing.value = true
  try {
    await workorderApi.action(woId, composerType.value === 'reply' ? 'reply' : 'note', { content })
    ElMessage.success(composerType.value === 'reply' ? '回复已发送' : '备注已记录')
    composerContent.value = ''
    load()
  } finally {
    composing.value = false
  }
}

// ---------------- 加载与跳转 ----------------
async function load(): Promise<void> {
  if (!woId) return
  loading.value = true
  try {
    const res = await workorderApi.detail(woId)
    wo.value = res
    device.value = res.device || null
    customer.value = res.customer || null
    relatedKnowledge.value = res.relatedKnowledge || []
  } catch {
    ElMessage.error('工单不存在或已被删除')
    wo.value = null
  } finally {
    loading.value = false
  }
}

function goBack(): void {
  router.push({ path: '/service/workorder' })
}

function goDevice(): void {
  if (device.value) router.push({ path: `/device/detail/${device.value.id}` })
}

function goKnowledge(id: string): void {
  router.push({ path: `/service/knowledge-detail/${id}` })
}

onMounted(async () => {
  await load()
  assignees.value = await workorderApi.assignees()
})
</script>

<style scoped lang="scss">
.tag-line {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.sla-panel {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-hover);
  margin-bottom: 16px;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 12px;
  }
  &__item {
    margin-bottom: 12px;
    &:last-of-type {
      margin-bottom: 6px;
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: var(--text-secondary);
      margin-bottom: 5px;
    }
    .sub {
      font-size: 11px;
      color: var(--text-placeholder);
      margin-top: 3px;
    }
  }
  &__policy {
    font-size: 11.5px;
    color: var(--text-placeholder);
    padding-top: 8px;
    border-top: 1px dashed var(--border-color);
  }

  &.sla-overdue {
    border-color: rgba(220, 38, 38, 0.3);
    background: rgba(220, 38, 38, 0.06);
  }
  &.sla-warning {
    border-color: rgba(245, 158, 11, 0.3);
    background: rgba(245, 158, 11, 0.06);
  }
}
.level-tag {
  color: var(--color-warning);
  margin-left: 4px;
}
.block {
  margin-top: 16px;
  &__title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 8px;
    padding-left: 8px;
    border-left: 3px solid var(--color-primary);
  }
  &__text {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.75;
    color: var(--text-regular);
    white-space: pre-wrap;
    word-break: break-word;
  }
}
.timeline-wrap {
  max-height: 460px;
  overflow-y: auto;
  padding-right: 4px;
  margin-bottom: 16px;
}
.log-item {
  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 5px;
    .operator {
      font-size: 12px;
      color: var(--text-secondary);
    }
  }
  &__content {
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--text-regular);
    white-space: pre-wrap;
    word-break: break-word;
  }
  &__flow {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
    color: var(--text-placeholder);
  }
}
.composer {
  padding-top: 14px;
  border-top: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
  }
}
.action-block {
  margin-bottom: 16px;
  &:last-child {
    margin-bottom: 0;
  }
  &__label {
    font-size: 12.5px;
    color: var(--text-secondary);
    margin-bottom: 8px;
  }
  &__buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
}
.assign-row {
  display: flex;
  gap: 8px;
}
.kb-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kb-item {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    border-color: var(--color-primary);
    background: var(--bg-hover);
  }
  &__title {
    font-size: 12.5px;
    color: var(--text-primary);
    line-height: 1.5;
    margin-bottom: 6px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
  }
}
.empty-tip {
  font-size: 12.5px;
  line-height: 1.7;
  margin: 0;
}
.kv-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kv-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  .k {
    color: var(--text-secondary);
  }
  .v {
    font-weight: 600;
    color: var(--text-primary);
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
