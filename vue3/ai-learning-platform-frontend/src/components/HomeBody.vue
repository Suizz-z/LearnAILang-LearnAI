<template>
  <div class="home-container">
    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 平台介绍卡片 -->
      <el-card class="intro-card">
        <div class="intro-content">
          <h2 class="intro-title">欢迎使用AI编程学习平台</h2>
          <p class="intro-desc">
            我们提供智能化的编程学习路径规划，帮助你系统掌握编程技能。
            通过AI驱动的知识图谱和个性化学习方案，让你的编程学习更高效、更有针对性。
          </p>
          <div class="feature-list">
            <div class="feature-item">
              <el-icon class="feature-icon"><Notebook /></el-icon>
              <div class="feature-text">
                <h3>结构化知识体系</h3>
                <p>按照知识关联构建完整的学习路径</p>
              </div>
            </div>
            <div class="feature-item">
              <el-icon class="feature-icon"><Cellphone /></el-icon>
              <div class="feature-text">
                <h3>AI辅助学习</h3>
                <p>智能生成学习内容和练习题目</p>
              </div>
            </div>
            <div class="feature-item">
              <el-icon class="feature-icon"><DocumentChecked /></el-icon>
              <div class="feature-text">
                <h3>学习进度跟踪</h3>
                <p>记录你的学习轨迹和成长历程</p>
              </div>
            </div>
          </div>
        </div>
      </el-card>

      <!-- 近期学习总结卡片 -->
      <el-card class="summary-card">
        <template #header>
          <div class="summary-header">
            <h2 class="summary-title">近期学习总结</h2>
            <el-button
              size="small"
              type="primary"
              @click="refreshSummary"
              :loading="isRefreshing"
            >
              <el-icon v-if="!isRefreshing"><Refresh /></el-icon>
              <el-icon v-if="isRefreshing"><Loading /></el-icon>
              刷新总结
            </el-button>
          </div>
        </template>

        <div class="summary-content">
          <el-skeleton
            v-if="isLoading && !streamContent"
            class="summary-skeleton"
          >
            <template #template>
              <div class="skeleton-line" style="width: 80%"></div>
              <div class="skeleton-line" style="width: 100%"></div>
              <div class="skeleton-line" style="width: 90%"></div>
              <div class="skeleton-line" style="width: 100%"></div>
              <div class="skeleton-line" style="width: 70%"></div>
            </template>
          </el-skeleton>

          <el-scrollbar height="500px" class="summary-scrollbar" v-else>
            <div
              class="summary-text markdown-body"
              v-html="
                markdownToHtml(streamContent || '正在生成你的近期学习总结...')
              "
            ></div>
          </el-scrollbar>

          <div class="summary-status" v-if="isLoading">
            <el-progress
              :stroke-width="2"
              :percentage="100"
              indeterminate
              status=""
            ></el-progress>
            <p class="status-text">{{ statusMessage }}</p>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 右侧边栏 -->
    <div class="sidebar">
      <el-card class="sidebar-card">
        <div class="sidebar-image-container">
          <img src="/image1.png" alt="编程学习插图" class="sidebar-image" />
        </div>
        <div class="sidebar-tags">
          <el-tag type="info" effect="light" class="tag-item">Python</el-tag>
          <el-tag type="success" effect="light" class="tag-item"
            >JavaScript</el-tag
          >
          <el-tag type="warning" effect="light" class="tag-item">Java</el-tag>
          <el-tag type="primary" effect="light" class="tag-item"
            >HTML/CSS</el-tag
          >
          <el-tag type="danger" effect="light" class="tag-item">算法</el-tag>
          <el-tag type="info" effect="light" class="tag-item">数据结构</el-tag>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { ref, onUnmounted, watch } from "vue";
import { streamRequest } from "@/utils/request";
import MarkdownIt from "markdown-it";
import hljs from "highlight.js";
import markdownItHighlight from "markdown-it-highlightjs";
import { ElMessage, ElProgress } from "element-plus";
import { storeToRefs } from "pinia";
import { useAuthStore } from "@/store/user";

// 引入图标
import {
  Notebook,
  Cellphone,
  DocumentChecked,
  Refresh,
  Loading,
} from "@element-plus/icons-vue";

// 状态变量
const streamContent = ref("");
const isLoading = ref(false);
const isRefreshing = ref(false);
const statusMessage = ref("正在生成总结...");
const summaryStatus = ref("info");
let closeStream = null;

const authStore = useAuthStore();
const { isLogin, user } = storeToRefs(authStore);

// markdown 渲染器配置，与知识路径详情页保持一致
const md = new MarkdownIt({
  html: true,
  breaks: true,
  linkify: true,
}).use(markdownItHighlight, { hljs });

// 转换markdown为HTML
const markdownToHtml = (markdown) => {
  return md.render(markdown);
};

// 获取用户ID（实际项目中根据你的认证方式获取）
const getUserId = () => {
  // 这里使用localStorage示例，实际项目可能需要从Vuex/Pinia或认证库中获取
  return localStorage.getItem("user") || "";
};

// 发起流式请求获取近期总结
const fetchRecentSummary = () => {
  // 重置状态
  streamContent.value = "";
  isLoading.value = true;
  statusMessage.value = "正在生成总结...";
  summaryStatus.value = "info";

  // 关闭可能存在的旧流
  if (closeStream) {
    closeStream();
  }

  // 获取用户ID
  const userId = getUserId();
  if (!userId) {
    streamContent.value = "请先登录以获取个性化学习总结";
    isLoading.value = false;
    return;
  }

  // 发起流式请求，与知识路径详情页保持一致的调用方式
  closeStream = streamRequest(
    `/api/recentSummary?user_id=${userId}`,
    (chunk) => {
      // 接收流式数据并追加
      streamContent.value += chunk;
    },
    (error) => {
      // 处理错误
      console.error("近期总结流式请求错误：", error);
      streamContent.value += `\n\n**错误：${error.message || "获取总结失败"}**`;
      isLoading.value = false;
      isRefreshing.value = false;
      summaryStatus.value = "error";
      statusMessage.value = "生成失败，请重试";
      ElMessage.error(`获取总结失败: ${error.message}`);
    },
    () => {
      // 处理完成
      isLoading.value = false;
      isRefreshing.value = false;
      summaryStatus.value = "success";
      statusMessage.value = "生成完成";
      ElMessage.success("近期学习总结已生成");
    }
  );
};

// 刷新总结
const refreshSummary = () => {
  if (isRefreshing.value) return;

  isRefreshing.value = true;
  fetchRecentSummary();
};

watch(
  [isLogin, user],
  ([loggedIn, currentUser]) => {
    if (!loggedIn || !currentUser) {
      if (closeStream) closeStream();
      streamContent.value = "请先登录以获取个性化学习总结";
      isLoading.value = false;
      isRefreshing.value = false;
      return;
    }

    fetchRecentSummary();
  },
  { immediate: true }
);

// 组件卸载时关闭流
onUnmounted(() => {
  if (closeStream) {
    closeStream();
  }
});
</script>

<style scoped>
.home-container {
  display: flex;
  gap: 20px;
  padding: 20px;
  min-height: calc(100vh - 60px);
  box-sizing: border-box;
  background-color: #f5f7fa;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.intro-card,
.summary-card {
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  border: none;
  overflow: hidden;
}

/* 介绍卡片样式 */
.intro-content {
  padding: 30px;
}

.intro-title {
  margin-top: 0;
  margin-bottom: 16px;
  color: #1d2129;
  font-size: 22px;
  font-weight: 600;
}

.intro-desc {
  font-size: 16px;
  color: #4e5969;
  line-height: 1.6;
  margin-bottom: 24px;
}

.feature-list {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}

.feature-item {
  flex: 1;
  min-width: 250px;
  display: flex;
  gap: 12px;
}

.feature-icon {
  color: #409eff;
  font-size: 24px;
  margin-top: 2px;
}

.feature-text h3 {
  margin: 0 0 8px 0;
  font-size: 16px;
  color: #1d2129;
}

.feature-text p {
  margin: 0;
  font-size: 14px;
  color: #606266;
  line-height: 1.5;
}

/* 总结卡片样式 */
.summary-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.summary-title {
  margin: 0;
  color: #1d2129;
  font-size: 18px;
  font-weight: 600;
}

.summary-content {
  padding: 10px 0;
}

.summary-scrollbar {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 20px;
  background-color: #fff;
}

.summary-text {
  color: #303133;
  line-height: 1.8;
}

.summary-status {
  margin-top: 15px;
  padding: 10px;
}

.status-text {
  margin: 8px 0 0 0;
  font-size: 14px;
  color: #606266;
  text-align: center;
}

/* 骨架屏样式 */
.summary-skeleton {
  padding: 20px;
  background-color: #fff;
  border-radius: 6px;
  border: 1px solid #ebeef5;
}

.skeleton-line {
  height: 16px;
  background-color: #f2f3f5;
  border-radius: 4px;
  margin-bottom: 12px;
}

/* 侧边栏样式 */
.sidebar {
  width: 380px;
  flex-shrink: 0;
}

.sidebar-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  border: none;
}

.sidebar-image-container {
  padding: 15px;
}

.sidebar-image {
  width: 100%;
  height: auto;
  border-radius: 6px;
  object-fit: cover;
}

.sidebar-tags {
  padding: 15px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
}

.tag-item {
  cursor: pointer;
  transition: all 0.2s;
}

.tag-item:hover {
  transform: translateY(-2px);
}

/* Markdown样式 */
.markdown-body h1,
.markdown-body h2,
.markdown-body h3,
.markdown-body h4 {
  margin-top: 1.5em;
  margin-bottom: 0.8em;
  color: #1d2129;
  font-weight: 600;
}

.markdown-body p {
  margin: 0.8em 0;
  line-height: 1.8;
}

.markdown-body ul,
.markdown-body ol {
  margin: 0.8em 0;
  padding-left: 2em;
}

.markdown-body li {
  margin: 0.5em 0;
  line-height: 1.8;
}

.markdown-body pre {
  background-color: #f6f8fa;
  padding: 16px;
  border-radius: 6px;
  overflow-x: auto;
  margin: 1em 0;
}

.markdown-body code {
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 0.94em;
}

.markdown-body blockquote {
  border-left: 4px solid #e5e7eb;
  padding-left: 12px;
  color: #606266;
  margin: 1em 0;
}

/* 响应式调整 */
@media (max-width: 1024px) {
  .home-container {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
  }

  .sidebar-card {
    flex-direction: row;
  }

  .sidebar-image-container {
    width: 50%;
  }

  .sidebar-tags {
    width: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
  }
}

@media (max-width: 768px) {
  .sidebar-card {
    flex-direction: column;
  }

  .sidebar-image-container {
    width: 100%;
  }

  .sidebar-tags {
    width: 100%;
  }

  .feature-list {
    flex-direction: column;
  }

  .summary-scrollbar {
    height: 400px;
  }
}
</style>
