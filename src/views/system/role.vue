<template>
  <div class="page-container">
    <AppPageHeader title="角色权限" subtitle="定义角色可访问的菜单与操作权限，并按角色分配数据范围">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button v-permission="'system:role:manage'" type="primary" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建角色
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
          placeholder="角色名称 / 编码 / 描述"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        />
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
          :default-sort="{ prop: 'sort', order: 'ascending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 个角色</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '角色清单')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="name" label="角色名称" min-width="190" fixed="left">
            <template #default="{ row }">
              <div class="role-name">
                <span>{{ row.name }}</span>
                <el-tag v-if="row.builtin" size="small" type="warning" effect="plain">内置</el-tag>
              </div>
              <div class="mono sub">{{ row.code }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="角色说明" min-width="230" show-overflow-tooltip />
          <el-table-column prop="dataScope" label="数据范围" width="140">
            <template #default="{ row }">
              <el-tag size="small" type="info" effect="plain">{{ dataScopeLabel(row.dataScope) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="userCount" label="用户数" width="100" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum strong">{{ row.userCount }}</span></template>
          </el-table-column>
          <el-table-column prop="menuIds" label="菜单数" width="100" align="right">
            <template #default="{ row }"><span class="tnum">{{ row.menuIds.length }}</span></template>
          </el-table-column>
          <el-table-column prop="permissionCodes" label="权限点" width="150" align="right">
            <template #default="{ row }">
              <span class="tnum">{{ row.permissionCodes.length }}</span>
              <span class="text-secondary"> / {{ totalPermissions }} 项</span>
            </template>
          </el-table-column>
          <el-table-column prop="sort" label="排序" width="90" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.sort }}</span></template>
          </el-table-column>

          <el-table-column label="操作" width="210" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openPermission(row)">权限配置</el-button>
              <el-button v-permission="'system:role:manage'" link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-button
                v-permission="'system:role:manage'"
                link
                type="danger"
                size="small"
                :disabled="row.builtin || row.userCount > 0"
                @click="remove(row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">角色用户分布</span>
            <span class="text-secondary">TOP8</span>
          </div>
          <AppChart :option="userOption" :height="290" :empty="!roleUserDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header">
            <span class="title">数据范围分布</span>
            <span class="text-secondary">按角色维度</span>
          </div>
          <AppChart :option="scopeOption" :height="250" :empty="!scopeDist.length" />
        </div>

        <div class="app-card">
          <div class="app-card__header"><span class="title">权限说明</span></div>
          <ul class="tips">
            <li><b>菜单权限</b>决定左侧导航是否可见，未勾选则该页面不可访问。</li>
            <li><b>操作权限</b>控制页面内按钮，无权限时按钮自动隐藏。</li>
            <li><b>数据范围</b>决定列表能查到哪些部门的数据，超管不受限制。</li>
            <li>内置角色与仍有用户关联的角色不允许删除。</li>
          </ul>
        </div>
      </el-col>
    </el-row>

    <!-- 新增 / 编辑角色 -->
    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑角色' : '新建角色'"
      :confirm-loading="submitting"
      width="620px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="角色名称" prop="name">
              <el-input v-model="form.name" placeholder="如：区域服务主管" maxlength="24" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="角色编码" prop="code">
              <el-input v-model="form.code" :disabled="!!form.id" placeholder="大写字母加下划线" maxlength="32" />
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
            <el-form-item label="排序" prop="sort">
              <el-input-number v-model="form.sort" :min="1" :max="999" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="角色说明">
              <el-input v-model="form.description" type="textarea" :rows="3" maxlength="120" show-word-limit placeholder="说明该角色的职责与适用人群" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>

    <!-- 权限配置 -->
    <el-drawer v-model="permissionVisible" :title="`权限配置 · ${currentRole?.name || ''}`" size="640px" destroy-on-close>
      <template v-if="currentRole">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          :title="`当前已勾选 ${checkedMenuCount} 个菜单、${checkedPermCount} 项操作权限`"
          class="perm-alert"
        />

        <div class="perm-block">
          <div class="perm-block__title">
            <span>菜单权限</span>
            <div>
              <el-button link type="primary" size="small" @click="toggleAllMenus(true)">全选</el-button>
              <el-button link type="primary" size="small" @click="toggleAllMenus(false)">清空</el-button>
            </div>
          </div>
          <el-tree
            ref="menuTreeRef"
            :data="menuTree"
            node-key="id"
            show-checkbox
            default-expand-all
            :props="{ label: 'label', children: 'children' }"
            @check="onMenuCheck"
          />
        </div>

        <div class="perm-block">
          <div class="perm-block__title">
            <span>操作权限</span>
            <span class="text-secondary">共 {{ totalPermissions }} 项</span>
          </div>
          <div v-for="g in permissionGroups" :key="g.group" class="perm-group">
            <div class="perm-group__head">
              <el-checkbox
                :model-value="isGroupAllChecked(g)"
                :indeterminate="isGroupIndeterminate(g)"
                @change="(v) => toggleGroup(g, v)"
              >
                {{ g.group }}
              </el-checkbox>
              <span class="text-secondary">{{ checkedGroupCount(g) }} / {{ g.perms.length }}</span>
            </div>
            <el-checkbox-group v-model="checkedPerms" class="perm-group__body">
              <el-checkbox v-for="p in g.perms" :key="p" :value="p" class="perm-item">
                <span class="mono">{{ p }}</span>
              </el-checkbox>
            </el-checkbox-group>
          </div>
        </div>
      </template>
      <template #footer>
        <el-button @click="permissionVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="savePermission">保存权限</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { systemApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { DATA_SCOPE, dictLabel } from '@/types/enums'
import { required, requiredSelect } from '@/utils/validate'
import type { Role } from '@/types/models'

defineOptions({ name: 'SysRole' })

interface MenuNode {
  id: string
  label: string
  children: { id: string; label: string }[]
}

const searchForm = reactive({ keyword: '' })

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
} = useTable<Role>({
  fetcher: (params) => systemApi.roles(params),
  initialQuery: { keyword: '' },
  defaultSort: { field: 'sort', order: 'asc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '' })
  reset()
}

function dataScopeLabel(v: string): string {
  return dictLabel(DATA_SCOPE, v)
}

// ---------------- 统计与图表 ----------------
const allRoles = ref<Role[]>([])
const menuTree = ref<MenuNode[]>([])
const permissionGroups = ref<{ group: string; perms: string[] }[]>([])

const totalPermissions = computed(() => permissionGroups.value.reduce((s, g) => s + g.perms.length, 0))

const roleUserDist = computed(() =>
  [...allRoles.value]
    .map((r) => ({ name: r.name, value: r.userCount }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
)

const scopeDist = computed(() => {
  const map: Record<string, number> = {}
  allRoles.value.forEach((r) => {
    map[r.dataScope] = (map[r.dataScope] || 0) + 1
  })
  return Object.entries(map).map(([scope, value]) => ({ scope, value }))
})

const metrics = computed(() => {
  const all = allRoles.value
  const userTotal = all.reduce((s, r) => s + r.userCount, 0)
  return [
    { label: '角色总数', value: all.length, icon: 'Lock', color: 'var(--color-primary)', suffix: '个', decimals: 0, tip: '可用于授权的角色' },
    { label: '内置角色', value: all.filter((r) => r.builtin).length, icon: 'Star', color: 'var(--color-warning)', suffix: '个', decimals: 0, tip: '系统预置，不可删除' },
    { label: '已授权用户', value: userTotal, icon: 'UserFilled', color: '#0EA5E9', suffix: '人', decimals: 0, tip: '按角色累加（含多角色）' },
    { label: '可授权权限点', value: totalPermissions.value, icon: 'Key', color: 'var(--color-success)', suffix: '项', decimals: 0, tip: '系统全部操作权限' }
  ]
})

const userOption = computed(() => {
  const list = [...roleUserDist.value].reverse()
  return {
    grid: { left: 8, right: 40, top: 12, bottom: 8, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}：{c} 人' },
    xAxis: { type: 'value', name: '人数', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'category', data: list.map((r) => r.name), axisLabel: { fontSize: 11 } },
    series: [
      {
        type: 'bar',
        barWidth: 13,
        itemStyle: { borderRadius: [0, 4, 4, 0], color: '#8B5CF6' },
        label: { show: true, position: 'right', fontSize: 11 },
        data: list.map((r) => r.value)
      }
    ]
  }
})

const scopeOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 个角色 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: scopeDist.value.map((s) => ({
        name: dictLabel(DATA_SCOPE, s.scope),
        value: s.value
      }))
    }
  ]
}))

async function loadStat(): Promise<void> {
  const [all, menus, perms] = await Promise.all([
    systemApi.roles({ page: 1, pageSize: 200 }),
    systemApi.menuTree(),
    systemApi.permissionGroups()
  ])
  allRoles.value = all.list
  menuTree.value = menus
  permissionGroups.value = perms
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
  name: '',
  code: '',
  description: '',
  dataScope: 'DEPT',
  sort: 1
})

const rules: FormRules = {
  name: [required('角色名称')],
  code: [
    required('角色编码'),
    {
      pattern: /^[A-Z][A-Z0-9_]*$/,
      message: '编码需为大写字母、数字与下划线，且以字母开头',
      trigger: 'blur'
    }
  ],
  dataScope: [requiredSelect('数据范围')]
}

function openDialog(row?: unknown): void {
  const r = row as Role | undefined
  Object.assign(form, {
    id: r?.id || '',
    name: r?.name || '',
    code: r?.code || '',
    description: r?.description || '',
    dataScope: r?.dataScope || 'DEPT',
    sort: r?.sort || allRoles.value.length + 1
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
      await systemApi.updateRole(form.id, { ...form })
      ElMessage.success('角色已更新')
    } else {
      await systemApi.createRole({ ...form, menuIds: ['M0100'], permissionCodes: [] })
      ElMessage.success('角色已创建，请继续配置权限')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const r = row as Role
  await ElMessageBox.confirm(`确认删除角色「${r.name}」？删除后已授权用户将失去该角色权限。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await systemApi.removeRole(r.id)
  ElMessage.success('角色已删除')
  reloadAfterDelete()
  loadStat()
}

// ---------------- 权限配置 ----------------
const permissionVisible = ref(false)
const currentRole = ref<Role | null>(null)
const checkedPerms = ref<string[]>([])
const menuTreeRef = ref<{ getCheckedKeys: () => string[]; setCheckedKeys: (k: string[]) => void }>()
const checkedMenuCount = ref(0)

const checkedPermCount = computed(() => checkedPerms.value.length)

function openPermission(row: unknown): void {
  const r = row as Role
  currentRole.value = r
  checkedPerms.value = [...r.permissionCodes]
  checkedMenuCount.value = r.menuIds.length
  permissionVisible.value = true
  // 抽屉渲染后再回填菜单勾选状态
  setTimeout(() => {
    menuTreeRef.value?.setCheckedKeys(r.menuIds)
    checkedMenuCount.value = menuTreeRef.value?.getCheckedKeys().length || 0
  }, 60)
}

function onMenuCheck(): void {
  checkedMenuCount.value = menuTreeRef.value?.getCheckedKeys().length || 0
}

function allMenuIds(): string[] {
  const ids: string[] = []
  menuTree.value.forEach((m) => {
    ids.push(m.id)
    m.children.forEach((c) => ids.push(c.id))
  })
  return ids
}

function toggleAllMenus(checked: boolean): void {
  menuTreeRef.value?.setCheckedKeys(checked ? allMenuIds() : [])
  onMenuCheck()
}

function checkedGroupCount(g: { perms: string[] }): number {
  return g.perms.filter((p) => checkedPerms.value.includes(p)).length
}

function isGroupAllChecked(g: { perms: string[] }): boolean {
  return g.perms.length > 0 && g.perms.every((p) => checkedPerms.value.includes(p))
}

function isGroupIndeterminate(g: { perms: string[] }): boolean {
  const c = checkedGroupCount(g)
  return c > 0 && c < g.perms.length
}

function toggleGroup(g: { perms: string[] }, checked: unknown): void {
  const on = Boolean(checked)
  const set = new Set(checkedPerms.value)
  g.perms.forEach((p) => (on ? set.add(p) : set.delete(p)))
  checkedPerms.value = Array.from(set)
}

async function savePermission(): Promise<void> {
  if (!currentRole.value) return
  submitting.value = true
  try {
    await systemApi.updateRole(currentRole.value.id, {
      menuIds: menuTreeRef.value?.getCheckedKeys() || [],
      permissionCodes: checkedPerms.value
    })
    ElMessage.success('权限已保存')
    permissionVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

const EXPORT_COLUMNS = [
  { key: 'code', label: '角色编码' },
  { key: 'name', label: '角色名称' },
  { key: 'description', label: '角色说明' },
  { key: 'dataScope', label: '数据范围', formatter: (r: Role) => dictLabel(DATA_SCOPE, r.dataScope) },
  { key: 'userCount', label: '用户数' },
  { key: 'menuIds', label: '菜单数', formatter: (r: Role) => r.menuIds.length },
  { key: 'permissionCodes', label: '权限点数', formatter: (r: Role) => r.permissionCodes.length },
  { key: 'builtin', label: '是否内置', formatter: (r: Role) => (r.builtin ? '内置' : '自定义') },
  { key: 'sort', label: '排序' }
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
.sub {
  color: var(--text-placeholder);
  margin-top: 3px;
}
.strong {
  font-weight: 600;
  color: var(--text-primary);
}
.role-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-primary);
}
.tips {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--text-regular);
}
.perm-alert {
  margin-bottom: 16px;
}
.perm-block {
  margin-bottom: 22px;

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
.perm-group {
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    margin-bottom: 4px;
  }
  &__body {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding-left: 24px;
  }
}
.perm-item {
  margin-right: 0;

  :deep(.el-checkbox__label) {
    font-size: 12px;
  }
}
</style>
