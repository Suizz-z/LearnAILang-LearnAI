<template>
  <el-main class="notes-main">
    <!-- 仅保留搜索区域，移除新增按钮 -->
    <div class="notes-header">
      <el-input 
        v-model="searchKeyword" 
        placeholder="搜索笔记标题/内容" 
        prefix-icon="Search"
        class="search-input"
        @input="handleSearch"
      />
    </div>

    <!-- 笔记列表区域 -->
    <div class="notes-container">
      <!-- 加载状态 -->
      <el-skeleton 
        v-if="loading" 
        :count="5" 
        :style="{width: '300px', margin: '20px auto'}"
      />

      <!-- 空状态 -->
      <div v-else-if="filteredNotes.length === 0" class="empty-tip">
        <el-empty 
          description="暂无笔记数据"
          :image-size="120"
        />
      </div>

      <!-- 笔记卡片列表（移除编辑按钮） -->
      <el-card 
        v-else 
        class="note-card" 
        v-for="note in filteredNotes" 
        :key="note.note_id"
        @click="viewDetail(note)"
      >
        <div class="card-header">
          <h3 class="note-title">{{ note.title }}</h3>
          <span class="create-time">{{ formatTime(note.create_time) }}</span>
        </div>
        <div class="note-content">
          {{ truncateContent(note.content) }}
        </div>
        <div class="card-footer">
          <span class="knowledge-path" v-if="note.knowledge_path">
            {{ note.knowledge_path }}
          </span>
          <div class="card-actions">
            <!-- 仅保留删除按钮 -->
            <el-button 
              icon="Delete" 
              size="small" 
              type="primary"
              @click.stop="handleDelete(note)"
            />
          </div>
        </div>
      </el-card>
    </div>

    <!-- 分页 -->
    <el-pagination
      v-if="filteredNotes.length > 0"
      class="notes-pagination"
      layout="prev, pager, next"
      :total="filteredNotes.length"
      :page-size="pageSize"
      :current-page="currentPage"
      @current-change="handlePageChange"
    />

    <!-- 笔记详情弹窗（支持Markdown） -->
    <el-dialog 
      v-model="detailVisible" 
      :title="currentNote.title || '笔记详情'"
      width="80%"
      :fullscreen="isFullscreen"
    >
      <template #header>
        <div class="dialog-header">
          <span>{{ currentNote.title || '笔记详情' }}</span>
          <el-button 
            icon="FullScreen" 
            size="small" 
            type="primary"
            @click="isFullscreen = !isFullscreen"
          />
        </div>
      </template>
      
      <div class="detail-content">
        <div class="detail-meta">
          <span>创建时间：{{ formatTime(currentNote.create_time) }}</span>
          <span v-if="currentNote.knowledge_path" class="detail-path">
            知识路径：{{ currentNote.knowledge_path }}
          </span>
        </div>
        
        <!-- Markdown渲染区域 -->
        <div v-html="renderedMarkdown" class="markdown-body"></div>
        
        <div v-if="currentNote.remark && currentNote.remark !== 'Null'" class="detail-remark">
          <strong>备注：</strong>{{ currentNote.remark }}
        </div>
      </div>
    </el-dialog>
  </el-main>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { studyPathApi } from '@/api/study_path.js'
import { marked } from 'marked'
import hljs from 'highlight.js'
import 'highlight.js/styles/github-dark.css'
import 'github-markdown-css';

const data = ref([])
const loading = ref(true)
const searchKeyword = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const detailVisible = ref(false)
const currentNote = ref({})
const isFullscreen = ref(false)
const renderedMarkdown = ref('')

watch(
  () => currentNote.value,
  (newNote) => {
    if (newNote.content) {
      renderedMarkdown.value = marked.parse(newNote.content)
    } else {
      renderedMarkdown.value = ''
    }
  },
  { deep: true }
)

// 过滤后的笔记列表
const filteredNotes = computed(() => {
  if (!searchKeyword.value) return data.value
  
  const keyword = searchKeyword.value.toLowerCase()
  return data.value.filter(note => 
    note.title.toLowerCase().includes(keyword) || 
    note.content.toLowerCase().includes(keyword)
  )
})

// 获取笔记数据
async function fetchSearchNotes() {
  try {
    const userId = localStorage.getItem('user')
    if (!userId) {
      ElMessage.error('请先登录')
      return
    }

    const response = await studyPathApi.searchNotes(userId)

    const parsedResponse = JSON.parse(response.data)

    const realData = JSON.parse(parsedResponse.output)
    
    if (response.success) {
      data.value = realData
    } else {
      ElMessage.error('获取笔记失败: ' + (response.error || '未知错误'))
      data.value = []
    }
  } catch (error) {
    console.error('解析失败:', error)
    ElMessage.error('数据解析错误')
    data.value = []
  } finally {
    loading.value = false
  }
}

// 页面加载时获取数据
onMounted(async () => {
  await fetchSearchNotes()
})

// 搜索处理
const handleSearch = () => {
  currentPage.value = 1
}

// 分页处理
const handlePageChange = (page) => {
  currentPage.value = page
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// 查看详情（渲染Markdown）
const viewDetail = (note) => {
  currentNote.value = { ...note }
  detailVisible.value = true
}

// 删除笔记
const handleDelete = async (note) => {
  try {
    const confirm = await ElMessageBox.confirm(
      '确定要删除这条笔记吗？',
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    if (confirm === 'confirm') {
      const response = await studyPathApi.deleteNotes(note.note_id)
      if (response.success) {
        data.value = data.value.filter(item => item.note_id !== note.note_id)
        ElMessage.success('删除成功')
      } else {
        ElMessage.error('删除失败: ' + (response.error || '未知错误'))
      }
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
      ElMessage.error('删除失败')
    }
  }
}

// 时间格式化
const formatTime = (timeStr) => {
  if (!timeStr) return ''
  const date = new Date(timeStr)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 内容截断
const truncateContent = (content) => {
  if (!content) return ''
  // 移除Markdown标记
  const plainText = content
    .replace(/#{1,6}\s/g, '')
    .replace(/\*\*|\*/g, '')
    .replace(/`{1,3}/g, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
  
  return plainText.length > 100 ? plainText.slice(0, 100) + '...' : plainText
}
</script>

<style scoped>
/* 样式部分保持不变 */
.notes-main {
  width: 100%;
  background-color: #f5f7fa;
  color: #333;
  padding: 30px 20px;
  min-height: 93vh;
  box-sizing: border-box;
}

.notes-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  flex-wrap: wrap;
  gap: 15px;
}

.search-input {
  width: 300px;
  min-width: 200px;
}

.notes-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.note-card {
  transition: all 0.3s ease;
  cursor: pointer;
  height: 100%;
}

.note-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
}

/* Markdown 样式 */
.markdown-content {
  padding: 20px 0;
  line-height: 1.8;
  font-size: 16px;
}

.markdown-content h1 {
  font-size: 24px;
  margin: 1.5em 0 0.8em;
  padding-bottom: 0.5em;
  border-bottom: 1px solid #eaecef;
}

.markdown-content h2 {
  font-size: 20px;
  margin: 1.2em 0 0.7em;
  padding-bottom: 0.4em;
  border-bottom: 1px solid #eaecef;
}

.markdown-content h3 {
  font-size: 18px;
  margin: 1em 0 0.6em;
}

.markdown-content p {
  margin: 0.8em 0;
}

.markdown-content ul, 
.markdown-content ol {
  margin: 0.8em 0;
  padding-left: 2em;
}

.markdown-content li {
  margin: 0.3em 0;
}

.markdown-content pre {
  background-color: #2d2d2d;
  color: #ccc;
  padding: 1em;
  border-radius: 6px;
  overflow-x: auto;
  margin: 1em 0;
}

.markdown-content code {
  background-color: #f5f5f5;
  padding: 0.2em 0.4em;
  border-radius: 4px;
  font-family: 'Consolas', 'Monaco', monospace;
  font-size: 0.9em;
}

.markdown-content pre code {
  background-color: transparent;
  padding: 0;
  font-size: 0.9em;
}

.markdown-content table {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
}

.markdown-content th,
.markdown-content td {
  border: 1px solid #ddd;
  padding: 0.8em;
  text-align: left;
}

.markdown-content th {
  background-color: #f5f5f5;
}

.markdown-content a {
  color: #0366d6;
  text-decoration: none;
}

.markdown-content a:hover {
  text-decoration: underline;
}

.markdown-content img {
  max-width: 100%;
  margin: 1em 0;
  border-radius: 4px;
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.detail-meta {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
  font-size: 14px;
  color: #86909c;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f0f0;
}

.detail-path {
  color: #0070f3;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f0f0;
}

.note-title {
  margin: 0;
  font-size: 18px;
  color: #1f2329;
  display: -webkit-box;
  display: box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  box-orient: vertical;
  overflow: hidden;
}

.create-time {
  font-size: 12px;
  color: #86909c;
  white-space: nowrap;
}

.note-content {
  font-size: 14px;
  color: #4e5969;
  line-height: 1.6;
  margin-bottom: 15px;
  display: -webkit-box;
  display: box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  box-orient: vertical;
  overflow: hidden;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid #f0f0f0;
  font-size: 13px;
}

.knowledge-path {
  color: #0070f3;
  background-color: #f0f7ff;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 70%;
}

.card-actions {
  display: flex;
  gap: 5px;
}

.notes-pagination {
  text-align: center;
  margin-top: 20px;
}

.empty-tip {
  grid-column: 1 / -1;
  text-align: center;
  padding: 50px 0;
}

.detail-remark {
  margin-top: 20px;
  padding: 10px;
  background-color: #f7f8fa;
  border-radius: 4px;
}

@media (max-width: 768px) {
  .notes-container {
    grid-template-columns: 1fr;
  }
  
  .search-input {
    width: 100%;
  }
  
  .markdown-content {
    font-size: 14px;
  }
}

.markdown-body {
    box-sizing: border-box;
    min-width: 200px;
    max-width: 980px;
    margin: 0 auto;
    padding: 45px;
}

@media (max-width: 767px) {
    .markdown-body {
        padding: 15px;
    }
}
</style>