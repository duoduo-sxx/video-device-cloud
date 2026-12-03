<template>
  <div class="page-container" v-loading="loading">
    <AppPageHeader :title="article?.title || '文章详情'" :subtitle="article ? `${article.id} · ${article.category} · ${article.author}` : ''">
      <template #actions>
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button :type="liked ? 'success' : 'default'" @click="like">
          <el-icon><Star /></el-icon>
          {{ liked ? '已点赞' : '点赞' }}（{{ article?.likes ?? 0 }}）
        </el-button>
        <el-button @click="openEdit">
          <el-icon><Edit /></el-icon>
          编辑
        </el-button>
        <el-button type="danger" plain @click="remove">
          <el-icon><Delete /></el-icon>
          删除
        </el-button>
      </template>
    </AppPageHeader>

    <template v-if="article">
      <el-row :gutter="16">
        <el-col :xs="24" :lg="17">
          <div class="app-card article">
            <h1 class="article__title">{{ article.title }}</h1>
            <div class="article__meta">
              <AppStatusTag dict="kb_status" :value="article.status" dot />
              <AppStatusTag dict="kb_category" :value="article.category" />
              <span class="divider" />
              <span>{{ article.author }}</span>
              <span class="divider" />
              <span>发布于 {{ article.publishedAt }}</span>
              <span class="divider" />
              <span>最后更新 {{ article.updatedAt }}</span>
            </div>

            <div class="article__stats">
              <div class="stat">
                <el-icon><View /></el-icon>
                <span class="tnum">{{ formatNumber(article.views) }}</span>
                <span class="label">浏览</span>
              </div>
              <div class="stat">
                <el-icon><Star /></el-icon>
                <span class="tnum">{{ article.likes }}</span>
                <span class="label">点赞</span>
              </div>
              <div class="stat">
                <el-icon><Collection /></el-icon>
                <span class="tnum">{{ article.collected }}</span>
                <span class="label">收藏</span>
              </div>
            </div>

            <div class="article__summary">
              <span class="label">内容摘要</span>
              <p>{{ article.summary }}</p>
            </div>

            <div class="article__tags">
              <el-tag v-for="t in article.tags" :key="t" size="small" effect="plain">#{{ t }}</el-tag>
              <el-tag v-for="m in article.relatedDeviceModels" :key="m" size="small" type="warning" effect="plain">
                {{ m }}
              </el-tag>
            </div>

            <!-- 内容为 Mock 来源的可信 HTML 片段 -->
            <div class="article__content" v-html="article.content" />
          </div>

          <div v-if="relatedWorkorders.length" class="app-card">
            <div class="app-card__header">
              <span class="title">关联工单</span>
              <span class="text-secondary">由该文章沉淀的真实服务案例</span>
            </div>
            <el-table :data="relatedWorkorders" size="default" border>
              <el-table-column prop="id" label="工单编号" width="170">
                <template #default="{ row }">
                  <el-link type="primary" underline="never" @click="goWorkorder(row)"><span class="mono">{{ row.id }}</span></el-link>
                </template>
              </el-table-column>
              <el-table-column prop="title" label="工单标题" min-width="240" show-overflow-tooltip />
              <el-table-column prop="customerName" label="客户" min-width="150" show-overflow-tooltip />
              <el-table-column prop="status" label="状态" width="120">
                <template #default="{ row }"><AppStatusTag dict="wo_status" :value="row.status" dot /></template>
              </el-table-column>
              <el-table-column prop="assigneeName" label="处理人" width="110" />
              <el-table-column prop="createdAt" label="创建时间" width="160" />
            </el-table>
          </div>
        </el-col>

        <el-col :xs="24" :lg="7">
          <div class="app-card">
            <div class="app-card__header"><span class="title">文章信息</span></div>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="文章编号"><span class="mono">{{ article.id }}</span></el-descriptions-item>
              <el-descriptions-item label="所属分类">
                <AppStatusTag dict="kb_category" :value="article.category" />
              </el-descriptions-item>
              <el-descriptions-item label="发布状态">
                <AppStatusTag dict="kb_status" :value="article.status" />
              </el-descriptions-item>
              <el-descriptions-item label="作者">{{ article.author }}</el-descriptions-item>
              <el-descriptions-item label="发布时间">{{ article.publishedAt }}</el-descriptions-item>
              <el-descriptions-item label="更新时间">{{ article.updatedAt }}</el-descriptions-item>
              <el-descriptions-item label="适用机型">
                <span v-if="article.relatedDeviceModels.length">{{ article.relatedDeviceModels.join('、') }}</span>
                <span v-else class="text-secondary">通用</span>
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="app-card">
            <div class="app-card__header">
              <span class="title">相关文章</span>
              <span class="text-secondary">{{ related.length }} 篇</span>
            </div>
            <div v-if="related.length" class="related-list">
              <div v-for="r in related" :key="r.id" class="related-item" @click="goRelated(r.id)">
                <div class="related-item__title">{{ r.title }}</div>
                <div class="related-item__meta">
                  <AppStatusTag dict="kb_category" :value="r.category" />
                  <span class="tnum">{{ formatNumber(r.views) }} 浏览</span>
                </div>
              </div>
            </div>
            <p v-else class="text-secondary empty-tip">暂无相关文章</p>
          </div>

          <div class="app-card">
            <div class="app-card__header"><span class="title">处理建议</span></div>
            <ul class="advice">
              <li>先核对设备 SN 与固件版本是否在文中适用范围内；</li>
              <li>按排查步骤逐条执行，记录关键日志片段；</li>
              <li>若仍无法解决，可直接从本页发起工单并附带日志与截图；</li>
              <li>问题闭环后建议补充到本文或新建同分类文章。</li>
            </ul>
            <el-button type="primary" plain style="width: 100%" @click="goWorkorderList">
              <el-icon><Tickets /></el-icon>
              前往工单管理
            </el-button>
          </div>
        </el-col>
      </el-row>
    </template>

    <AppEmpty v-else-if="!loading" description="未找到该文章" />

    <!-- 编辑 -->
    <AppDialog v-model="dialogVisible" title="编辑文章" :confirm-loading="submitting" width="820px" @confirm="submit">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="文章标题" prop="title">
              <el-input v-model="form.title" maxlength="80" show-word-limit />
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
              <el-input v-model="form.author" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="标签">
              <el-select v-model="form.tags" multiple filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="t in form.tags" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="关联机型">
              <el-select v-model="form.relatedDeviceModels" multiple filterable style="width: 100%">
                <el-option v-for="m in form.relatedDeviceModels" :key="m" :label="m" :value="m" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="内容摘要" prop="summary">
              <el-input v-model="form.summary" type="textarea" :rows="2" maxlength="160" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="正文内容">
              <el-input v-model="form.content" type="textarea" :rows="12" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { knowledgeApi, workorderApi } from '@/api/modules'
import { KB_CATEGORY, KB_STATUS } from '@/types/enums'
import { formatNumber } from '@/utils/format'
import { required, requiredSelect } from '@/utils/validate'
import type { Customer, Device, KnowledgeArticle, Workorder } from '@/types/models'

defineOptions({ name: 'KnowledgeDetail' })

/** 工单详情接口返回的扩展结构 */
type WorkorderDetail = Workorder & {
  device: Device | undefined
  customer: Customer | undefined
  relatedKnowledge: KnowledgeArticle[]
  timeline: Workorder['logs']
}

const route = useRoute()
const router = useRouter()
const articleId = String(route.params.id || '')

const loading = ref(false)
const article = ref<KnowledgeArticle | null>(null)
const related = ref<KnowledgeArticle[]>([])
const relatedWorkorders = ref<WorkorderDetail[]>([])
const liked = ref(false)

async function load(): Promise<void> {
  if (!articleId) return
  loading.value = true
  try {
    const res = await knowledgeApi.detail(articleId)
    article.value = res
    related.value = res.related || []
    liked.value = false
    relatedWorkorders.value = []
    if (res.relatedWorkorderIds?.length) {
      const list = await Promise.all(
        res.relatedWorkorderIds.map((id) => workorderApi.detail(id).catch(() => null))
      )
      relatedWorkorders.value = list.filter((w): w is WorkorderDetail => !!w)
    }
  } catch {
    ElMessage.error('文章不存在或已被删除')
    article.value = null
  } finally {
    loading.value = false
  }
}

async function like(): Promise<void> {
  if (!article.value || liked.value) return
  const res = await knowledgeApi.like(article.value.id)
  article.value.likes = res.likes
  liked.value = true
  ElMessage.success('感谢点赞')
}

function goBack(): void {
  router.push({ path: '/service/knowledge' })
}

function goRelated(id: string): void {
  router.push({ path: `/service/knowledge-detail/${id}` })
}

function goWorkorder(row: unknown): void {
  const w = row as Workorder
  router.push({ path: `/service/workorder-detail/${w.id}` })
}

function goWorkorderList(): void {
  router.push({ path: '/service/workorder' })
}

// ---------------- 编辑 ----------------
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  title: '',
  category: '',
  status: '',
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

function openEdit(): void {
  if (!article.value) return
  const a = article.value
  Object.assign(form, {
    id: a.id,
    title: a.title,
    category: a.category,
    status: a.status,
    author: a.author,
    tags: [...a.tags],
    relatedDeviceModels: [...a.relatedDeviceModels],
    summary: a.summary,
    content: a.content
  })
  formRef.value?.clearValidate()
  dialogVisible.value = true
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const updated = await knowledgeApi.update(form.id, { ...form })
    article.value = { ...(article.value as KnowledgeArticle), ...updated }
    ElMessage.success('文章已更新')
    dialogVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

async function remove(): Promise<void> {
  if (!article.value) return
  await ElMessageBox.confirm(`确认删除文章「${article.value.title}」？删除后无法恢复。`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    confirmButtonClass: 'el-button--danger'
  })
  await knowledgeApi.remove(article.value.id)
  ElMessage.success('文章已删除')
  router.push({ path: '/service/knowledge' })
}

onMounted(load)
</script>

<style scoped lang="scss">
.article {
  &__title {
    margin: 0 0 14px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--text-primary);
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--text-secondary);

    .divider {
      width: 1px;
      height: 12px;
      background: var(--border-color);
    }
  }
  &__stats {
    display: flex;
    gap: 28px;
    padding: 14px 0;
    margin: 16px 0;
    border-top: 1px solid var(--border-color);
    border-bottom: 1px solid var(--border-color);

    .stat {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--text-primary);

      .el-icon {
        color: var(--color-primary);
        font-size: 15px;
      }
      .label {
        font-size: 12px;
        color: var(--text-secondary);
      }
    }
  }
  &__summary {
    padding: 12px 16px;
    border-radius: 8px;
    border-left: 3px solid var(--color-primary);
    background: var(--bg-hover);
    margin-bottom: 16px;

    .label {
      font-size: 12px;
      color: var(--color-primary);
      font-weight: 600;
    }
    p {
      margin: 6px 0 0;
      font-size: 13px;
      line-height: 1.75;
      color: var(--text-regular);
    }
  }
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 20px;
  }
  &__content {
    font-size: 13.5px;
    line-height: 1.9;
    color: var(--text-regular);

    :deep(h3) {
      margin: 22px 0 10px;
      font-size: 15px;
      font-weight: 600;
      color: var(--text-primary);
      padding-left: 10px;
      border-left: 3px solid var(--color-primary);
      line-height: 1.4;
    }
    :deep(p) {
      margin: 0 0 12px;
    }
    :deep(ol),
    :deep(ul) {
      margin: 0 0 12px;
      padding-left: 22px;
    }
    :deep(li) {
      margin-bottom: 6px;
    }
    :deep(strong) {
      color: var(--text-primary);
    }
    :deep(code) {
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--bg-hover);
      font-family: var(--font-mono, ui-monospace, monospace);
      font-size: 12.5px;
    }
  }
}
.related-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.related-item {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    border-color: var(--color-primary);
    background: var(--bg-hover);
  }
  &__title {
    font-size: 12.5px;
    color: var(--text-primary);
    line-height: 1.5;
    margin-bottom: 6px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: var(--text-placeholder);
  }
}
.advice {
  margin: 0 0 14px;
  padding-left: 20px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--text-regular);

  li {
    margin-bottom: 4px;
  }
}
.empty-tip {
  font-size: 12.5px;
  margin: 0;
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}
</style>
