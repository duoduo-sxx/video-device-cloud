<template>
  <div class="page-container">
    <AppPageHeader title="终端类型" subtitle="定义需要适配验证的终端类别，作为机型库与矩阵列的分类维度">
      <template #actions>
        <el-button @click="load">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'terminal:type:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增终端类型
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">类型列表</span>
            <span class="text-secondary">共 {{ types.length }} 类终端</span>
          </div>
          <AppTable :data="types" :loading="loading" :show-pagination="false" row-key="id" empty-text="暂无终端类型">
            <el-table-column prop="sort" label="排序" width="70" align="center" />
            <el-table-column prop="name" label="类型名称" min-width="150" />
            <el-table-column prop="code" label="类型编码" width="130">
              <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.code }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="description" label="说明" min-width="200" show-overflow-tooltip />
            <el-table-column prop="modelCount" label="机型数" width="100" align="right">
              <template #default="{ row }">
                <el-link type="primary" underline="never" @click="goModels(row)">
                  <span class="tnum">{{ row.modelCount }}</span>
                </el-link>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'info'">
                  {{ row.status === 'ACTIVE' ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
                <el-button link type="primary" size="small" @click="toggleStatus(row)">
                  {{ row.status === 'ACTIVE' ? '停用' : '启用' }}
                </el-button>
              </template>
            </el-table-column>
          </AppTable>
        </div>
      </el-col>

      <el-col :xs="24" :lg="8">
        <div class="app-card">
          <div class="app-card__header"><span class="title">机型数量分布</span></div>
          <AppChart :option="typeChartOption" :height="260" :empty="!typeStats.length" />
        </div>
        <div class="app-card">
          <div class="app-card__header"><span class="title">终端系统平台占比</span></div>
          <AppChart :option="platformChartOption" :height="260" :empty="!platformStats.length" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑终端类型' : '新增终端类型'"
      :confirm-loading="submitting"
      width="520px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="类型名称" prop="name">
          <el-input v-model="form.name" placeholder="如：智能电视" />
        </el-form-item>
        <el-form-item label="类型编码" prop="code">
          <el-input v-model="form.code" placeholder="大写字母，如 TV" :disabled="!!form.id" />
        </el-form-item>
        <el-form-item label="说明" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="999" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { terminalApi } from '@/api/modules'
import { required } from '@/utils/validate'
import type { TerminalType } from '@/types/models'

defineOptions({ name: 'TerminalType' })

const router = useRouter()

const loading = ref(false)
const submitting = ref(false)
const types = ref<TerminalType[]>([])
const typeStats = ref<{ name: string; code: string; value: number; share: number }[]>([])
const platformStats = ref<{ platform: string; value: number }[]>([])

const PLATFORM_LABEL: Record<string, string> = {
  ANDROID: 'Android',
  IOS: 'iOS',
  HARMONYOS: 'HarmonyOS',
  WINDOWS: 'Windows',
  MACOS: 'macOS',
  LINUX: 'Linux',
  RTOS: 'RTOS'
}

const typeChartOption = computed(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  grid: { left: 8, right: 24, top: 16, bottom: 4, containLabel: true },
  xAxis: { type: 'value' },
  yAxis: { type: 'category', inverse: true, data: typeStats.value.map((t) => t.name) },
  series: [
    {
      type: 'bar',
      barMaxWidth: 16,
      itemStyle: { color: 'var(--color-primary)', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: 'var(--text-secondary)', fontSize: 11 },
      data: typeStats.value.map((t) => t.value)
    }
  ]
}))

const platformChartOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 款 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['46%', '70%'],
      center: ['50%', '44%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: platformStats.value.map((p) => ({ name: PLATFORM_LABEL[p.platform] || p.platform, value: p.value }))
    }
  ]
}))

async function load(): Promise<void> {
  loading.value = true
  try {
    const [list, ts, ps] = await Promise.all([
      terminalApi.types(),
      terminalApi.typeStats(),
      terminalApi.platformStats()
    ])
    types.value = list
    typeStats.value = ts
    platformStats.value = ps
  } finally {
    loading.value = false
  }
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({ id: '', name: '', code: '', description: '', sort: 0 })

const rules: FormRules = {
  name: [required('类型名称')],
  code: [required('类型编码')],
  description: [required('说明')]
}

function openDialog(row?: unknown): void {
  const t = row as TerminalType | undefined
  Object.assign(form, {
    id: t?.id || '',
    name: t?.name || '',
    code: t?.code || '',
    description: t?.description || '',
    sort: t?.sort ?? types.value.length + 1
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    if (form.id) {
      await terminalApi.updateType(form.id, { ...form })
      ElMessage.success('终端类型已更新')
    } else {
      await terminalApi.createType({ ...form })
      ElMessage.success('终端类型已创建')
    }
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row: unknown): Promise<void> {
  const t = row as TerminalType
  await terminalApi.updateType(t.id, { status: t.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' })
  ElMessage.success(t.status === 'ACTIVE' ? '已停用该终端类型' : '已启用该终端类型')
  load()
}

function goModels(row: unknown): void {
  const t = row as TerminalType
  router.push({ path: '/terminal/model', query: { terminalTypeCode: t.code } })
}

onMounted(load)
</script>
