<template>
  <div class="page-container">
    <AppPageHeader title="用户管理" subtitle="管理系统账号、所属部门、角色授权与数据权限范围">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'system:user:manage'" type="primary" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建用户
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

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="账号 / 姓名 / 手机号 / 部门"
          clearable
          style="width: 250px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="所属部门">
        <el-select v-model="searchForm.deptId" multiple collapse-tags filterable placeholder="全部部门" clearable style="width: 230px">
          <el-option v-for="d in deptFlat" :key="d.id" :label="d.name" :value="d.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="账号状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 200px">
          <el-option v-for="s in USER_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
    </AppSearchBar>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="17">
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
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个账号</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '系统用户清单')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column label="用户" min-width="200" fixed="left">
            <template #default="{ row }">
              <div class="user-cell">
                <div class="user-cell__avatar">{{ row.name.slice(0, 1) }}</div>
                <div class="user-cell__body">
                  <div class="user-cell__name">
                    {{ row.name }}
                    <el-tag v-if="row.username === 'admin'" size="small" type="danger" effect="plain">超管</el-tag>
                  </div>
                  <div class="user-cell__sub mono">{{ row.username }}</div>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="deptName" label="所属部门" min-width="150" show-overflow-tooltip />
          <el-table-column prop="roleNames" label="角色" min-width="200">
            <template #default="{ row }">
              <div class="tag-row">
                <el-tag v-for="r in row.roleNames" :key="r" size="small" effect="plain">{{ r }}</el-tag>
                <span v-if="!row.roleNames.length" class="text-secondary">未分配</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="dataScope" label="数据范围" width="130">
            <template #default="{ row }">
              <el-tag size="small" type="info" effect="plain">{{ dataScopeLabel(row.dataScope) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="phone" label="手机号" width="140">
            <template #default="{ row }"><span class="tnum">{{ row.phone }}</span></template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="100">
            <template #default="{ row }"><AppStatusTag dict="user_status" :value="row.status" dot /></template>
          </el-table-column>
          <el-table-column prop="lastLoginAt" label="最近登录" width="165" sortable="custom" />

          <el-table-column label="操作" width="250" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-dropdown trigger="click" @command="(cmd) => onCommand(cmd, row)">
                <el-button link type="primary" size="small">
                  更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="roles" :disabled="!canManage">分配角色</el-dropdown-item>
                    <el-dropdown-item command="reset" :disabled="!canManage">重置密码</el-dropdown-item>
                    <el-dropdown-item command="toggle" :disabled="!canManage || row.username === 'admin'">
                      {{ row.status === 'ACTIVE' ? '停用账号' : '启用账号' }}
                    </el-dropdown-item>
                    <el-dropdown-item command="remove" divided :disabled="!canManage || row.username === 'admin'">
                      删除账号
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">部门人数分布</span>
            <span class="text-secondary">TOP8</span>
          </div>
          <AppChart :option="deptOption" :height="270" :empty="!deptDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">状态分布</span>
            <span class="text-secondary">账号可用性</span>
          </div>
          <AppChart :option="statusOption" :height="230" :empty="!statusDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">角色分布</span>
            <span class="text-secondary">按角色人数</span>
          </div>
          <AppChart :option="roleOption" :height="270" :empty="!roleDist.length" />
        </div>
      </el-col>
    </el-row>

    <!-- 新增 / 编辑 -->
    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑用户' : '新建用户'"
      :confirm-loading="submitting"
      width="680px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="登录账号" prop="username">
              <el-input v-model="form.username" :disabled="!!form.id" placeholder="字母/数字，登录使用" maxlength="24" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="name">
              <el-input v-model="form.name" placeholder="真实姓名" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col v-if="!form.id" :span="12">
            <el-form-item label="初始密码" prop="password">
              <el-input v-model="form.password" type="password" show-password placeholder="至少 8 位，含大小写与数字" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属部门" prop="deptId">
              <el-select v-model="form.deptId" filterable style="width: 100%" placeholder="选择部门">
                <el-option v-for="d in deptFlat" :key="d.id" :label="d.name" :value="d.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="手机号" prop="phone">
              <el-input v-model="form.phone" maxlength="11" placeholder="11 位手机号" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="用于接收系统通知" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="数据范围" prop="dataScope">
              <el-select v-model="form.dataScope" style="width: 100%">
                <el-option v-for="s in DATA_SCOPE" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="账号状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="s in USER_STATUS" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="角色">
              <el-select v-model="form.roleIds" multiple filterable placeholder="可分配多个角色" style="width: 100%">
                <el-option v-for="r in roleOptions" :key="r.id" :label="`${r.name}（${r.code}）`" :value="r.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert type="info" :closable="false" show-icon title="数据范围决定该账号能查看哪些部门的数据；超管角色不受限制。" />
      </el-form>
    </AppDialog>

    <!-- 分配角色 -->
    <AppDialog v-model="roleVisible" title="分配角色" :confirm-loading="submitting" width="520px" @confirm="submitRoles">
      <div class="role-assign">
        <div class="role-assign__user">
          <span class="label">用户</span>
          <span class="value">{{ currentUser?.name }}（{{ currentUser?.username }}）</span>
        </div>
        <el-form label-width="80px">
          <el-form-item label="角色">
            <el-select v-model="roleIds" multiple filterable placeholder="选择角色" style="width: 100%">
              <el-option v-for="r in roleOptions" :key="r.id" :label="`${r.name}（${r.code}）`" :value="r.id" />
            </el-select>
          </el-form-item>
        </el-form>
      </div>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { useUserStore } from '@/stores/modules/user'
import { USER_STATUS, DATA_SCOPE, dictLabel } from '@/types/enums'
import { required, requiredSelect, phoneRule, emailRule } from '@/utils/validate'
import type { Department, Role, User } from '@/types/models'

defineOptions({ name: 'SysUser' })

const userStore = useUserStore()
const canManage = computed(() => userStore.hasPermission('system:user:manage'))

const searchForm = reactive({
  keyword: '',
  deptId: [] as string[],
  status: [] as string[]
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
  exportData,
  reloadAfterDelete
} = useTable<User>({
  fetcher: (params) => systemApi.users(params),
  initialQuery: { keyword: '', deptId: [], status: [] },
  defaultSort: { field: 'createdAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', deptId: [], status: [] })
  reset()
}

function dataScopeLabel(v: string): string {
  return dictLabel(DATA_SCOPE, v)
}

// ---------------- 统计与图表 ----------------
const allUsers = ref<User[]>([])
const deptFlat = ref<Department[]>([])
const roleOptions = ref<Role[]>([])
const stats = ref<Record<string, number>>({})

const deptDist = computed(() => {
  const map: Record<string, number> = {}
  allUsers.value.forEach((u) => {
    const key = u.deptName || '未分配'
    map[key] = (map[key] || 0) + 1
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
})

const statusDist = computed(() => {
  const map: Record<string, number> = {}
  allUsers.value.forEach((u) => {
    map[u.status] = (map[u.status] || 0) + 1
  })
  return Object.entries(map).map(([status, value]) => ({ status, value }))
})

const roleDist = computed(() => {
  const map: Record<string, number> = {}
  allUsers.value.forEach((u) => {
    if (!u.roleNames.length) {
      map['未分配'] = (map['未分配'] || 0) + 1
      return
    }
    u.roleNames.forEach((r) => {
      map[r] = (map[r] || 0) + 1
    })
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
})

const metrics = computed(() => [
  { label: '用户总数', value: Number(stats.value.userTotal || allUsers.value.length), icon: 'UserFilled', color: 'var(--color-primary)', suffix: '人', decimals: 0, tip: '全部系统账号' },
  { label: '启用账号', value: Number(stats.value.userActive || 0), icon: 'CircleCheck', color: 'var(--color-success)', suffix: '人', decimals: 0, tip: '状态为正常' },
  { label: '今日登录', value: Number(stats.value.loginToday || 0), icon: 'Key', color: '#0EA5E9', suffix: '次', decimals: 0, tip: '今日登录日志条数' },
  { label: '角色数量', value: Number(stats.value.roleTotal || roleOptions.value.length), icon: 'Lock', color: 'var(--color-warning)', suffix: '个', decimals: 0, tip: '可用于授权的角色' }
])

const deptOption = computed(() => {
  const list = [...deptDist.value].reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 人' },
    xAxis: { type: 'value', name: '人数', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((d) => d.name), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#2563EB' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((d) => d.value)
      }
    ]
  }
})

const statusOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 人 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: statusDist.value.map((s) => ({
        name: dictLabel(USER_STATUS, s.status),
        value: s.value
      }))
    }
  ]
}))

const roleOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 人 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 10 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['40%', '64%'],
      center: ['50%', '40%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: roleDist.value.map((r) => ({ name: r.name, value: r.value }))
    }
  ]
}))

async function loadStat(): Promise<void> {
  const [all, depts, roles, stat] = await Promise.all([
    systemApi.users({ page: 1, pageSize: 500 }),
    systemApi.departments(false),
    systemApi.roles({ page: 1, pageSize: 100 }),
    systemApi.statistics()
  ])
  allUsers.value = all.list
  deptFlat.value = depts
  roleOptions.value = roles.list
  stats.value = stat as unknown as Record<string, number>
}

function reloadAll(): void {
  load()
  loadStat()
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  username: '',
  name: '',
  password: '',
  deptId: '',
  phone: '',
  email: '',
  dataScope: 'DEPT',
  status: 'ACTIVE',
  roleIds: [] as string[]
})

const rules: FormRules = {
  username: [required('登录账号')],
  name: [required('姓名')],
  password: [
    required('初始密码'),
    {
      validator: (_r, value: string, cb: (e?: Error) => void) => {
        if (!value) return cb()
        if (value.length < 8) return cb(new Error('密码长度至少 8 位'))
        if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
          return cb(new Error('密码需包含大小写字母与数字'))
        }
        cb()
      },
      trigger: 'blur'
    }
  ],
  deptId: [requiredSelect('所属部门')],
  phone: [required('手机号'), phoneRule],
  email: [emailRule],
  dataScope: [requiredSelect('数据范围')],
  status: [requiredSelect('账号状态')]
}

function openDialog(row?: unknown): void {
  const u = row as User | undefined
  Object.assign(form, {
    id: u?.id || '',
    username: u?.username || '',
    name: u?.name || '',
    password: '',
    deptId: u?.deptId || '',
    phone: u?.phone || '',
    email: u?.email || '',
    dataScope: u?.dataScope || 'DEPT',
    status: u?.status || 'ACTIVE',
    roleIds: u?.roleIds ? [...u.roleIds] : []
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const roles = roleOptions.value.filter((r) => form.roleIds.includes(r.id))
    const payload: Record<string, unknown> = {
      ...form,
      deptName: deptFlat.value.find((d) => d.id === form.deptId)?.name || '',
      roleNames: roles.map((r) => r.name),
      roleCodes: roles.map((r) => r.code)
    }
    if (form.id) {
      delete payload.password
      delete payload.id
      await systemApi.updateUser(form.id, payload)
      ElMessage.success('用户已更新')
    } else {
      await systemApi.createUser(payload)
      ElMessage.success('用户已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

// ---------------- 行内操作 ----------------
const roleVisible = ref(false)
const currentUser = ref<User | null>(null)
const roleIds = ref<string[]>([])

async function onCommand(cmd: string, row: unknown): Promise<void> {
  const u = row as User
  if (cmd === 'roles') {
    currentUser.value = u
    roleIds.value = [...u.roleIds]
    roleVisible.value = true
    return
  }
  if (cmd === 'reset') {
    await ElMessageBox.confirm(`确认重置「${u.name}」的登录密码？系统将生成随机初始密码。`, '重置密码', {
      type: 'warning',
      confirmButtonText: '重置'
    })
    const res = await systemApi.userAction(u.id, 'reset-password')
    await ElMessageBox.alert(
      `账号：${u.username}\n新密码：${res.newPassword || ''}\n\n请通过安全渠道告知用户，并提示其首次登录后立即修改。`,
      '重置成功',
      { confirmButtonText: '我已记录' }
    )
    return
  }
  if (cmd === 'toggle') {
    await systemApi.userAction(u.id, 'toggle-status')
    ElMessage.success(u.status === 'ACTIVE' ? '账号已停用' : '账号已启用')
    reloadAll()
    return
  }
  if (cmd === 'remove') {
    await ElMessageBox.confirm(`确认删除用户「${u.name}（${u.username}）」？删除后无法恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      confirmButtonClass: 'el-button--danger'
    })
    await systemApi.removeUser(u.id)
    ElMessage.success('用户已删除')
    reloadAfterDelete()
    loadStat()
  }
}

async function submitRoles(): Promise<void> {
  if (!currentUser.value) return
  submitting.value = true
  try {
    await systemApi.userAction(currentUser.value.id, 'assign-roles', { roleIds: roleIds.value })
    ElMessage.success('角色已更新')
    roleVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'username', label: '登录账号' },
  { key: 'name', label: '姓名' },
  { key: 'deptName', label: '所属部门' },
  { key: 'roleNames', label: '角色', formatter: (r: User) => r.roleNames.join('/') },
  { key: 'dataScope', label: '数据范围', formatter: (r: User) => dictLabel(DATA_SCOPE, r.dataScope) },
  { key: 'phone', label: '手机号' },
  { key: 'email', label: '邮箱' },
  { key: 'status', label: '状态', formatter: (r: User) => dictLabel(USER_STATUS, r.status) },
  { key: 'lastLoginAt', label: '最近登录' },
  { key: 'lastLoginIp', label: '最近登录 IP' },
  { key: 'createdAt', label: '创建时间' }
]

onMounted(() => {
  loadStat()
})
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11.5px;
}
.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;

  &__avatar {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--color-primary);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    flex-shrink: 0;
  }
  &__body {
    min-width: 0;
  }
  &__name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--text-primary);
  }
  &__sub {
    color: var(--text-placeholder);
    margin-top: 2px;
  }
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.role-assign {
  &__user {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--bg-hover);
    font-size: 13px;

    .label {
      color: var(--text-secondary);
    }
    .value {
      color: var(--text-primary);
      font-weight: 600;
    }
  }
}
</style>
