<template>
  <div class="login">
    <!-- 左侧品牌区 -->
    <div class="login__brand">
      <div class="brand-inner">
        <div class="brand-logo">
          <img src="@/assets/images/logo.svg" alt="logo" />
          <span>智能硬件兼容管理平台</span>
        </div>
        <h1 class="brand-title">
          智能硬件多终端<br />
          兼容管理系统与技术服务
        </h1>
        <p class="brand-desc">
          统一管理设备资产、固件版本、终端机型与兼容性矩阵，<br />
          沉淀兼容性测试知识，闭环技术服务工单，驱动运营决策。
        </p>
        <ul class="brand-points">
          <li v-for="p in points" :key="p.title">
            <el-icon :size="18"><component :is="p.icon" /></el-icon>
            <div>
              <strong>{{ p.title }}</strong>
              <span>{{ p.desc }}</span>
            </div>
          </li>
        </ul>
        <p class="brand-copyright">© 2026 星越智联科技（苏州）有限公司 · 演示环境数据均为虚构</p>
      </div>
      <div class="brand-glow brand-glow--1" />
      <div class="brand-glow brand-glow--2" />
    </div>

    <!-- 右侧登录区 -->
    <div class="login__form">
      <div class="form-inner">
        <h2 class="form-title">欢迎回来</h2>
        <p class="form-subtitle">请登录以继续使用系统</p>

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @submit.prevent="handleLogin">
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="请输入账号" clearable>
              <template #prefix><el-icon><User /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              show-password
              @keyup.enter="handleLogin"
            >
              <template #prefix><el-icon><Lock /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item>
            <div class="form-row">
              <el-checkbox v-model="remember">记住账号</el-checkbox>
              <el-button link type="primary" @click="fillDemo('admin')">演示账号一键登录</el-button>
            </div>
          </el-form-item>
          <el-button type="primary" class="submit-btn" :loading="loading" @click="handleLogin">
            登 录
          </el-button>
        </el-form>

        <el-divider><span class="divider-text">选择角色快速体验</span></el-divider>

        <div v-loading="demoLoading" class="demo-grid">
          <div
            v-for="acc in demoAccounts"
            :key="acc.username"
            class="demo-card"
            :class="{ active: form.username === acc.username }"
            @click="fillDemo(acc.username)"
          >
            <div class="demo-card__avatar" :style="{ background: roleColor(acc.roleCode) }">
              {{ acc.label.slice(0, 1) }}
            </div>
            <div class="demo-card__info">
              <div class="name">{{ acc.label }}</div>
              <div class="desc">{{ acc.desc }}</div>
            </div>
            <el-icon v-if="form.username === acc.username" class="check"><CircleCheckFilled /></el-icon>
          </div>
        </div>

        <p class="form-tip">
          演示环境：任意账号密码均可登录（密码请随意输入，长度 ≥ 6 位），点击上方角色卡片可一键填充并登录。
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { useUserStore } from '@/stores/modules/user'
import { useAppStore } from '@/stores/modules/app'
import { authApi, type DemoAccount } from '@/api/modules/auth'
import { storage } from '@/utils/storage'

defineOptions({ name: 'LoginPage' })

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const appStore = useAppStore()

const formRef = ref<FormInstance>()
const loading = ref(false)
const demoLoading = ref(false)
const remember = ref(true)
const demoAccounts = ref<DemoAccount[]>([])

const form = reactive({
  username: storage.get<string>('remember_username', 'admin') || 'admin',
  password: '123456'
})

const rules: FormRules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度不得少于 6 位', trigger: 'blur' }
  ]
}

const points = [
  { icon: 'Cpu', title: '设备与固件全生命周期', desc: '台账、监控、远程配置、OTA 灰度与回滚' },
  { icon: 'Grid', title: '兼容性矩阵', desc: '设备 × 固件 × 终端 × 系统版本 一目了然' },
  { icon: 'Notebook', title: '测试闭环', desc: '计划 → 用例 → 执行 → 缺陷 → 报告全链路追溯' },
  { icon: 'Service', title: '技术服务标准化', desc: '工单流转、SLA 计时、远程协助与知识库' }
]

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: '#DC2626',
  SYS_ADMIN: '#8B5CF6',
  TEST_ENGINEER: '#2563EB',
  FIRMWARE_ENGINEER: '#0EA5E9',
  SUPPORT_ENGINEER: '#16A34A',
  OPERATOR: '#F59E0B',
  CUSTOMER: '#64748B'
}

function roleColor(code: string): string {
  return ROLE_COLORS[code] || '#2563EB'
}

function fillDemo(username: string): void {
  form.username = username
  form.password = '123456'
  handleLogin()
}

async function handleLogin(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    await userStore.login(form.username, form.password)
    if (remember.value) storage.set('remember_username', form.username)
    else storage.remove('remember_username')
    await userStore.fetchProfile()
    ElMessage.success(`欢迎回来，${userStore.name}`)
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.replace(redirect)
  } catch {
    /* 错误提示已由请求拦截器统一处理 */
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  appStore.initTheme()
  demoLoading.value = true
  try {
    demoAccounts.value = await authApi.demoAccounts()
  } catch {
    /* 忽略 */
  } finally {
    demoLoading.value = false
  }
})
</script>

<style scoped lang="scss">
.login {
  display: flex;
  height: 100vh;
  width: 100%;
  overflow: hidden;
  background: var(--bg-body);
}

/* ---------- 左侧品牌区 ---------- */
.login__brand {
  position: relative;
  flex: 1.15;
  background: linear-gradient(150deg, #1d4ed8 0%, #2563eb 42%, #0ea5e9 100%);
  color: #fff;
  display: flex;
  align-items: center;
  padding: 56px 60px;
  overflow: hidden;

  @include respond-to(1200px) {
    display: none;
  }
}
.brand-inner {
  position: relative;
  z-index: 2;
  max-width: 520px;
}
.brand-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.5px;
  margin-bottom: 40px;

  img {
    width: 34px;
    height: 34px;
  }
}
.brand-title {
  font-size: 38px;
  line-height: 1.35;
  font-weight: 700;
  margin: 0 0 18px;
  letter-spacing: 1px;
}
.brand-desc {
  font-size: 14px;
  line-height: 1.9;
  opacity: 0.86;
  margin: 0 0 34px;
}
.brand-points {
  list-style: none;
  margin: 0 0 40px;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 20px;

  li {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 10px;
    padding: 12px 14px;
    backdrop-filter: blur(4px);

    strong {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 3px;
    }
    span {
      font-size: 11.5px;
      opacity: 0.82;
      line-height: 1.5;
    }
  }
}
.brand-copyright {
  font-size: 12px;
  opacity: 0.68;
  margin: 0;
}
.brand-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  opacity: 0.4;
}
.brand-glow--1 {
  width: 420px;
  height: 420px;
  background: #60a5fa;
  top: -120px;
  right: -80px;
}
.brand-glow--2 {
  width: 360px;
  height: 360px;
  background: #22d3ee;
  bottom: -140px;
  left: -60px;
}

/* ---------- 右侧登录区 ---------- */
.login__form {
  width: 520px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: var(--bg-container);
  overflow-y: auto;

  @include respond-to(1200px) {
    width: 100%;
  }
}
.form-inner {
  width: 100%;
  max-width: 400px;
}
.form-title {
  font-size: 26px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 6px;
}
.form-subtitle {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0 0 26px;
}
.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.submit-btn {
  width: 100%;
  height: 44px;
  font-size: 15px;
  letter-spacing: 4px;
}
.divider-text {
  font-size: 12px;
  color: var(--text-secondary);
}
.demo-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  min-height: 60px;
}
.demo-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  background: var(--bg-container);

  &:hover {
    border-color: var(--color-primary);
    box-shadow: 0 2px 10px rgba(37, 99, 235, 0.12);
  }
  &.active {
    border-color: var(--color-primary);
    background: var(--color-primary-soft);
  }
  .check {
    position: absolute;
    right: 8px;
    top: 8px;
    color: var(--color-primary);
    font-size: 14px;
  }
}
.demo-card__avatar {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: #fff;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.demo-card__info {
  min-width: 0;
  .name {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-primary);
    @include text-ellipsis(1);
  }
  .desc {
    font-size: 11px;
    color: var(--text-secondary);
    margin-top: 2px;
    @include text-ellipsis(1);
  }
}
.form-tip {
  margin: 18px 0 0;
  font-size: 11.5px;
  color: var(--text-placeholder);
  line-height: 1.7;
}
</style>
