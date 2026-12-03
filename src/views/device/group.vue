<template>
  <div class="page-container">
    <AppPageHeader title="分组与标签" subtitle="通过分组构建设备层级，通过标签实现跨分组的灵活归类">
      <template #actions>
        <el-button @click="loadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16">
      <el-col :xs="24" :lg="14">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">设备分组</span>
            <div class="head-actions">
              <el-input v-model="groupKeyword" placeholder="搜索分组名称" clearable size="small" style="width: 170px">
                <template #prefix><el-icon><Search /></el-icon></template>
              </el-input>
              <el-button type="primary" size="small" v-permission="'device:group:create'" @click="openGroupDialog()">
                <el-icon><Plus /></el-icon>
                新建分组
              </el-button>
            </div>
          </div>

          <AppTable
            :data="groupTree"
            :loading="loading"
            row-key="id"
            :show-pagination="false"
            default-expand-all
            empty-text="暂无分组"
          >
            <el-table-column prop="name" label="分组名称" min-width="220" />
            <el-table-column prop="productLineCode" label="所属产品线" width="150">
              <template #default="{ row }">
                <AppStatusTag v-if="row.productLineCode" dict="product_line" :value="row.productLineCode" />
                <span v-else class="text-secondary">-</span>
              </template>
            </el-table-column>
            <el-table-column prop="deviceCount" label="设备数" width="100" align="right">
              <template #default="{ row }"><span class="tnum">{{ row.deviceCount }}</span></template>
            </el-table-column>
            <el-table-column prop="sort" label="排序" width="80" align="center" />
            <el-table-column label="操作" width="200" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openGroupDialog(row)">编辑</el-button>
                <el-button link type="primary" size="small" @click="openGroupDialog(undefined, row.id)">新增子分组</el-button>
                <el-button link type="danger" size="small" @click="removeGroup(row)">删除</el-button>
              </template>
            </el-table-column>
          </AppTable>
        </div>
      </el-col>

      <el-col :xs="24" :lg="10">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">设备标签</span>
            <el-button type="primary" size="small" v-permission="'device:group:create'" @click="openTagDialog">
              <el-icon><Plus /></el-icon>
              新建标签
            </el-button>
          </div>

          <div v-if="tags.length" class="tag-list">
            <div v-for="t in tags" :key="t.id" class="tag-row">
              <el-tag :style="{ borderColor: t.color, color: t.color, background: 'transparent' }" size="small">
                {{ t.name }}
              </el-tag>
              <span class="text-secondary tnum">{{ t.deviceCount }} 台设备</span>
              <el-button link type="danger" size="small" @click="removeTag(t)">删除</el-button>
            </div>
          </div>
          <AppEmpty v-else description="暂无标签" />
        </div>

        <div class="app-card">
          <div class="app-card__header"><span class="title">标签设备分布</span></div>
          <AppChart :option="tagChartOption" :height="260" :empty="!tags.length" empty-text="暂无标签数据" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="groupDialogVisible"
      :title="groupForm.id ? '编辑分组' : '新建分组'"
      :confirm-loading="submitting"
      width="520px"
      @confirm="submitGroup"
    >
      <el-form ref="groupFormRef" :model="groupForm" :rules="groupRules" label-width="100px">
        <el-form-item label="分组名称" prop="name">
          <el-input v-model="groupForm.name" placeholder="请输入分组名称" />
        </el-form-item>
        <el-form-item label="上级分组">
          <el-select v-model="groupForm.parentId" placeholder="作为顶级分组" clearable style="width: 100%">
            <el-option v-for="g in groupOptions" :key="g.id" :label="g.name" :value="g.id" :disabled="g.id === groupForm.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属产品线" prop="productLineCode">
          <el-select v-model="groupForm.productLineCode" placeholder="请选择产品线" style="width: 100%">
            <el-option v-for="p in PRODUCT_LINES" :key="p.value" :label="p.label" :value="p.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="groupForm.sort" :min="0" :max="999" style="width: 160px" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog v-model="tagDialogVisible" title="新建标签" :confirm-loading="submitting" width="460px" @confirm="submitTag">
      <el-form ref="tagFormRef" :model="tagForm" :rules="tagRules" label-width="90px">
        <el-form-item label="标签名称" prop="name">
          <el-input v-model="tagForm.name" placeholder="如：重点客户、老化测试中" />
        </el-form-item>
        <el-form-item label="标签颜色" prop="color">
          <el-color-picker v-model="tagForm.color" :predefine="PRESET_COLORS" />
          <span class="color-preview" :style="{ color: tagForm.color }">{{ tagForm.name || '标签预览' }}</span>
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { deviceApi, deviceGroupApi, deviceTagApi } from '@/api/modules'
import { PRODUCT_LINES } from '@/types/enums'
import { listToTree, filterTree } from '@/utils/tree'
import { required } from '@/utils/validate'
import type { DeviceGroup, DeviceTag } from '@/types/models'

defineOptions({ name: 'DeviceGroup' })

const loading = ref(false)
const submitting = ref(false)
const groups = ref<DeviceGroup[]>([])
const tags = ref<DeviceTag[]>([])
const tagDistribution = ref<{ name: string; value: number; color: string }[]>([])
const groupKeyword = ref('')

const PRESET_COLORS = ['#2f6feb', '#00b42a', '#ff7d00', '#f53f3f', '#7d5fff', '#14c9c9', '#86909c']

const groupTree = computed(() => {
  const tree = listToTree<DeviceGroup>(groups.value)
  return groupKeyword.value ? filterTree(tree, groupKeyword.value) : tree
})

const groupOptions = computed(() => groups.value)

const tagChartOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 台 ({d}%)' },
  legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['50%', '44%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 4, borderWidth: 0 },
      label: { show: false },
      data: tagDistribution.value.map((t) => ({ name: t.name, value: t.value, itemStyle: { color: t.color } }))
    }
  ]
}))

async function loadAll(): Promise<void> {
  loading.value = true
  try {
    const [g, t, dist] = await Promise.all([
      deviceGroupApi.list(),
      deviceTagApi.list(),
      deviceApi.tagDistribution()
    ])
    groups.value = g
    tags.value = t
    tagDistribution.value = dist
  } finally {
    loading.value = false
  }
}

// ---------------- 分组 ----------------
const groupDialogVisible = ref(false)
const groupFormRef = ref<FormInstance>()
const groupForm = reactive({ id: '', name: '', parentId: undefined as string | undefined, productLineCode: '', sort: 0 })

const groupRules: FormRules = {
  name: [required('分组名称')],
  productLineCode: [required('所属产品线', 'change')]
}

function openGroupDialog(row?: unknown, parentId?: string): void {
  const g = row as DeviceGroup | undefined
  Object.assign(groupForm, {
    id: g?.id || '',
    name: g?.name || '',
    parentId: g ? g.parentId || undefined : parentId,
    productLineCode: g?.productLineCode || PRODUCT_LINES[0]?.value || '',
    sort: g?.sort ?? 0
  })
  groupDialogVisible.value = true
}

async function submitGroup(): Promise<void> {
  const valid = await groupFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const payload = { ...groupForm, parentId: groupForm.parentId || null }
    if (groupForm.id) {
      await deviceGroupApi.update(groupForm.id, payload)
      ElMessage.success('分组已更新')
    } else {
      await deviceGroupApi.create(payload)
      ElMessage.success('分组创建成功')
    }
    groupDialogVisible.value = false
    loadAll()
  } finally {
    submitting.value = false
  }
}

async function removeGroup(row: unknown): Promise<void> {
  const g = row as DeviceGroup
  const hasChild = groups.value.some((x) => x.parentId === g.id)
  await ElMessageBox.confirm(
    hasChild ? `分组「${g.name}」下仍存在子分组，删除后子分组将变为顶级分组。确认删除？` : `确认删除分组「${g.name}」？`,
    '删除确认',
    { type: 'warning', confirmButtonText: '删除', confirmButtonClass: 'el-button--danger' }
  )
  await deviceGroupApi.remove(g.id)
  ElMessage.success('分组已删除')
  loadAll()
}

// ---------------- 标签 ----------------
const tagDialogVisible = ref(false)
const tagFormRef = ref<FormInstance>()
const tagForm = reactive({ name: '', color: PRESET_COLORS[0] })

const tagRules: FormRules = { name: [required('标签名称')], color: [required('标签颜色', 'change')] }

function openTagDialog(): void {
  Object.assign(tagForm, { name: '', color: PRESET_COLORS[tags.value.length % PRESET_COLORS.length] })
  tagDialogVisible.value = true
}

async function submitTag(): Promise<void> {
  const valid = await tagFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await deviceTagApi.create({ ...tagForm })
    ElMessage.success('标签创建成功')
    tagDialogVisible.value = false
    loadAll()
  } finally {
    submitting.value = false
  }
}

async function removeTag(row: DeviceTag): Promise<void> {
  await ElMessageBox.confirm(`确认删除标签「${row.name}」？已打该标签的 ${row.deviceCount} 台设备将自动移除该标签。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await deviceTagApi.remove(row.id)
  ElMessage.success('标签已删除')
  loadAll()
}

onMounted(loadAll)
</script>

<style scoped lang="scss">
.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tag-list {
  display: flex;
  flex-direction: column;
}
.tag-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color);
  &:last-child {
    border-bottom: none;
  }
  span {
    flex: 1;
    font-size: 12px;
  }
}
.color-preview {
  margin-left: 12px;
  font-size: 13px;
}
</style>
