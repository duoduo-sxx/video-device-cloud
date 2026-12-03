<template>
  <div class="page-container">
    <AppPageHeader title="个人中心" subtitle="查看个人档案、维护联系方式与头像，并了解当前账号的角色与权限范围" />

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :tip="m.tip" />
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="15">
        <!-- 身份封面 -->
        <div class="profile-cover">
          <div class="profile-cover__bg" />
          <div class="profile-cover__main">
            <el-avatar :size="72" :src="user?.avatar || undefined" class="profile-cover__avatar">
              {{ avatarText }}
            </el-avatar>
            <div class="profile-cover__info">
              <div class="profile-cover__name">
                {{ user?.name || '未登录' }}
                <el-tag v-if="userStore.isSuperAdmin" size="small" type="danger" effect="dark">超级管理员</el-tag>
              </div>
              <div class="profile-cover__sub">
                <span class="mono">@{{ user?.username }}</span>
                <el-divider direction="vertical" />
                <span>{{ user?.deptName || '—' }}</span>
                <el-divider direction="vertical" />
                <span>{{ dataScopeLabel }}</span>
              </div>
              <div class="profile-cover__roles">
                <el-tag v-for="r in userStore.roles" :key="r.id" size="small" effect="plain">{{ r.name }}</el-tag>
                <span v-if="!userStore.roles.length" class="text-secondary">暂无角色</span>
              </div>
            </div>
            <div class="profile-cover__actions">
              <el-button @click="$router.push('/profile/password')">
                <el-icon><Lock /></el-icon>
                修改密码
              </el-button>
            </div>
          </div>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">基本资料</span>
            <span class="text-secondary">仅姓名、手机号、邮箱与头像可自行修改</span>
          </div>
          <el-form ref="formRef" :model="form" :rules="rules" label-width="110px" class="profile-form">
            <el-row :gutter="16">
              <el-col :xs="24" :md="12">
                <el-form-item label="姓名" prop="name">
                  <el-input v-model="form.name" placeholder="请输入真实姓名" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12">
                <el-form-item label="登录账号">
                  <el-input :model-value="user?.username" disabled />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12">
                <el-form-item label="手机号" prop="phone">
                  <el-input v-model="form.phone" placeholder="请输入手机号" maxlength="11" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12">
                <el-form-item label="邮箱" prop="email">
                  <el-input v-model="form.email" placeholder="请输入邮箱" />
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="头像地址" prop="avatar">
                  <el-input v-model="form.avatar" placeholder="填写图片 URL，留空则显示姓名首字" />
                </el-form-item>
              </el-col>
            </el-row>
            <el-form-item>
              <el-button type="primary" :loading="saving" @click="submit">保存修改</el-button>
              <el-button @click="resetForm">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">角色与权限</span>
            <span class="text-secondary">由管理员在「角色权限」中统一配置</span>
          </div>
          <el-table :data="userStore.roles" size="small" border>
            <el-table-column type="index" label="#" width="52" align="center" />
            <el-table-column prop="name" label="角色名称" min-width="140" />
            <el-table-column prop="code" label="角色标识" width="160">
              <template #default="{ row }"><span class="mono">{{ row.code }}</span></template>
            </el-table-column>
            <el-table-column prop="dataScope" label="数据范围" width="140">
              <template #default="{ row }">
                <el-tag size="small" effect="light">{{ dataScopeLabelOf(row.dataScope) }}</el-tag>
              </template>
            </el-table-column>
          </el-table>

          <div class="perm-block">
            <div class="perm-block__title">
              已授权操作权限
              <span class="text-secondary">共 {{ userStore.permissionCodes.length }} 项</span>
            </div>
            <div v-if="userStore.permissionCodes.length" class="perm-tags">
              <el-tag v-for="p in userStore.permissionCodes" :key="p" size="small" effect="plain" class="perm-tag">
                {{ p }}
              </el-tag>
            </div>
            <AppEmpty v-else description="暂无独立授权项" />
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :lg="9">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">账号信息</span>
          </div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="用户编号">
              <span class="mono">{{ user?.id || '—' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="所属部门">{{ user?.deptName || '—' }}</el-descriptions-item>
            <el-descriptions-item label="数据范围">{{ dataScopeLabel }}</el-descriptions-item>
            <el-descriptions-item label="账号状态">
              <el-tag :type="user?.status === 'ACTIVE' ? 'success' : 'danger'" size="small" effect="light">
                {{ user?.status === 'ACTIVE' ? '正常' : '已停用' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="最近登录">
              <span class="tnum">{{ user?.lastLoginAt || '—' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="创建时间">
              <span class="tnum">{{ user?.createdAt || '—' }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">权限覆盖</span>
            <span class="text-secondary">可访问菜单占比</span>
          </div>
          <AppChart :option="permOption" :height="230" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">我的操作动态</span>
            <el-button link type="primary" size="small" @click="loadLogs">
              <el-icon><Refresh /></el-icon>
              刷新
            </el-button>
          </div>
          <ul class="log-list">
            <li v-for="log in logs" :key="log.id" class="log-item">
              <span class="log-item__dot" :style="{ background: log.result === 'SUCCESS' ? '#16A34A' : '#DC2626' }" />
              <div class="log-item__body">
                <div class="log-item__action">
                  <el-tag size="small" effect="plain">{{ log.module }}</el-tag>
                  <span class="t">{{ log.action }}</span>
                </div>
                <div class="log-item__meta">
                  <span class="tnum">{{ log.createdAt }}</span>
                  <span class="text-secondary">· {{ log.duration }}ms</span>
                </div>
              </div>
            </li>
            <li v-if="!logs.length" class="log-empty">暂无操作记录</li>
          </ul>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormItemRule } from 'element-plus'
import { authApi, systemApi } from '@/api/modules'
import { useUserStore } from '@/stores/modules/user'
import { DATA_SCOPE, dictLabel } from '@/types/enums'
import { required, phoneRule, emailRule } from '@/utils/validate'
import type { OperationLog } from '@/types/models'

defineOptions({ name: 'Profile' })

const userStore = useUserStore()
const user = computed(() => userStore.userInfo)

const avatarText = computed(() => (user.value?.name || 'U').slice(0, 1))

const dataScopeLabel = computed(() => dictLabel(DATA_SCOPE, user.value?.dataScope))

function dataScopeLabelOf(scope: string): string {
  return dictLabel(DATA_SCOPE, scope)
}

// ---------------- 基本资料 ----------------
interface ProfileForm {
  name: string
  phone: string
  email: string
  avatar: string
}

const form = reactive<ProfileForm>({
  name: '',
  phone: '',
  email: '',
  avatar: ''
})

const rules: Record<string, FormItemRule[]> = {
  name: [required('请输入姓名')],
  phone: [required('请输入手机号'), phoneRule],
  email: [emailRule]
}

const formRef = ref<FormInstance>()
const saving = ref(false)

function fillForm(): void {
  const u = user.value
  form.name = u?.name || ''
  form.phone = u?.phone || ''
  form.email = u?.email || ''
  form.avatar = u?.avatar || ''
}

function resetForm(): void {
  fillForm()
  formRef.value?.clearValidate()
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const updated = await authApi.updateProfile({ ...form, token: userStore.token })
    userStore.setUserInfo({ ...(user.value as typeof updated), ...updated })
    ElMessage.success('个人资料已更新')
    fillForm()
  } finally {
    saving.value = false
  }
}

// ---------------- 我的数据 ----------------
const logs = ref<OperationLog[]>([])
const logTotal = ref(0)
const todayOperations = ref(0)

async function loadLogs(): Promise<void> {
  const uid = user.value?.id
  if (!uid) return
  const res = await systemApi.operationLogs({ operatorId: uid, page: 1, pageSize: 12, sortBy: 'createdAt', sortOrder: 'desc' })
  logs.value = res.list
  const all = await systemApi.operationLogs({ operatorId: uid, page: 1, pageSize: 500 })
  logTotal.value = all.total
  const today = new Date().toISOString().slice(0, 10)
  todayOperations.value = all.list.filter((l) => l.createdAt.startsWith(today)).length
}

const metrics = computed(() => [
  { label: '我的角色', value: userStore.roles.length, icon: 'UserFilled', color: 'var(--color-primary)', suffix: '个', tip: '当前账号绑定的角色数量' },
  { label: '操作权限', value: userStore.permissionCodes.length, icon: 'Key', color: '#0EA5E9', suffix: '项', tip: '角色合并后的操作权限码' },
  { label: '可访问菜单', value: userStore.menuIds.length, icon: 'Menu', color: '#16A34A', suffix: '个', tip: '按角色授权后可进入的菜单' },
  { label: '今日操作', value: todayOperations.value, icon: 'Histogram', color: '#F59E0B', suffix: '次', tip: '今天由本人产生的操作记录数' }
])

const permOption = computed(() => {
  const permCount = userStore.permissionCodes.length
  const menuCount = userStore.menuIds.length
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c}' },
    series: [
      {
        type: 'pie',
        radius: ['55%', '72%'],
        center: ['50%', '50%'],
        itemStyle: { borderWidth: 0 },
        label: { show: false },
        data: [
          { name: '操作权限', value: permCount || 1, itemStyle: { color: '#2563EB' } },
          { name: '可访问菜单', value: menuCount || 1, itemStyle: { color: '#16A34A' } },
          { name: '最近操作记录', value: logTotal.value || 1, itemStyle: { color: '#F59E0B' } }
        ]
      }
    ],
    legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 }
  }
})

onMounted(async () => {
  if (!userStore.userInfo) {
    await userStore.fetchProfile()
  }
  fillForm()
  loadLogs()
})
</script>

<style scoped lang="scss">
.profile-cover {
  position: relative;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid var(--border-color-light);
  background: var(--bg-card, #fff);
  margin-bottom: 16px;
}
.profile-cover__bg {
  height: 92px;
  background: linear-gradient(120deg, #2563eb 0%, #0ea5e9 45%, #14b8a6 100%);
}
.profile-cover__main {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 0 22px 20px;
  margin-top: -36px;
  flex-wrap: wrap;
}
.profile-cover__avatar {
  border: 3px solid var(--bg-card, #fff);
  background: var(--color-primary);
  font-size: 26px;
  flex-shrink: 0;
}
.profile-cover__info {
  flex: 1;
  min-width: 0;
  padding-top: 38px;
}
.profile-cover__name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 19px;
  font-weight: 600;
  color: var(--text-primary);
}
.profile-cover__sub {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.profile-cover__roles {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.profile-cover__actions {
  padding-top: 42px;
}
.profile-form {
  max-width: 760px;
}
.perm-block {
  margin-top: 18px;
}
.perm-block__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
  .text-secondary {
    font-weight: 400;
  }
}
.perm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 190px;
  overflow-y: auto;
}
.perm-tag {
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 11px;
}
.log-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.log-item {
  display: flex;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px dashed var(--border-color-light);
  &:last-child {
    border-bottom: none;
  }
}
.log-item__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}
.log-item__body {
  min-width: 0;
  flex: 1;
}
.log-item__action {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-regular);
  .t {
    @include text-ellipsis(1);
  }
}
.log-item__meta {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-placeholder);
}
.log-empty {
  padding: 24px 0;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
