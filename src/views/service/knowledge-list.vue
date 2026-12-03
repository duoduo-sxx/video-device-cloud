<template>
  <div class="page-container">
    <AppPageHeader title="服务知识库" subtitle="沉淀故障排查、安装配置与兼容性说明，支撑一线工程师快速定位与自助服务">
      <template #actions>
        <el-button @click="reloadAll">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" v-permission="'service:knowledge:create'" @click="openDialog()">
          <el-icon><Plus /></el-icon>
          新建文章
        </el-button>
      </template>
    </AppPageHeader>

    <el-row :gutter="16" class="metric-row">
      <el-col v-for="m in metrics" :key="m.label" :xs="12" :md="6">
        <AppStatCard :label="m.label" :value="m.value" :icon="m.icon" :color="m.color" :suffix="m.suffix" :decimals="m.decimals" />
      </el-col>
    </el-row>

    <AppSearchBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="关键词">
        <el-input
          v-model="searchForm.keyword"
          placeholder="标题 / 摘要 / 标签"
          clearable
          style="width: 260px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="文章分类">
        <el-select v-model="searchForm.category" multiple collapse-tags placeholder="全部分类" clearable style="width: 240px">
          <el-option v-for="c in KB_CATEGORY" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="发布状态">
        <el-select v-model="searchForm.status" multiple collapse-tags placeholder="全部状态" clearable style="width: 200px">
          <el-option v-for="s in KB_STATUS" :key="s.value" :label="s.label" :value="s.value" />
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
          :default-sort="{ prop: 'updatedAt', order: 'descending' }"
          row-key="id"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
          @sort-change="handleSortChange"
        >
          <template #toolbar>
            <span class="text-secondary">共 <b class="tnum">{{ total }}</b> 篇文章</span>
          </template>
          <template #toolbar-right>
            <el-button @click="exportData(EXPORT_COLUMNS, '服务知识库')">
              <el-icon><Download /></el-icon>
              导出 CSV
            </el-button>
          </template>

          <el-table-column prop="id" label="文章编号" width="110" fixed="left">
            <template #default="{ row }"><span class="mono">{{ row.id }}</span></template>
          </el-table-column>
          <el-table-column prop="title" label="标题" min-width="300">
            <template #default="{ row }">
              <el-link type="primary" underline="never" @click="goDetail(row)">{{ row.title }}</el-link>
              <div class="summary">{{ row.summary }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="category" label="分类" width="120">
            <template #default="{ row }"><AppStatusTag dict="kb_category" :value="row.category" /></template>
          </el-table-column>
          <el-table-column label="标签" min-width="180">
            <template #default="{ row }">
              <div class="tag-row">
                <el-tag v-for="t in row.tags" :key="t" size="small" effect="plain">#{{ t }}</el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="author" label="作者" width="150" show-overflow-tooltip />
          <el-table-column prop="views" label="浏览" width="100" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ formatNumber(row.views) }}</span></template>
          </el-table-column>
          <el-table-column prop="likes" label="点赞" width="90" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.likes }}</span></template>
          </el-table-column>
          <el-table-column prop="collected" label="收藏" width="90" align="right" sortable="custom">
            <template #default="{ row }"><span class="tnum">{{ row.collected }}</span></template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="110">
            <template #default="{ row }"><AppStatusTag dict="kb_status" :value="row.status" dot /></template>
          </el-table-column>
          <el-table-column prop="updatedAt" label="更新时间" width="160" sortable="custom" />

          <el-table-column label="操作" width="170" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="goDetail(row)">查看</el-button>
              <el-button link type="primary" size="small" @click="openDialog(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </AppTable>
      </el-col>

      <el-col :xs="24" :lg="7">
        <div class="app-card">
          <div class="app-card__header"><span class="title">分类分布</span></div>
          <AppChart :option="categoryOption" :height="260" :empty="!categories.length" />
        </div>
        <div class="app-card">
          <div class="app-card__header">
            <span class="title">热门文章</span>
            <span class="text-secondary">按浏览量</span>
          </div>
          <div v-if="hot.length" class="hot-list">
            <div v-for="(h, i) in hot" :key="h.id" class="hot-item" @click="goDetailById(h.id)">
              <span class="hot-item__rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
              <div class="hot-item__body">
                <div class="hot-item__title">{{ h.title }}</div>
                <div class="hot-item__meta">
                  <span class="tnum">{{ formatNumber(h.views) }} 浏览</span>
                  <span class="tnum">{{ h.likes }} 赞</span>
                </div>
              </div>
            </div>
          </div>
          <AppEmpty v-else description="暂无热门文章" />
        </div>
      </el-col>
    </el-row>

    <AppDialog
      v-model="dialogVisible"
      :title="form.id ? '编辑文章' : '新建文章'"
      :confirm-loading="submitting"
      width="860px"
      @confirm="submit"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="文章标题" prop="title">
              <el-input v-model="form.title" placeholder="如：设备频繁离线问题排查指引" maxlength="80" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="文章分类" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option v-for="c in KB_CATEGORY" :key="c.value" :label="c.label" :value="c.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="发布状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="s in KB_STATUS" :key="s.value" :label="s.label" :value="s.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="作者">
              <el-input v-model="form.author" placeholder="留空自动归档到当前部门" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="标签">
              <el-select v-model="form.tags" multiple filterable allow-create default-first-option placeholder="输入后回车创建标签" style="width: 100%">
                <el-option v-for="t in TAG_PRESET" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="关联机型">
              <el-select v-model="form.relatedDeviceModels" multiple filterable placeholder="选择适用的设备型号" style="width: 100%">
                <el-option v-for="m in deviceModelOptions" :key="m.model" :label="m.model" :value="m.model" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="内容摘要" prop="summary">
              <el-input v-model="form.summary" type="textarea" :rows="2" maxlength="160" show-word-limit placeholder="一到两句话说明适用场景与解决方向" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="正文内容">
              <el-input
                v-model="form.content"
                type="textarea"
                :rows="10"
                placeholder="支持 HTML 片段，例如：<h3>一、适用范围</h3><p>……</p>"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { knowledgeApi, deviceApi } from '@/api/modules'
import { useTable } from '@/composables/useTable'
import { KB_CATEGORY, KB_STATUS, dictLabel } from '@/types/enums'
import { formatNumber } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { KnowledgeArticle } from '@/types/models'

defineOptions({ name: 'KnowledgeList' })

const TAG_PRESET = ['离线', '升级失败', '绑定失败', '兼容性', '网络', '蓝牙', '耗电', '告警']

const router = useRouter()

const searchForm = reactive({
  keyword: '',
  category: [] as string[],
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
} = useTable<KnowledgeArticle>({
  fetcher: (params) => knowledgeApi.page(params),
  initialQuery: { keyword: '', category: [], status: [] },
  defaultSort: { field: 'updatedAt', order: 'desc' }
})

const state = query as unknown as { page: number; pageSize: number }

function handleSearch(): void {
  Object.assign(query, { ...searchForm, page: 1 })
  search()
}

function handleReset(): void {
  Object.assign(searchForm, { keyword: '', category: [], status: [] })
  reset()
}

// ---------------- 统计 ----------------
const allArticles = ref<KnowledgeArticle[]>([])
const categories = ref<{ category: string; value: number }[]>([])
const hot = ref<{ id: string; title: string; views: number; likes: number }[]>([])

const metrics = computed(() => {
  const all = allArticles.value
  const published = all.filter((a) => a.status === 'PUBLISHED').length
  const views = all.reduce((s, a) => s + a.views, 0)
  const likes = all.reduce((s, a) => s + a.likes, 0)
  return [
    { label: '文章总数', value: all.length, icon: 'Reading', color: 'var(--color-primary)', suffix: '篇', decimals: 0 },
    { label: '已发布文章', value: published, icon: 'Promotion', color: 'var(--color-success)', suffix: '篇', decimals: 0 },
    { label: '累计浏览量', value: views, icon: 'View', color: '#0EA5E9', suffix: '次', decimals: 0 },
    { label: '累计点赞', value: likes, icon: 'Star', color: 'var(--color-warning)', suffix: '次', decimals: 0 }
  ]
})

const categoryOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}：{c} 篇 ({d}%)' },
  legend: { bottom: 0, textStyle: { fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
  series: [
    {
      type: 'pie',
      radius: ['44%', '68%'],
      center: ['50%', '42%'],
      itemStyle: { borderWidth: 0 },
      label: { show: false },
      data: categories.value.map((c) => ({ name: c.category, value: c.value }))
    }
  ]
}))

async function loadStat(): Promise<void> {
  const [pages, cats, hotList] = await Promise.all([
    knowledgeApi.page({ page: 1, pageSize: 500 }),
    knowledgeApi.categories(),
    knowledgeApi.hot()
  ])
  allArticles.value = pages.list
  categories.value = cats
  hot.value = hotList
}

function reloadAll(): void {
  load()
  loadStat()
}

function goDetail(row: unknown): void {
  const a = row as KnowledgeArticle
  router.push({ path: `/service/knowledge-detail/${a.id}` })
}

function goDetailById(id: string): void {
  router.push({ path: `/service/knowledge-detail/${id}` })
}

// ---------------- 表单 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const deviceModelOptions = ref<{ model: string; productLineCode: string; count: number }[]>([])

const form = reactive({
  id: '',
  title: '',
  category: '常见问题',
  status: 'PUBLISHED',
  author: '',
  tags: [] as string[],
  relatedDeviceModels: [] as string[],
  summary: '',
  content: ''
})

const rules: FormRules = {
  title: [required('文章标题')],
  category: [requiredSelect('文章分类')],
  status: [requiredSelect('发布状态')],
  summary: [required('内容摘要')]
}

function openDialog(row?: unknown): void {
  const a = row as KnowledgeArticle | undefined
  Object.assign(form, {
    id: a?.id || '',
    title: a?.title || '',
    category: a?.category || '常见问题',
    status: a?.status || 'PUBLISHED',
    author: a?.author || '',
    tags: a?.tags ? [...a.tags] : [],
    relatedDeviceModels: a?.relatedDeviceModels ? [...a.relatedDeviceModels] : [],
    summary: a?.summary || '',
    content: a?.content || ''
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
      await knowledgeApi.update(form.id, { ...form })
      ElMessage.success('文章已更新')
    } else {
      await knowledgeApi.create({ ...form })
      ElMessage.success('文章已创建')
    }
    dialogVisible.value = false
    reloadAll()
  } finally {
    submitting.value = false
  }
}

async function remove(row: unknown): Promise<void> {
  const a = row as KnowledgeArticle
  await ElMessageBox.confirm(`确认删除文章「${a.title}」？删除后无法恢复。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await knowledgeApi.remove(a.id)
  ElMessage.success('文章已删除')
  reloadAfterDelete()
  loadStat()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: '文章编号' },
  { key: 'title', label: '标题' },
  { key: 'category', label: '分类' },
  { key: 'tags', label: '标签', formatter: (row: KnowledgeArticle) => row.tags.join('/') },
  { key: 'author', label: '作者' },
  { key: 'views', label: '浏览量' },
  { key: 'likes', label: '点赞数' },
  { key: 'collected', label: '收藏数' },
  { key: 'status', label: '状态', formatter: (row: KnowledgeArticle) => dictLabel(KB_STATUS, row.status) },
  { key: 'relatedDeviceModels', label: '关联机型', formatter: (row: KnowledgeArticle) => row.relatedDeviceModels.join('/') },
  { key: 'publishedAt', label: '发布时间' },
  { key: 'updatedAt', label: '更新时间' }
]

onMounted(async () => {
  loadStat()
  const models = await deviceApi.models()
  deviceModelOptions.value = models
})
</script>

<style scoped lang="scss">
.summary {
  font-size: 11.5px;
  color: var(--text-placeholder);
  margin-top: 3px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
.hot-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hot-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 6px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;

  &:hover {
    background: var(--bg-hover);
  }
  &__rank {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border-radius: 4px;
    background: var(--bg-hover);
    color: var(--text-secondary);
    font-size: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 1px;

    &.top {
      background: var(--color-warning);
      color: #fff;
    }
  }
  &__body {
    min-width: 0;
    flex: 1;
  }
  &__title {
    font-size: 12.5px;
    color: var(--text-primary);
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  &__meta {
    display: flex;
    gap: 12px;
    font-size: 11px;
    color: var(--text-placeholder);
    margin-top: 3px;
  }
}
</style>
