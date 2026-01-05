<template>
  <div class="common-layout main-content">
    <el-container>
      <!-- 头部区域 -->
      <el-header class="page-header">
        <el-button
          type="primary"
          icon="ArrowLeft"
          @click="goBack"
          class="back-button"
        >
          返回
        </el-button>
        <h2 class="page-title">知识路径详情</h2>
      </el-header>

      <!-- 主内容区 -->
      <el-container class="main-container">
        <!-- 左侧树结构 -->
        <el-aside width="260px" class="tree-aside">
          <div class="tree-container">
            <div class="tree-header">
              <el-icon class="tree-icon"><Menu /></el-icon>
              <span class="tree-title">知识树结构</span>
            </div>
            <el-tree
              :data="treeData"
              :props="treeProps"
              node-key="catalog_id"
              default-expand-all
              @node-click="handleNodeClick"
              :current-node-key="currentNode?.catalog_id"
              class="knowledge-tree"
              highlight-current
            >
              <template #default="{ data }">
                <div class="tree-node-row">
                  <span class="tree-node-label">{{ data.catalog_name }}</span>
                  <div class="tree-node-actions">
                    <span
                      class="tree-node-dot"
                      :class="
                        isLearnCompleted(data) ? 'is-completed' : 'is-pending'
                      "
                    ></span>
                    <el-tooltip
                      :content="
                        isLearnCompleted(data) ? '设为未完成' : '设为完成'
                      "
                      placement="top"
                    >
                      <el-button
                        class="tree-node-toggle"
                        circle
                        size="small"
                        :type="isLearnCompleted(data) ? 'warning' : 'success'"
                        :loading="isStudyStateUpdating(data.catalog_id)"
                        :icon="isLearnCompleted(data) ? Close : Check"
                        @click.stop="toggleStudyState(data)"
                      />
                    </el-tooltip>
                  </div>
                </div>
              </template>
            </el-tree>
          </div>
        </el-aside>

        <!-- 右侧详情区 -->
        <el-main class="detail-main">
          <el-card class="detail-card" v-if="currentNode">
            <template #header>
              <div class="detail-header">
                <el-breadcrumb separator="/" class="node-breadcrumb">
                  <el-breadcrumb-item
                    v-for="(crumb, index) in breadcrumbs"
                    :key="index"
                  >
                    {{ crumb }}
                  </el-breadcrumb-item>
                </el-breadcrumb>
              </div>
            </template>

            <div class="detail-content">
              <div class="node-title-section">
                <h3 class="node-title">{{ currentNode.catalog_name }}</h3>
                <el-tag :type="levelType" class="level-tag">
                  {{ `第 ${currentNode.catalog_level} 级节点` }}
                </el-tag>
              </div>

              <div class="node-meta">
                <div class="meta-item">
                  <el-icon class="meta-icon"><Sort /></el-icon>
                  <span class="meta-label">排序位置：</span>
                  <span class="meta-value">{{ currentNode.sort_order }}</span>
                </div>
                <div class="meta-item">
                  <el-icon class="meta-icon"><Key /></el-icon>
                  <span class="meta-label">节点 ID：</span>
                  <span class="meta-value">{{ currentNode.catalog_id }}</span>
                </div>
                <div class="meta-item" v-if="currentNode.parent_id">
                  <el-icon class="meta-icon"><Link /></el-icon>
                  <span class="meta-label">父节点 ID：</span>
                  <span class="meta-value">{{ currentNode.parent_id }}</span>
                </div>
              </div>

              <el-divider class="content-divider"></el-divider>

              <div class="node-description">
                <h4 class="section-title">节点说明</h4>
                <el-scrollbar height="400px" class="description-scrollbar">
                  <div
                    class="description-text"
                    v-html="markdownToHtml(streamContent)"
                  ></div>
                </el-scrollbar>
              </div>

              <div class="node-actions">
                <el-button
                  size="small"
                  type="primary"
                  class="action-btn"
                  @click="handleAddToNote"
                >
                  <el-icon><Edit /></el-icon> 添加到笔记
                </el-button>
              </div>
            </div>
          </el-card>

          <!-- 初始状态提示 -->
          <div class="empty-state" v-else>
            <el-empty
              description="请从左侧知识树中选择一个节点查看详情"
              class="empty-detail"
            >
              <template #image>
                <el-icon class="empty-icon"><Document /></el-icon>
              </template>
            </el-empty>
          </div>
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script setup>
import { useRouter, useRoute } from "vue-router";
import { ref, toRefs, computed, onUnmounted } from "vue";
import { studyPathApi } from "@/api/study_path";
import { streamRequest } from "@/utils/request";
import MarkdownIt from "markdown-it";
import hljs from "highlight.js";
import markdownItHighlight from "markdown-it-highlightjs";
import { ElMessage } from "element-plus";

import {
  Menu,
  Sort,
  Key,
  Link,
  Edit,
  Check,
  Close,
  Document,
  ArrowLeft,
} from "@element-plus/icons-vue";

const router = useRouter();
const route = useRoute();
const pathId = ref("");
const { query } = toRefs(route);
const data = ref([]);
const treeData = ref([]);
const currentNode = ref(null);
const breadcrumbs = ref([]);
const streamContent = ref("");
let closeStream = null;
const learnCompletedById = ref({});
const studyStateUpdatingById = ref({});

// markdown 渲染器
const md = new MarkdownIt({
  html: true,
  breaks: true,
  linkify: true,
}).use(markdownItHighlight, { hljs });

// 获取路径 ID
pathId.value = query.value.pathId;

// 树组件配置
const treeProps = {
  label: "catalog_name",
  children: "children",
};

// 根据节点层级动态设置标签类型
const levelType = computed(() => {
  const level = currentNode.value?.catalog_level || 1;
  const types = ["", "primary", "success", "warning", "info"];
  return types[level] || "default";
});

// 转换扁平数据为树形结构
const convertToTree = (data) => {
  const nodeMap = new Map();
  data.forEach((item) => {
    nodeMap.set(item.catalog_id, { ...item, children: [] });
  });

  const treeData = [];
  data.forEach((item) => {
    const currentNode = nodeMap.get(item.catalog_id);
    if (item.parent_id === null) {
      treeData.push(currentNode);
    } else {
      const parentNode = nodeMap.get(item.parent_id);
      if (parentNode) {
        parentNode.children.push(currentNode);
      }
    }
  });

  const sortChildren = (nodes) => {
    nodes.forEach((node) => {
      if (node.children && node.children.length > 0) {
        node.children.sort((a, b) => a.sort_order - b.sort_order);
        sortChildren(node.children);
      }
    });
  };
  sortChildren(treeData);

  return treeData;
};

// 生成面包屑导航
const generateBreadcrumbs = (node) => {
  if (!node) {
    breadcrumbs.value = [];
    return;
  }

  const getParentChain = (current, chain = []) => {
    chain.unshift(current.catalog_name);
    if (current.parent_id === null) return chain;
    const parent = findNodeById(current.parent_id);
    return parent ? getParentChain(parent, chain) : chain;
  };

  breadcrumbs.value = getParentChain(node);
};

// 根据 ID 查找节点
const findNodeById = (id, nodes = treeData.value) => {
  for (const node of nodes) {
    if (node.catalog_id === id) return node;
    if (node.children && node.children.length) {
      const found = findNodeById(id, node.children);
      if (found) return found;
    }
  }
  return null;
};

const getLearnCompletedValue = (node) => {
  const raw = node?.is_learn_completed;
  if (raw === "0" || raw === "1") return raw;
  if (raw === 0 || raw === 1) return String(raw);

  const fallback = learnCompletedById.value?.[node?.catalog_id];
  if (fallback === "0" || fallback === "1") return fallback;
  if (fallback === 0 || fallback === 1) return String(fallback);

  return "0";
};

const isLearnCompleted = (node) => getLearnCompletedValue(node) === "1";

const isStudyStateUpdating = (catalogId) => {
  return !!studyStateUpdatingById.value?.[catalogId];
};

const setStudyStateUpdating = (catalogId, value) => {
  if (value) {
    studyStateUpdatingById.value = {
      ...studyStateUpdatingById.value,
      [catalogId]: true,
    };
    return;
  }
  const next = { ...studyStateUpdatingById.value };
  delete next[catalogId];
  studyStateUpdatingById.value = next;
};

const seedLearnCompletedFromList = (list) => {
  if (!Array.isArray(list)) return;
  const next = { ...learnCompletedById.value };
  let changed = false;

  for (const item of list) {
    const v = item?.is_learn_completed;
    if (v === "0" || v === "1" || v === 0 || v === 1) {
      const key = item?.catalog_id;
      if (key !== undefined && key !== null) {
        next[key] = String(v);
        changed = true;
      }
    }
  }

  if (changed) learnCompletedById.value = next;
};

const toggleStudyState = async (node) => {
  const catalogId = node?.catalog_id;
  if (!catalogId) return;

  const nextValue = isLearnCompleted(node) ? "0" : "1";
  setStudyStateUpdating(catalogId, true);
  try {
    const res = await studyPathApi.studyState(String(catalogId), nextValue);
    if (!res?.success) {
      ElMessage.error(res?.error || "修改失败");
      return;
    }

    learnCompletedById.value = {
      ...learnCompletedById.value,
      [catalogId]: nextValue,
    };
    node.is_learn_completed = nextValue;
  } finally {
    setStudyStateUpdating(catalogId, false);
  }
};

// 节点点击事件
const handleNodeClick = (nodeData) => {
  currentNode.value = nodeData;
  generateBreadcrumbs(nodeData);
  streamContent.value = "";

  if (closeStream) closeStream();

  closeStream = streamRequest(
    `/api/creatContent?catalog_id=${nodeData.catalog_id}&path_id=${nodeData.path_id}`,
    (chunk) => {
      streamContent.value += chunk;
    },
    (error) => {
      console.error("流式请求错误：", error);
      streamContent.value += `\n\n**错误：${error.message}**`;
    },
    () => {}
  );
};

// 处理添加到笔记
const handleAddToNote = async () => {
  // 验证是否有选中的节点
  if (!currentNode.value) {
    ElMessage.warning("请先选择一个知识节点");
    return;
  }

  // 构建要传递的笔记数据
  const noteData = {
    userId: localStorage.getItem("user"),
    pathId: pathId.value,
    catalogId: currentNode.value.catalog_id,
    title: currentNode.value.catalog_name,
    content: streamContent.value || "暂无内容",
    knowledgePath: breadcrumbs.value.join(" > "),
    createTime: new Date().toISOString(),
  };

  // 调用添加笔记 API
  const addNoteResult = await studyPathApi.addNotes(
    noteData.userId,
    noteData.pathId,
    noteData.catalogId,
    noteData.title,
    noteData.content,
    noteData.knowledgePath,
    noteData.createTime
  );

  // 检查添加结果
  if (addNoteResult.success) {
    // 显示成功提示
    ElMessage.success(`已将「${currentNode.value.catalog_name}」添加到笔记`);
  } else {
    // 显示失败提示
    ElMessage.error(`添加笔记失败: ${addNoteResult.error}`);
  }
};

// 获取数据
async function fetchsearchCatalogs() {
  try {
    const response = await studyPathApi.searchCatalogs(pathId.value);
    const parsedResponse = JSON.parse(response.data);
    const realData = JSON.parse(parsedResponse.data);

    if (response.success) {
      data.value = realData;
      seedLearnCompletedFromList(realData);
      treeData.value = convertToTree(realData);
      if (treeData.value.length && treeData.value[0].children.length) {
        handleNodeClick(treeData.value[0]);
      }
    } else {
      console.error("查询失败", response.error);
      treeData.value = [];
    }
  } catch (error) {
    console.error("解析失败:", error);
    treeData.value = [];
  }
}

// 返回按钮事件
const goBack = () => {
  router.push("/lookPath");
};

// Markdown 转 HTML
const markdownToHtml = (markdown) => {
  return md.render(markdown);
};

// 页面加载时获取数据
fetchsearchCatalogs();

onUnmounted(() => {
  if (closeStream) closeStream();
});
</script>

<style scoped>
/* 基础布局 */
.common-layout {
  min-height: 93vh;
  padding: 20px;
  background-color: #f5f7fa;
}

.main-content {
  flex: 1;
  overflow-y: auto; /* 关键修改：添加垂直滚动 */
}

/* 头部样式 */
.page-header {
  background-color: #fff;
  border-bottom: 1px solid #e5e7eb;
  padding: 0 30px;
  display: flex;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.back-button {
  margin-right: 20px;
  transition: all 0.2s ease;
}

.back-button:hover {
  transform: translateX(-2px);
}

.page-title {
  color: #1d2129;
  font-size: 1.4rem;
  font-weight: 600;
  margin: 0;
}

/* 主内容区 */
.main-container {
  height: calc(100vh - 60px);
}

/* 左侧树结构区域 */
.tree-aside {
  background-color: #fff;
  border-right: 1px solid #e5e7eb;
  padding: 0;
}

.tree-container {
  padding: 15px;
  height: 100%;
  box-sizing: border-box;
}

.tree-header {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f2f3f5;
}

.tree-icon {
  color: #409eff;
  margin-right: 8px;
}

.tree-title {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
}

.knowledge-tree {
  height: calc(100% - 40px);
  overflow-y: auto;
  padding-right: 5px;
}

.knowledge-tree .el-tree-node__content {
  height: 36px;
  align-items: center;
  border-radius: 4px;
  padding: 0 8px;
  margin-bottom: 2px;
  transition: all 0.2s ease;
}

.knowledge-tree .el-tree-node__content:hover {
  background-color: #f5f7fa;
}

.knowledge-tree .el-tree-node.is-current > .el-tree-node__content {
  background-color: #eef7ff;
  color: #409eff;
  font-weight: 500;
}

.tree-node-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.tree-node-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tree-node-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.tree-node-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex: none;
}

.tree-node-dot.is-completed {
  background-color: #67c23a;
}

.tree-node-dot.is-pending {
  background-color: #c0c4cc;
}

.tree-node-toggle {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.knowledge-tree .el-tree-node__content:hover .tree-node-toggle,
.knowledge-tree
  .el-tree-node.is-current
  > .el-tree-node__content
  .tree-node-toggle {
  opacity: 1;
  pointer-events: auto;
}

/* 右侧详情区域 */
.detail-main {
  padding: 20px;
  overflow-y: auto;
  background-color: #f5f7fa;
}

.description-scrollbar {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 10px;
  background-color: #fff;
  /* max-height: 400px; ❌ 去掉固定高度 */
  flex: 1; /* ✅ 占满可用空间 */
  min-height: 200px; /* ✅ 给一个最小高度，避免太小 */
  overflow-y: auto; /* ✅ 允许滚动 */
}

.description-text {
  color: #606266;
  line-height: 1.7;
  white-space: pre-wrap;
}

.detail-card {
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  border: none;
  /* height: 100%;  可以保留 */
  /* max-height: calc(100vh - 120px); ❌ 去掉这个限制 */
  display: flex;
  flex-direction: column;
}

.detail-header {
  padding: 5px 0;
}

.node-breadcrumb {
  font-size: 13px;
  color: #606266;
}

.node-breadcrumb .el-breadcrumb__item:last-child {
  color: #303133;
  font-weight: 500;
}

.detail-content {
  padding: 10px 0;
  flex: 1;
}

.node-title-section {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  gap: 15px;
  flex-wrap: wrap;
}

.node-title {
  font-size: 20px;
  font-weight: 600;
  color: #1d2129;
  margin: 0;
}

.level-tag {
  height: 28px;
  line-height: 28px;
  padding: 0 12px;
  font-size: 13px;
}

.node-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 15px;
  background-color: #f7f8fa;
  border-radius: 6px;
  margin-bottom: 25px;
}

.meta-item {
  display: flex;
  align-items: center;
  color: #606266;
  font-size: 14px;
}

.meta-icon {
  margin-right: 6px;
  color: #86909c;
  font-size: 16px;
}

.meta-label {
  margin-right: 5px;
}

.meta-value {
  color: #303133;
  font-weight: 500;
}

.content-divider {
  margin: 20px 0;
  background-color: #e5e6eb;
}

.node-description {
  margin-bottom: 30px;
}

.section-title {
  font-size: 16px;
  font-weight: 500;
  color: #303133;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
}

.section-title::before {
  content: "";
  display: inline-block;
  width: 4px;
  height: 16px;
  background-color: #409eff;
  border-radius: 2px;
  margin-right: 8px;
}

.description-text {
  color: #606266;
  line-height: 1.7;
  padding-left: 12px;
}

.node-actions {
  display: flex;
  gap: 10px;
  margin-top: 15px;
  padding: 15px;
  border-top: 1px solid #f2f3f5;
  /* 新增以下样式 */
  position: sticky;
  bottom: 0;
  background-color: #fff;
  z-index: 10;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.03);
}

.action-btn {
  transition: all 0.2s ease;
}

.action-btn:hover {
  transform: translateY(-2px);
}

/* 空状态样式 */
.empty-state {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.empty-detail {
  width: 350px;
}

.empty-icon {
  font-size: 60px;
  color: #c9cdd4;
}

/* 响应式调整 */
@media (max-width: 768px) {
  .main-container {
    flex-direction: column;
    height: auto;
  }

  .tree-aside {
    width: 100% !important;
    height: 300px;
    border-right: none;
    border-bottom: 1px solid #e5e7eb;
  }

  .detail-main {
    height: auto;
    min-height: 400px;
  }
}
.description-text h1,
.description-text h2,
.description-text h3 {
  font-weight: bold;
  margin: 16px 0 8px;
}

.description-text p {
  margin: 8px 0;
}

.description-text pre {
  background-color: #f6f8fa;
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}

.description-text code {
  background-color: #eee;
  padding: 2px 4px;
  border-radius: 4px;
}
</style>
