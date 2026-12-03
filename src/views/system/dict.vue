<template>
  <div class="page-container">
    <AppPageHeader title="数据字典" subtitle="维护枚举字典项与标签颜色，全站下拉、标签与状态展示均取自此配置">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'system:dict:manage'" type="primary" :disabled="!currentType" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新增字典项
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

    <el-row :gutter="16">
      <el-col :xs="24" :lg="8">
        <div class="app-card type-card">
          <div class="app-card__header">
            <span class="title">字典类型</span>
            <span class="text-secondary">{{ filteredTypes.length }} / {{ types.length }}</span>
          </div>
          <el-input v-model="typeKeyword" placeholder="搜索类型编码 / 名称" clearable>
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-scrollbar max-height="560px" class="type-list">
            <div
              v-for="t in filteredTypes"
              :key="t.id"
              class="type-item"
              :class="{ active: currentType?.id === t.id }"
              @click="selectType(t)"
            >
              <div class="type-item__body">
                <div class="type-item__name">
                  {{ t.name }}
                  <el-tag v-if="t.status === 'DISABLED'" size="small" type="info" effect="plain">停用</el-tag>
                </div>
                <div class="type-item__code mono">{{ t.code }}</div>
              </div>
              <el-tag size="small" effect="plain" type="primary">{{ t.itemCount }} 项</el-tag>
            </div>
          </el-scrollbar>
          <AppEmpty v-if="!filteredTypes.length" description="未找到匹配的字典类型" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">字典项数量分布</span>
            <span class="text-secondary">TOP10</span>
          </div>
          <AppChart :option="countOption" :height="290" :empty="!countDist.length" />
        </div>
      </el-col>

      <el-col :xs="24" :lg="16">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">{{ currentType ? `${currentType.name} · 字典项` : '字典项' }}</span>
            <span v-if="currentType" class="text-secondary">
              <span class="mono">{{ currentType.code }}</span> · 共 {{ total }} 项
            </span>
          </div>

          <AppEmpty v-if="!currentType" description="请从左侧选择一个字典类型" />

          <template v-else>
            <div class="type-meta">
              <span class="label">类型说明</span>
              <span>{{ currentType.remark || '—' }}</span>
              <el-tag size="small" :type="currentType.status === 'ACTIVE' ? 'success' : 'info'" effect="light" class="ml">
                {{ currentType.status === 'ACTIVE' ? '启用中' : '已停用' }}
              </el-tag>
            </div>

            <AppSearchBar :loading="itemLoading" @search="handleSearch" @reset="handleReset">
              <el-form-item label="关键词">
                <el-input
                  v-model="searchForm.keyword"
                  placeholder="标签 / 字典值"
                  clearable
                  style="width: 220px"
                  @keyup.enter="handleSearch"
                />
              </el-form-item>
            </AppSearchBar>

            <AppTable
              :data="items"
              :loading="itemLoading"
              :total="total"
              :page="state.page"
              :page-size="state.pageSize"
              :default-sort="{ prop: 'sort', order: 'ascending' }"
              row-key="id"
              @update:page="handlePageChange"
              @update:page-size="handleSizeChange"
              @sort-change="handleSortChange"
            >
              <template #toolbar-right>
                <el-button @click="exportItems">
                  <el-icon><Download /></el-icon>
                  导出 CSV
                </el-button>
              </template>

              <el-table-column prop="sort" label="排序" width="80" align="right" sortable="custom">
                <template #default="{ row }"><span class="tnum">{{ row.sort }}</span></template>
              </el-table-column>
              <el-table-column prop="label" label="字典标签" min-width="180" show-overflow-tooltip />
              <el-table-column prop="value" label="字典值" min-width="160">
                <template #default="{ row }"><span class="mono">{{ row.value }}</span></template>
              </el-table-column>
              <el-table-column prop="color" label="标签颜色" width="150">
                <template #default="{ row }">
                  <div v-if="row.color" class="color-cell">
                    <i class="swatch" :style="{ background: row.color }" />
                    <span class="mono">{{ row.color }}</span>
                  </div>
                  <span v-else class="text-secondary">跟随主题</span>
                </template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="100">
                <template #default="{ row }">
                  <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'" size="small" effect="light">
                    {{ row.status === 'ACTIVE' ? '启用' : '停用' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="isDefault" label="默认项" width="100" align="center">
                <template #default="{ row }">
                  <el-icon v-if="row.isDefault" class="text-success"><CircleCheckFilled /></el-icon>
                  <span v-else class="text-secondary">—</span>
                </template>
              </el-table-column>

              <el-table-column label="操作" width="150" fixed="right" align="center">
                <template #default="{ row }">
                  <el-button v-permission="'system:dict:manage'" link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
                  <el-button v-permission="'system:dict:manage'" link type="danger" size="small" @click="remove(row)">删除</el-button>
                </template>
              </el-table-column>
            </AppTable>
          </template>
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑字典项' : '新增字典项'"
      :confirm-loading="submitting"
      width="560px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="94px">
        <el-form-item label="所属类型">
          <el-input :model-value="currentType ? `${currentType.name}（${currentType.code}）` : ''" disabled />
        </el-form-item>
        <el-form-item label="字典标签" prop="label">
          <el-input v-model="form.label" placeholder="前端展示文案" maxlength="30" />
        </el-form-item>
        <el-form-item label="字典值" prop="value">
          <el-input v-model="form.value" placeholder="程序内取值" maxlength="40" />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="标签颜色">
              <el-color-picker v-model="form.color" show-alpha />
              <span class="text-secondary ml">用于标签与图表着色</span>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序" prop="sort">
              <el-input-number v-model="form.sort" :min="1" :max="999" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio-button value="ACTIVE">启用</el-radio-button>
            <el-radio-button value="DISABLED">停用</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="设为默认">
          <el-switch v-model="form.isDefault" />
          <span class="text-secondary ml">被选为默认时，表单初始值取该项</span>
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { required } from '@/utils/validate'
import { exportCsv } from '@/utils/download'
import type { DictItemModel, DictTypeModel } from '@/types/models'

defineOptions({ name: 'SysDict' })

const types = ref<DictTypeModel[]>([])
const typeKeyword = ref('')
const currentType = ref<DictTypeModel | null>(null)
const stats = ref<Record<string, number>>({})

const searchForm = reactive({ keyword: '' })

const {
  loading: itemLoading,
  list: items,
  total,
  query: itemQuery,
  search,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange
} = useTable<DictItemModel>({
  fetcher: (params) => systemApi.dictItems({ ...params, dictTypeCode: currentType.value?.code || '' }),
  initialQuery: { keyword: '' },
  defaultSort: { field: 'sort', order: 'asc' },
  immediate: false,
  defaultPageSize: 20
})

const state = itemQuery as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(itemQuery, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '' })
  reset()
}

const filteredTypes = computed(() => {
  const kw = typeKeyword.value.trim()
  if (!kw) return types.value
  return types.value.filter((t) => t.name.includes(kw) || t.code.toLowerCase().includes(kw.toLowerCase()))
})

const countDist = computed(() =>
  [...types.value]
    .map((t) => ({ name: t.name, code: t.code, value: t.itemCount }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
)

const metrics = computed(() => {
  const enabledItems = stats.value.dictItemTotal || 0
  return [
    { label: '字典类型', value: Number(stats.value.dictTotal || types.value.length), icon: 'Collection', color: 'var(--color-primary)', suffix: '类', decimals: 0, tip: '全部字典分类' },
    { label: '字典项总数', value: Number(enabledItems), icon: 'Document', color: '#0EA5E9', suffix: '项', decimals: 0, tip: '全站枚举选项总量' },
    { label: '当前类型项数', value: currentType.value?.itemCount || 0, icon: 'Tickets', color: 'var(--color-warning)', suffix: '项', decimals: 0, tip: '右侧选中类型的字典项' },
    { label: '平均每类项数', value: types.value.length ? Number((enabledItems / types.value.length).toFixed(1)) : 0, icon: 'Odometer', color: 'var(--color-success)', suffix: '项', decimals: 1, tip: '字典项总数 ÷ 字典类型数' }
  ]
})

const countOption = computed(() => {
  const list = [...countDist.value].reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 项' },
    xAxis: { type: 'value', name: '字典项', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((t) => t.name), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 12,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#0EA5E9' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((t) => t.value)
      }
    ]
  }
})

async function loadTypes(): Promise<void> {
  const [res, stat] = await Promise.all([
    systemApi.dictTypes({ page: 1, pageSize: 300 }),
    systemApi.statistics()
  ])
  types.value = res.list
  stats.value = stat as unknown as Record<string, number>
  if (!currentType.value && types.value.length) {
    selectType(types.value[0])
  }
}

function selectType(t: DictTypeModel): void {
  currentType.value = t
  Object.assign(searchForm, { keyword: '' })
  Object.assign(itemQuery, { keyword: '', page: 1 })
  search()
}

function reloadAll(): void {
  typeKeyword.value = ''
  loadTypes()
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  label: '',
  value: '',
  color: '',
  sort: 1,
  status: 'ACTIVE' as 'ACTIVE' | 'DISABLED',
  isDefault: false
})

const rules: FormRules = {
  label: [required('字典标签')],
  value: [required('字典值')]
}

function openDialog(row?: unknown): void {
  const d = row as DictItemModel | undefined
  if (!currentType.value) {
    ElMessage.warning('请先选择字典类型')
    return
  }
  Object.assign(form, {
    id: d?.id || '',
    label: d?.label || '',
    value: d?.value || '',
    color: d?.color || '',
    sort: d?.sort || (currentType.value.itemCount || 0) + 1,
    status: d?.status || 'ACTIVE',
    isDefault: d?.isDefault ?? false
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (!currentType.value) return
  submitting.value = true
  try {
    const payload = { ...form, dictTypeCode: currentType.value.code }
    if (form.id) {
      await systemApi.updateDictItem(form.id, payload)
      ElMessage.success('字典项已更新')
    } else {
      await systemApi.createDictItem(payload)
      ElMessage.success('字典项已创建')
    }
    dialogVisible.value = false
    loadTypes()
    search()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const d = row as DictItemModel
  await ElMessageBox.confirm(`确认删除字典项「${d.label}」？引用该值的业务数据可能显示异常。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await systemApi.removeDictItem(d.id)
  ElMessage.success('字典项已删除')
  loadTypes()
  search()
}

function exportItems(): void {
  if (!items.value.length) {
    ElMessage.warning('当前类型暂无可导出的字典项')
    return
  }
  const columns = [
    { key: 'sort', label: '排序' },
    { key: 'label', label: '字典标签' },
    { key: 'value', label: '字典值' },
    { key: 'color', label: '标签颜色' },
    { key: 'status', label: '状态', formatter: (r: DictItemModel) => (r.status === 'ACTIVE' ? '启用' : '停用') },
    { key: 'isDefault', label: '默认项', formatter: (r: DictItemModel) => (r.isDefault ? '是' : '否') }
  ]
  exportCsv(
    items.value as unknown as Record<string, unknown>[],
    columns as never,
    `字典项-${currentType.value?.name || '未选择'}`
  )
  ElMessage.success(`已导出 ${items.value.length} 项`)
}

onMounted(loadTypes)
</script>

<style scoped lang="scss">
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11.5px;
}
.ml {
  margin-left: 10px;
  font-size: 12px;
}
.type-card {
  margin-bottom: 16px;
}
.type-list {
  margin-top: 12px;
}
.type-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background 0.15s, border-color 0.15s;

  &:hover {
    background: var(--bg-hover);
  }
  &.active {
    background: var(--bg-hover);
    border-color: var(--color-primary);
  }
  &__body {
    min-width: 0;
    flex: 1;
  }
  &__name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--text-primary);
  }
  &__code {
    color: var(--text-placeholder);
    margin-top: 2px;
  }
}
.type-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-regular);
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--bg-hover);
  margin-bottom: 14px;

  .label {
    color: var(--text-secondary);
    flex-shrink: 0;
  }
}
.color-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    border: 1px solid var(--border-color);
    display: inline-block;
    flex-shrink: 0;
  }
}
.text-success {
  color: var(--color-success);
}
</style>
