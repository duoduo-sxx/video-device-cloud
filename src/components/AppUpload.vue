<template>
  <div class="app-upload">
    <el-upload
      :file-list="fileList"
      :auto-upload="false"
      :multiple="multiple"
      :accept="accept"
      :limit="limit"
      drag
      @change="onChange"
      @remove="onRemove"
    >
      <el-icon class="upload-icon"><UploadFilled /></el-icon>
      <div class="upload-text">将文件拖到此处，或<em>点击上传</em></div>
      <template #tip>
        <div class="upload-tip">{{ tip }}</div>
      </template>
    </el-upload>

    <div v-if="uploading" class="app-upload__progress">
      <span class="name">{{ uploadingName }}</span>
      <el-progress :percentage="progress" :stroke-width="10" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadFile, UploadUserFile } from 'element-plus'
import type { Attachment } from '@/types/models'

defineOptions({ name: 'AppUpload' })

const props = withDefaults(
  defineProps<{
    modelValue?: Attachment[]
    multiple?: boolean
    limit?: number
    accept?: string
    tip?: string
    /** 是否模拟上传进度 */
    simulate?: boolean
  }>(),
  {
    modelValue: () => [],
    multiple: true,
    limit: 5,
    accept: '.png,.jpg,.jpeg,.pdf,.txt,.log,.xlsx,.docx',
    tip: '支持 png / jpg / pdf / txt / log / xlsx / docx，单个文件不超过 20MB（演示环境为本地模拟上传，不会真实上传）',
    simulate: true
  }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: Attachment[]): void }>()

const fileList = ref<UploadUserFile[]>(
  props.modelValue.map((a) => ({ name: a.name, size: a.size, url: a.url }))
)
const uploading = ref(false)
const uploadingName = ref('')
const progress = ref(0)

function onChange(file: UploadFile, files: UploadFile[]): void {
  const maxSize = 20 * 1024 * 1024
  if ((file.size || 0) > maxSize) {
    ElMessage.error(`文件「${file.name}」超过 20MB，请压缩后重试`)
    fileList.value = files.filter((f) => f.uid !== file.uid)
    return
  }
  fileList.value = files

  if (props.simulate) {
    uploading.value = true
    uploadingName.value = file.name
    progress.value = 0
    const timer = setInterval(() => {
      progress.value += Math.floor(Math.random() * 18) + 8
      if (progress.value >= 100) {
        progress.value = 100
        clearInterval(timer)
        setTimeout(() => {
          uploading.value = false
          ElMessage.success(`「${file.name}」上传成功`)
        }, 260)
      }
    }, 160)
  }

  syncValue()
}

function onRemove(file: UploadFile): void {
  fileList.value = fileList.value.filter((f) => f.uid !== file.uid)
  syncValue()
}

function syncValue(): void {
  emit(
    'update:modelValue',
    fileList.value.map((f) => ({
      name: f.name,
      size: f.size || 0,
      url: f.url || '#'
    }))
  )
}
</script>

<style scoped lang="scss">
.app-upload {
  :deep(.el-upload-dragger) {
    padding: 20px;
    border-radius: var(--radius-md);
    background: var(--bg-hover);
    border-color: var(--border-color);
  }
}
.upload-icon {
  font-size: 34px;
  color: var(--color-primary);
  margin-bottom: 6px;
}
.upload-text {
  font-size: 13px;
  color: var(--text-regular);
  em {
    color: var(--color-primary);
    font-style: normal;
  }
}
.upload-tip {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.6;
  margin-top: 6px;
}
.app-upload__progress {
  margin-top: 12px;
  .name {
    display: block;
    font-size: 12px;
    color: var(--text-secondary);
    margin-bottom: 4px;
    @include text-ellipsis(1);
  }
}
</style>
