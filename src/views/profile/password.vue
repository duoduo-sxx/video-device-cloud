<template>
  <div class="page-container">
    <AppPageHeader title="修改密码" subtitle="为保障账号安全，建议定期更换密码并避免与其他平台重复使用" show-back>
      <template #actions>
        <el-button @click="$router.push('/profile')">
          <el-icon><User /></el-icon>
          返回个人中心
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">账号密码</span>
            <span class="text-secondary">修改成功后需使用新密码重新登录</span>
          </div>

          <el-form ref="formRef" :model="form" :rules="rules" label-width="110px" class="pwd-form">
            <el-form-item label="当前账号">
              <el-input :model-value="userStore.userInfo?.username" disabled />
            </el-form-item>
            <el-form-item label="原密码" prop="oldPassword">
              <el-input
                v-model="form.oldPassword"
                type="password"
                show-password
                placeholder="请输入当前密码"
                autocomplete="current-password"
              />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input
                v-model="form.newPassword"
                type="password"
                show-password
                placeholder="8-20 位，需包含大小写字母、数字或符号"
                autocomplete="new-password"
              />
            </el-form-item>
            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input
                v-model="form.confirmPassword"
                type="password"
                show-password
                placeholder="请再次输入新密码"
                autocomplete="new-password"
              />
            </el-form-item>

            <el-form-item label="密码强度">
              <div class="strength">
                <div class="strength__bar">
                  <span
                    v-for="i in 4"
                    :key="i"
                    class="strength__seg"
                    :style="{ background: i <= strength.score ? strength.color : 'var(--border-color-light)' }"
                  />
                </div>
                <span class="strength__text" :style="{ color: strength.color }">{{ strength.text }}</span>
              </div>
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving" @click="submit">确认修改</el-button>
              <el-button @click="resetForm">重置</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">密码规则校验</span>
            <span class="text-secondary">满足以下条件可提升账号安全等级</span>
          </div>
          <ul class="check-list">
            <li v-for="c in checks" :key="c.label" :class="{ ok: c.pass }">
              <el-icon><component :is="c.pass ? 'CircleCheckFilled' : 'CircleClose'" /></el-icon>
              <span>{{ c.label }}</span>
            </li>
          </ul>
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">安全建议</span>
          </div>
          <ul class="tip-list">
            <li>请勿使用姓名、生日、手机号、工号等易被猜测的信息作为密码。</li>
            <li>避免与邮箱、社交平台、其他业务系统复用同一密码。</li>
            <li>建议每 90 天更换一次密码，连续多次登录失败账号将被自动锁定。</li>
            <li>在公共设备登录后请及时退出，避免账号被他人使用。</li>
          </ul>
          <div class="security-meta">
            <span class="text-secondary">最近登录时间</span>
            <span class="tnum">{{ userStore.userInfo?.lastLoginAt || '—' }}</span>
          </div>
          <div class="security-meta">
            <span class="text-secondary">最近登录 IP</span>
            <span class="mono">{{ userStore.userInfo?.lastLoginIp || '—' }}</span>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormItemRule } from 'element-plus'
import { authApi } from '@/api/modules'
import { useUserStore } from '@/stores/modules/user'
import { required, passwordStrength } from '@/utils/validate'

defineOptions({ name: 'ProfilePassword' })

const router = useRouter()
const userStore = useUserStore()

interface PasswordForm {
  oldPassword: string
  newPassword: string
  confirmPassword: string
}

const form = reactive<PasswordForm>({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const strength = computed(() => passwordStrength(form.newPassword))

function validateNewPassword(_rule: unknown, value: string, callback: (e?: Error) => void): void {
  if (!value) return callback(new Error('请输入新密码'))
  if (value.length < 8 || value.length > 20) return callback(new Error('新密码长度需为 8-20 位'))
  if (value === form.oldPassword) return callback(new Error('新密码不能与原密码相同'))
  const weak = !/[a-zA-Z]/.test(value) || !/\d/.test(value)
  if (weak) return callback(new Error('新密码需同时包含字母与数字'))
  return callback()
}

function validateConfirm(_rule: unknown, value: string, callback: (e?: Error) => void): void {
  if (!value) return callback(new Error('请再次输入新密码'))
  if (value !== form.newPassword) return callback(new Error('两次输入的新密码不一致'))
  return callback()
}

const rules: Record<string, FormItemRule[]> = {
  oldPassword: [required('请输入原密码')],
  newPassword: [{ validator: validateNewPassword, trigger: 'blur' }],
  confirmPassword: [{ validator: validateConfirm, trigger: 'blur' }]
}

const checks = computed(() => {
  const v = form.newPassword
  return [
    { label: '长度 8-20 位', pass: v.length >= 8 && v.length <= 20 },
    { label: '包含字母', pass: /[a-zA-Z]/.test(v) },
    { label: '包含数字', pass: /\d/.test(v) },
    { label: '包含特殊符号', pass: /[^\w]/.test(v) },
    { label: '与原密码不同', pass: Boolean(v) && v !== form.oldPassword },
    { label: '两次输入一致', pass: Boolean(v) && v === form.confirmPassword }
  ]
})

const formRef = ref<FormInstance>()
const saving = ref(false)

function resetForm(): void {
  form.oldPassword = ''
  form.newPassword = ''
  form.confirmPassword = ''
  formRef.value?.clearValidate()
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await authApi.updatePassword({ oldPassword: form.oldPassword, newPassword: form.newPassword })
    ElMessage.success('密码修改成功，请使用新密码重新登录')
    resetForm()
    await ElMessageBox.confirm('密码已更新，是否立即退出并使用新密码重新登录？', '修改成功', {
      type: 'success',
      confirmButtonText: '立即退出',
      cancelButtonText: '稍后再说'
    })
    userStore.logout()
    router.push('/login')
  } catch {
    // 用户选择稍后再说或校验失败，保持当前页面
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.pwd-form {
  max-width: 560px;
}
.strength {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}
.strength__bar {
  display: flex;
  gap: 6px;
  flex: 1;
  max-width: 240px;
}
.strength__seg {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  transition: background 0.25s;
}
.strength__text {
  font-size: 12.5px;
  font-weight: 600;
}
.check-list {
  list-style: none;
  margin: 0;
  padding: 0;
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 0;
    font-size: 13px;
    color: var(--text-secondary);
    .el-icon {
      font-size: 15px;
      color: var(--text-placeholder);
    }
    &.ok {
      color: var(--text-regular);
      .el-icon {
        color: var(--color-success);
      }
    }
  }
}
.tip-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  color: var(--text-secondary);
  line-height: 2;
}
.security-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  font-size: 12.5px;
  border-top: 1px dashed var(--border-color-light);
  &:first-of-type {
    margin-top: 12px;
  }
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
