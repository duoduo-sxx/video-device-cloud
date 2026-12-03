<template>
  <div class="app-table">
    <div v-if="$slots.toolbar" class="app-table__toolbar">
      <div class="left">
        <slot name="toolbar" />
      </div>
      <div class="right">
        <slot name="toolbar-right" />
      </div>
    </div>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="tableData"
      :border="border"
      :stripe="stripe"
      :height="height"
      :max-height="maxHeight"
      :row-key="rowKey"
      :size="density"
      :default-sort="defaultSort"
      :default-expand-all="defaultExpandAll"
      :tree-props="treeProps"
      highlight-current-row
      :header-cell-style="headerCellStyle"
      @selection-change="onSelectionChange"
      @sort-change="onSortChange"
      @row-click="onRowClick"
    >
      <el-table-column v-if="showSelection" type="selection" width="46" align="center" reserve-selection />
      <el-table-column v-if="showIndex" type="index" label="#" width="60" align="center" :index="indexMethod" />
      <slot />
      <template #empty>
        <AppEmpty :description="emptyText">
          <slot name="empty-action" />
        </AppEmpty>
      </template>
    </el-table>

    <div v-if="showPagination && total > 0" class="app-pagination">
      <span class="app-pagination__total">共 {{ total }} 条</span>
      <el-pagination
        :current-page="page"
        :page-size="pageSize"
        :page-sizes="pageSizes"
        :total="total"
        :layout="paginationLayout"
        background
        @current-change="onPageChange"
        @size-change="onSizeChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '@/stores/modules/app'
import AppEmpty from './AppEmpty.vue'

defineOptions({ name: 'AppTable' })

const props = withDefaults(
  defineProps<{
    data: unknown[]
    loading?: boolean
    total?: number
    page?: number
    pageSize?: number
    rowKey?: string
    border?: boolean
    stripe?: boolean
    height?: string | number
    maxHeight?: string | number
    showSelection?: boolean
    showIndex?: boolean
    showPagination?: boolean
    emptyText?: string
    pageSizes?: number[]
    defaultSort?: { prop: string; order: 'ascending' | 'descending' }
    /** 树形表格：默认展开全部节点 */
    defaultExpandAll?: boolean
    treeProps?: { children?: string; hasChildren?: string }
  }>(),
  {
    loading: false,
    total: 0,
    page: 1,
    pageSize: 20,
    rowKey: 'id',
    border: false,
    stripe: true,
    showSelection: false,
    showIndex: false,
    showPagination: true,
    emptyText: '暂无数据，试试调整筛选条件',
    pageSizes: () => [10, 20, 50, 100],
    defaultExpandAll: false,
    treeProps: () => ({ children: 'children', hasChildren: 'hasChildren' })
  }
)

const emit = defineEmits<{
  (e: 'update:page', value: number): void
  (e: 'update:pageSize', value: number): void
  // 表格行由业务侧决定具体类型，这里使用宽松类型以便各页面直接绑定
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (e: 'selection-change', rows: any[]): void
  (e: 'sort-change', payload: { prop?: string | null; order?: string | null }): void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (e: 'row-click', row: any): void
}>()

const appStore = useAppStore()
const tableRef = ref()

/** el-table 需要可索引的行类型，业务行类型在此统一放宽 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tableData = computed(() => props.data as any[])

const density = computed(() => appStore.tableDensity)

const paginationLayout = computed(() =>
  props.total > 0 ? 'sizes, prev, pager, next, jumper' : 'prev, pager, next'
)

const headerCellStyle = {
  background: 'var(--bg-hover)',
  color: 'var(--text-regular)',
  fontWeight: '600'
}

function indexMethod(index: number): number {
  return ((props.page || 1) - 1) * (props.pageSize || 20) + index + 1
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onSelectionChange(rows: any[]): void {
  emit('selection-change', rows)
}

function onSortChange(payload: { prop: string | null; order: string | null }): void {
  emit('sort-change', payload)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onRowClick(row: any): void {
  emit('row-click', row)
}

function onPageChange(page: number): void {
  emit('update:page', page)
}

function onSizeChange(pageSize: number): void {
  emit('update:pageSize', pageSize)
}

function clearSelection(): void {
  tableRef.value?.clearSelection()
}

function toggleRowSelection(row: unknown, selected?: boolean): void {
  tableRef.value?.toggleRowSelection(row, selected)
}

defineExpose({ clearSelection, toggleRowSelection, tableRef })
</script>

<style scoped lang="scss">
.app-table {
  width: 100%;
}
.app-table__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;

  .left,
  .right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .right {
    margin-left: auto;
  }
}
</style>
