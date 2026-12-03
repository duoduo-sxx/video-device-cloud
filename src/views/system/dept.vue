<template>
  <div class="page-container">
    <AppPageHeader title="组织架构" subtitle="维护公司部门层级与负责人，部门决定用户的数据权限范围">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'system:dept:manage'" type="primary" @click="openDialog(null, null)">
          <el-icon><Plus /></el-icon>
          新建部门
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
          :decimals="m.decimals"
          :tip="m.tip"
        />
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">部门树</span>
            <div class="tree-tools">
              <el-button link type="primary" size="small" @click="expandAll(true)">展开</el-button>
              <el-button link type="primary" size="small" @click="expandAll(false)">折叠</el-button>
            </div>
          </div>
          <el-input v-model="keyword" placeholder="搜索部门名称" clearable @input="onFilter">
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-scrollbar max-height="560px" class="tree-wrap">
            <el-tree
              ref="treeRef"
              :data="tree"
              node-key="id"
              :props="{ label: 'name', children: 'children' }"
              :expand-on-click-node="false"
              default-expand-all
              highlight-current
              :filter-node-method="filterNode"
              @node-click="selectNode"
            >
              <template #default="{ node, data }">
                <div class="tree-node">
                  <el-icon class="tree-node__icon"><OfficeBuilding /></el-icon>
                  <span class="tree-node__label">{{ node.label }}</span>
                  <el-tag size="small" effect="plain" type="info">{{ data.userCount }} 人</el-tag>
                  <i v-if="data.status === 'DISABLED'" class="tree-node__dot disabled" title="已停用" />
                </div>
              </template>
            </el-tree>
          </el-scrollbar>
          <AppEmpty v-if="!tree.length" description="暂无部门数据" />
        </div>
      </el-col>

      <el-col :xs="24" :lg="16">
        <div v-if="current" class="app-card">
          <div class="app-card__header">
            <span class="title">{{ current.name }}</span>
            <div class="detail-actions">
              <el-button v-permission="'system:dept:manage'" size="small" @click="openDialog(null, current)">
                <el-icon><Plus /></el-icon>
                新增子部门
              </el-button>
              <el-button v-permission="'system:dept:manage'" size="small" type="primary" @click="openDialog(current, parentOf(current))">
                <el-icon><Edit /></el-icon>
                编辑
              </el-button>
              <el-button
                v-permission="'system:dept:manage'"
                size="small"
                type="danger"
                plain
                :disabled="!!current.children?.length || current.userCount > 0"
                @click="remove(current)"
              >
                <el-icon><Delete /></el-icon>
                删除
              </el-button>
            </div>
          </div>

          <el-descriptions :column="3" border size="small">
            <el-descriptions-item label="部门编号"><span class="mono">{{ current.id }}</span></el-descriptions-item>
            <el-descriptions-item label="上级部门">{{ parentName }}</el-descriptions-item>
            <el-descriptions-item label="部门负责人">
              <span v-if="current.leaderName">{{ current.leaderName }}</span>
              <span v-else class="text-secondary">未指定</span>
            </el-descriptions-item>
            <el-descriptions-item label="直属人数"><span class="tnum">{{ current.userCount }}</span> 人</el-descriptions-item>
            <el-descriptions-item label="下级部门"><span class="tnum">{{ current.children?.length || 0 }}</span> 个</el-descriptions-item>
            <el-descriptions-item label="排序"><span class="tnum">{{ current.sort }}</span></el-descriptions-item>
            <el-descriptions-item label="状态" :span="3">
              <el-tag :type="current.status === 'ACTIVE' ? 'success' : 'info'" size="small" effect="light">
                {{ current.status === 'ACTIVE' ? '正常' : '已停用' }}
              </el-tag>
              <span v-if="current.userCount > 0" class="text-secondary hint">
                该部门下仍有 {{ current.userCount }} 名用户，删除前需先调整归属。
              </span>
            </el-descriptions-item>
          </el-descriptions>

          <div class="member-block">
            <div class="member-block__title">
              <span>部门成员</span>
              <span class="text-secondary">{{ members.length }} 人</span>
            </div>
            <el-table v-loading="memberLoading" :data="members" size="small" border max-height="360">
              <el-table-column prop="name" label="姓名" width="110">
                <template #default="{ row }">
                  <span>{{ row.name }}</span>
                  <el-tag v-if="row.username === 'admin'" size="small" type="danger" effect="plain" class="ml">超管</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="username" label="账号" width="130">
                <template #default="{ row }"><span class="mono">{{ row.username }}</span></template>
              </el-table-column>
              <el-table-column prop="roleNames" label="角色" min-width="180">
                <template #default="{ row }">
                  <div class="tag-row">
                    <el-tag v-for="r in row.roleNames" :key="r" size="small" effect="plain">{{ r }}</el-tag>
                    <span v-if="!row.roleNames.length" class="text-secondary">—</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="phone" label="手机号" width="140">
                <template #default="{ row }"><span class="tnum">{{ row.phone }}</span></template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="100">
                <template #default="{ row }"><AppStatusTag dict="user_status" :value="row.status" dot /></template>
              </el-table-column>
              <el-table-column prop="lastLoginAt" label="最近登录" width="165" />
            </el-table>
            <AppEmpty v-if="!memberLoading && !members.length" description="该部门暂无直属成员" />
          </div>
        </div>

        <div v-else class="app-card">
          <AppEmpty description="请从左侧部门树中选择一个部门查看详情" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑部门' : '新建部门'"
      :confirm-loading="submitting"
      width="600px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="部门名称" prop="name">
          <el-input v-model="form.name" placeholder="如：华东交付二部" maxlength="30" show-word-limit />
        </el-form-item>
        <el-form-item label="上级部门">
          <el-tree-select
            v-model="form.parentId"
            :data="tree"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            check-strictly
            clearable
            default-expand-all
            placeholder="留空表示一级部门"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="部门负责人">
          <el-select v-model="form.leaderId" filterable clearable placeholder="选择负责人" style="width: 100%" @change="onLeaderChange">
            <el-option v-for="u in userOptions" :key="u.id" :label="`${u.label}（${u.deptName}）`" :value="u.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="排序">
              <el-input-number v-model="form.sort" :min="1" :max="999" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio-button value="ACTIVE">正常</el-radio-button>
                <el-radio-button value="DISABLED">停用</el-radio-button>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert
          v-if="form.id && form.parentId === form.id"
          type="warning"
          :closable="false"
          show-icon
          title="上级部门不能是自身，请重新选择。"
        />
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { systemApi } from '@/api/modules'
import { required } from '@/utils/validate'
import type { Department, User } from '@/types/models'

defineOptions({ name: 'SysDept' })

const treeRef = ref<{ filter: (v: string) => void; setCurrentKey: (k: string | null) => void }>()
const keyword = ref('')

const tree = ref<Department[]>([])
const flat = ref<Department[]>([])
const current = ref<Department | null>(null)
const members = ref<User[]>([])
const memberLoading = ref(false)
const userOptions = ref<{ id: string; label: string; deptName: string }[]>([])
const stats = ref<Record<string, number>>({})

const metrics = computed(() => [
  { label: '部门总数', value: Number(stats.value.deptTotal || flat.value.length), icon: 'OfficeBuilding', color: 'var(--color-primary)', suffix: '个', decimals: 0, tip: '含各级子部门' },
  { label: '用户总数', value: Number(stats.value.userTotal || 0), icon: 'UserFilled', color: '#0EA5E9', suffix: '人', decimals: 0, tip: '全部系统账号' },
  { label: '启用账号', value: Number(stats.value.userActive || 0), icon: 'CircleCheck', color: 'var(--color-success)', suffix: '人', decimals: 0, tip: '状态为正常的账号' },
  { label: '今日操作', value: Number(stats.value.operationToday || 0), icon: 'Document', color: 'var(--color-warning)', suffix: '次', decimals: 0, tip: '今日操作日志条数' }
])

const parentName = computed(() => {
  const c = current.value
  if (!c?.parentId) return '—（一级部门）'
  return flat.value.find((d) => d.id === c.parentId)?.name || '—'
})

function walk(list: Department[], out: Department[] = []): Department[] {
  list.forEach((d) => {
    out.push(d)
    if (d.children?.length) walk(d.children, out)
  })
  return out
}

function parentOf(node: Department): Department | null {
  if (!node.parentId) return null
  return flat.value.find((d) => d.id === node.parentId) || null
}

async function load(): Promise<void> {
  const [treeData, users, stat] = await Promise.all([
    systemApi.departments(true),
    systemApi.userOptions(),
    systemApi.statistics()
  ])
  tree.value = treeData
  flat.value = walk(treeData)
  userOptions.value = users.map((u) => ({ id: u.id, label: u.label, deptName: u.deptName }))
  stats.value = stat as unknown as Record<string, number>
  const target = current.value ? flat.value.find((d) => d.id === current.value?.id) : flat.value[0]
  if (target) {
    current.value = target
    treeRef.value?.setCurrentKey(target.id)
    loadMembers(target.id)
  }
}

function reloadAll(): void {
  keyword.value = ''
  treeRef.value?.filter('')
  load()
}

function onFilter(v: string): void {
  treeRef.value?.filter(v)
}

function filterNode(value: string, data: Record<string, unknown>): boolean {
  if (!value) return true
  return String(data.name || '').includes(value)
}

function expandAll(expand: boolean): void {
  const nodes = treeRef.value as unknown as { store?: { nodesMap: Record<string, { expanded: boolean }> } }
  const map = nodes?.store?.nodesMap
  if (!map) return
  Object.values(map).forEach((n) => {
    n.expanded = expand
  })
}

async function selectNode(data: Department): Promise<void> {
  current.value = data
  loadMembers(data.id)
}

async function loadMembers(deptId: string): Promise<void> {
  memberLoading.value = true
  try {
    const res = await systemApi.users({ page: 1, pageSize: 200, deptId: [deptId] })
    members.value = res.list
  } finally {
    memberLoading.value = false
  }
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  name: '',
  parentId: null as string | null,
  leaderId: '',
  leaderName: '',
  sort: 1,
  status: 'ACTIVE' as 'ACTIVE' | 'DISABLED'
})

const rules: FormRules = {
  name: [required('部门名称')]
}

function openDialog(row: unknown, parent: unknown): void {
  const d = row as Department | null
  const p = parent as Department | null
  Object.assign(form, {
    id: d?.id || '',
    name: d?.name || '',
    parentId: d?.parentId ?? p?.id ?? null,
    leaderId: d?.leaderId || '',
    leaderName: d?.leaderName || '',
    sort: d?.sort || flat.value.length + 1,
    status: d?.status || 'ACTIVE'
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

function onLeaderChange(id: string): void {
  form.leaderName = userOptions.value.find((u) => u.id === id)?.label || ''
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.id && form.parentId === form.id) {
    ElMessage.warning('上级部门不能是自身')
    return
  }
  submitting.value = true
  try {
    if (form.id) {
      await systemApi.updateDept(form.id, { ...form })
      ElMessage.success('部门已更新')
    } else {
      await systemApi.createDept({ ...form })
      ElMessage.success('部门已创建')
    }
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const d = row as Department
  await ElMessageBox.confirm(`确认删除部门「${d.name}」？删除后不可恢复。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await systemApi.removeDept(d.id)
  ElMessage.success('部门已删除')
  current.value = null
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.tree-tools {
  display: flex;
  gap: 4px;
}
.tree-wrap {
  margin-top: 12px;
}
.tree-node {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding-right: 8px;
  font-size: 13px;

  &__icon {
    color: var(--text-secondary);
    font-size: 13px;
  }
  &__label {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--text-placeholder);

    &.disabled {
      background: var(--color-danger);
    }
  }
}
.detail-actions {
  display: flex;
  gap: 8px;
}
.member-block {
  margin-top: 18px;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 10px;
  }
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.hint {
  margin-left: 10px;
  font-size: 12px;
}
.ml {
  margin-left: 6px;
}
</style>
