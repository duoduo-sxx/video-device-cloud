// ============================================================
// 通用校验规则
// ============================================================
import type { FormItemRule } from 'element-plus'

export const required = (message: string, trigger: 'blur' | 'change' = 'blur'): FormItemRule => ({
  required: true,
  message,
  trigger
})

export const requiredSelect = (message: string): FormItemRule => ({
  required: true,
  message,
  trigger: 'change'
})

export const phoneRule: FormItemRule = {
  pattern: /^1[3-9]\d{9}$/,
  message: '请输入正确的手机号',
  trigger: 'blur'
}

export const emailRule: FormItemRule = {
  pattern: /^[\w.-]+@[\w-]+(\.[\w-]+)+$/,
  message: '请输入正确的邮箱地址',
  trigger: 'blur'
}

export const ipRule: FormItemRule = {
  pattern: /^(\d{1,3}\.){3}\d{1,3}$/,
  message: '请输入正确的 IP 地址',
  trigger: 'blur'
}

export const versionRule: FormItemRule = {
  pattern: /^v\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/,
  message: '版本号格式应为 v1.0.0 或 v1.0.0-rc1',
  trigger: 'blur'
}

export const macRule: FormItemRule = {
  pattern: /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/,
  message: '请输入正确的 MAC 地址（AA:BB:CC:DD:EE:FF）',
  trigger: 'blur'
}

export const snRule: FormItemRule = {
  pattern: /^SN-[A-Z]{2}\d{2}[A-Z]-\d{6}$/,
  message: '序列号格式应为 SN-GW24A-000187',
  trigger: 'blur'
}

/** 密码强度 */
export function passwordStrength(pwd: string): { score: number; text: string; color: string } {
  let score = 0
  if (pwd.length >= 8) score++
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++
  if (/\d/.test(pwd)) score++
  if (/[^\w]/.test(pwd)) score++
  const map = [
    { text: '过短', color: 'var(--color-danger)' },
    { text: '弱', color: 'var(--color-danger)' },
    { text: '中', color: 'var(--color-warning)' },
    { text: '强', color: 'var(--color-success)' },
    { text: '很强', color: 'var(--color-success)' }
  ]
  return { score, ...map[score] }
}

/** 通用表单规则生成器 */
export function buildRules<T extends Record<string, unknown>>(
  config: Partial<Record<keyof T, FormItemRule[]>>
): Record<string, FormItemRule[]> {
  return config as Record<string, FormItemRule[]>
}
