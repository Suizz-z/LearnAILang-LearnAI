<template>
  <el-main class="main-container">
    <!-- 背景装饰 -->
    <div class="bg-decoration"></div>

    <!-- 主内容区 -->
    <div class="content-wrapper">
      <!-- 标题区域 -->
      <div class="title-section">
        <div class="light-effect"></div>
        <h2 class="main-title">知识探索</h2>
        <p class="sub-title">输入你想要学习的内容，开启学习之旅</p>
      </div>

      <!-- 输入区域 -->
      <div class="input-section">
        <el-input
          v-model="inputValue"
          placeholder="例如：Vue3、Python数据分析、Java多线程..."
          :prefix-icon="Search"
          :clearable="true"
          class="custom-input"
          @keyup.enter="handleSearch"
        >
          <template #append>
            <el-button type="primary" class="search-btn" @click="handleSearch">
              探索
            </el-button>
          </template>
        </el-input>
      </div>

      <!-- 推荐标签 -->
      <div class="recommend-tags">
        <p class="tags-intro">热门学习方向：</p>
        <div class="tags-container">
          <el-tag
            v-for="(tag, index) in recommendTags"
            :key="index"
            effect="plain"
            class="tag-item"
            @click="chooseTag(tag)"
          >
            {{ tag }}
          </el-tag>
        </div>
      </div>
    </div>

    <!-- 底部装饰 -->
    <div class="bottom-decoration"></div>

    <el-dialog title="学习路径" v-model="dialogVisible" width="70%">
      <div
        v-loading="isLoading"
        element-loading-text="正在生成学习路径..."
        element-loading-spinner="el-icon-loading"
        element-loading-background="rgba(0, 0, 0, 0.7)"
      >
        <!-- 内容区域 -->
        <div class="dialog-content" v-if="!isLoading && knowledge">
          <h3>{{ knowledge }}</h3>
          <p v-if="pathID">路径ID: {{ pathID }}</p>
          <p v-if="error" class="text-danger">错误信息: {{ error }}</p>

          <!-- 使用el-tree展示目录结构 - 移除复选框 -->
          <el-tree
            v-if="treeData.length > 0"
            :data="treeData"
            :props="treeProps"
            node-key="catalog_id"
            :default-expanded-keys="expandedKeys"
            highlight-current
            class="learning-path-tree"
            ref="treeRef"
            :indent="24"
            :render-after-expand="false"
            @node-click="handleNodeClick"
            @node-expand="handleNodeExpand"
            @node-collapse="handleNodeCollapse"
          >
            <!-- 自定义树节点内容 -->
            <template #default="{ node, data }">
              <span class="tree-node-content">
                <i
                  :class="getNodeIcon(data.catalog_level)"
                  class="node-icon"
                ></i>
                <span class="node-label">{{
                  sanitizeHtml(data.catalog_name)
                }}</span>
                <span class="node-sort-order">排序: {{ data.sort_order }}</span>
              </span>
            </template>
          </el-tree>

          <!-- 目录数据为空时的提示 -->
          <div v-else class="empty-tree-message">
            <el-empty description="暂无学习路径数据"></el-empty>
          </div>
        </div>
      </div>

      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button
            :type="canConfirm ? 'primary' : 'info'"
            :disabled="!canConfirm"
            @click="confirmSelection"
          >
            确定
          </el-button>
        </span>
      </template>
    </el-dialog>
  </el-main>
</template>

<script setup>
import { ref, nextTick, computed, onMounted } from "vue";
import { Search } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { studyPathStore } from "@/store/studyPath";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";

const router = useRouter();

const pathStore = studyPathStore();
const { pathID, knowledge, catalogData, error } = storeToRefs(pathStore);

const isLoading = ref(false);
const inputValue = ref("");
const dialogVisible = ref(false);
const treeRef = ref(null);

// 推荐标签数据
const recommendTags = ref([
  "前端开发",
  "后端架构",
  "移动开发",
  "人工智能",
  "大数据",
  "云计算",
  "区块链",
  "网络安全",
]);

// 树形结构配置
const treeProps = ref({
  children: "children",
  label: "catalog_name",
});

// 树形数据
const treeData = computed(() => {
  if (!catalogData.value || catalogData.value.length === 0) {
    return [];
  }

  // 解析JSON字符串数据
  let parsedData = catalogData.value;
  if (typeof parsedData === "string") {
    try {
      parsedData = JSON.parse(parsedData);
    } catch (e) {
      console.error("解析目录数据失败:", e);
      return [];
    }
  }

  // 转换为树形结构
  return convertToTree(parsedData);
});

// 默认展开的节点（移除了默认选中配置）
const expandedKeys = ref([]);

// 将扁平数据转换为树形结构
const convertToTree = (items) => {
  // 首先创建一个以catalog_id为键的映射表
  const itemMap = {};
  items.forEach((item) => {
    itemMap[item.catalog_id] = { ...item, children: [] };
  });

  // 然后构建树形结构
  const tree = [];
  items.forEach((item) => {
    const node = itemMap[item.catalog_id];
    if (item.parent_id === null) {
      // 根节点
      tree.push(node);
    } else {
      // 子节点
      const parent = itemMap[item.parent_id];
      if (parent) {
        parent.children.push(node);
      }
    }
  });

  // 对子节点进行排序
  tree.forEach((root) => {
    sortChildren(root);
  });

  return tree;
};

// 递归对子节点进行排序
const sortChildren = (node) => {
  if (node.children && node.children.length > 0) {
    node.children.sort((a, b) => a.sort_order - b.sort_order);
    node.children.forEach((child) => sortChildren(child));
  }
};

// 根据节点层级获取图标
const getNodeIcon = (level) => {
  switch (level) {
    case 1:
      return "el-icon-folder-opened";
    case 2:
      return "el-icon-document";
    default:
      return "el-icon-document-copy";
  }
};

const canConfirm = computed(() => {
  return !isLoading.value && !!pathID.value;
});

// 确定按钮点击事件
const confirmSelection = () => {
  if (!canConfirm.value) return;
  dialogVisible.value = false;
  router.push("/lookPath");
};

const handleSearch = async () => {
  if (!inputValue.value.trim()) {
    return ElMessage({
      message: "请输入学习内容",
      type: "warning",
      duration: 1500,
    });
  }

  // 重置状态
  pathStore.pathID = null;
  pathStore.knowledge = null;
  pathStore.error = null;

  // 显示对话框和加载状态
  dialogVisible.value = true;
  isLoading.value = true;

  try {
    ElMessage({
      message: "开始生成学习路径，请稍候...",
      type: "info",
      duration: 2000,
    });

    // 确保DOM更新后再执行API请求
    await nextTick();

    // 添加最小加载时间，确保动画可见
    const startTime = Date.now();
    await pathStore.createStudyPath(
      inputValue.value,
      localStorage.getItem("user")
    );
    const endTime = Date.now();
    const elapsedTime = endTime - startTime;

    // 如果请求处理太快，等待至少1秒
    if (elapsedTime < 1000) {
      await new Promise((resolve) => setTimeout(resolve, 1000 - elapsedTime));
    }

    // 设置默认展开的节点（移除了默认选中配置）
    if (treeData.value.length > 0) {
      // 默认展开所有根节点
      expandedKeys.value = treeData.value.map((node) => node.catalog_id);
    }

    // 显示成功消息
    if (pathStore.pathID) {
      ElMessage({
        message: "学习路径生成成功！",
        type: "success",
        duration: 2000,
      });
    } else {
      throw new Error("路径ID未返回");
    }
  } catch (err) {
    ElMessage({
      message: err?.message || error.value || "生成失败，请稍后重试",
      type: "error",
      duration: 2000,
    });
    if (import.meta?.env?.DEV) {
      console.error("请求错误:", err);
    }
  } finally {
    // 隐藏加载状态
    isLoading.value = false;
  }
};

const chooseTag = (tag) => {
  inputValue.value = tag;
};

// 树节点事件处理
const handleNodeClick = (data) => {
  console.log("点击节点:", data);
  // 可以在这里添加节点点击的处理逻辑
};

const handleNodeExpand = (data) => {
  console.log("展开节点:", data);
  // 添加展开动画或其他处理
};

const handleNodeCollapse = (data) => {
  console.log("折叠节点:", data);
  // 添加折叠动画或其他处理
};

onMounted(() => {
  // 移除了从localStorage加载已选节点的逻辑
});

// 净化HTML，防止无效字符
const sanitizeHtml = (input) => {
  if (!input) return "";

  // 替换常见的HTML特殊字符
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
    .replace(/<!--/g, "&lt;!--")
    .replace(/-->/g, "--&gt;");
};
</script>

<style scoped>
/* 样式部分保持不变，已移除了与复选框相关的样式 */
.main-container {
  height: 93vh;
  background: linear-gradient(135deg, #f0f4f8 0%, #d9e2ec 100%);
  padding: 2rem 1rem;
  position: relative;
  overflow: hidden;
}

/* 背景装饰 */
.bg-decoration {
  position: absolute;
  width: 600px;
  height: 600px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.15) 0%,
    rgba(255, 255, 255, 0) 70%
  );
  top: -200px;
  right: -200px;
  z-index: 0;
}

/* 内容容器 */
.content-wrapper {
  max-width: 700px;
  margin: 0 auto;
  position: relative;
  z-index: 1;
  padding-top: 8vh;
}

/* 标题区域 */
.title-section {
  text-align: center;
  margin-bottom: 30px;
  position: relative;
}

.light-effect {
  position: absolute;
  width: 200px;
  height: 200px;
  background: rgba(64, 158, 255, 0.1);
  border-radius: 50%;
  top: -50px;
  left: 50%;
  transform: translateX(-50%);
  z-index: -1;
  filter: blur(60px);
}

.main-title {
  font-size: 2.2rem;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 15px;
  letter-spacing: -0.5px;
}

.sub-title {
  font-size: 1.1rem;
  color: #64748b;
  line-height: 1.6;
}

/* 输入区域 */
.input-section {
  margin-bottom: 40px;
}

.custom-input {
  height: 55px;
  border-radius: 30px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
  transition: all 0.3s ease;
}

.custom-input:focus {
  border-color: #409eff;
  box-shadow: 0 4px 20px rgba(64, 158, 255, 0.15);
}

.search-btn {
  height: 55px;
  border-radius: 0 30px 30px 0;
  padding: 0 25px;
  font-weight: 500;
  transition: all 0.2s ease;
}

.search-btn:hover {
  transform: scale(1.03);
  box-shadow: 0 4px 15px rgba(64, 158, 255, 0.2);
}

/* 推荐标签 */
.recommend-tags {
  background: rgba(255, 255, 255, 0.7);
  border-radius: 15px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
  backdrop-filter: blur(8px);
}

.tags-intro {
  font-size: 0.95rem;
  color: #64748b;
  margin-bottom: 15px;
  display: inline-block;
}

.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.tag-item {
  padding: 6px 16px;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.2s ease;
  border-color: #e2e8f0;
}

.tag-item:hover {
  background-color: #f1f5f9;
  transform: translateY(-2px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

/* 底部装饰 */
.bottom-decoration {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 80px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 100'%3E%3Cpath fill='%23ffffff' fill-opacity='0.6' d='M0,64L60,69.3C120,75,240,85,360,80C480,75,600,53,720,48C840,43,960,53,1080,58.7C1200,64,1320,64,1380,64L1440,64L1440,100L1380,100C1320,100,1200,100,1080,100C960,100,840,100,720,100C600,100,480,100,360,100C240,100,120,100,60,100L0,100Z'%3E%3C/path%3E%3C/svg%3E")
    no-repeat;
  background-size: 100% 80px;
}

/* 动画效果 */
@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

.content-wrapper {
  animation: float 6s ease-in-out infinite;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .main-title {
    font-size: 1.8rem;
  }

  .sub-title {
    font-size: 1rem;
  }

  .search-btn {
    padding: 0 20px;
  }

  .recommend-tags {
    padding: 15px;
  }
}

/* 学习路径树样式 */
.learning-path-tree {
  margin-top: 20px;
  background-color: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 15px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

/* 树节点样式 */
.el-tree-node {
  position: relative;
  transition: all 0.2s ease;
}

.el-tree-node__content {
  height: 40px;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.el-tree-node__content:hover {
  background-color: rgba(64, 158, 255, 0.05);
  transform: translateX(2px);
}

.el-tree-node__content:focus-within {
  background-color: rgba(64, 158, 255, 0.1);
}

/* 节点图标样式 */
.node-icon {
  margin-right: 8px;
  width: 18px;
  text-align: center;
  transition: transform 0.2s ease;
}

.el-tree-node__expand-icon.expanded .node-icon {
  transform: rotate(90deg);
}

/* 节点标签样式 */
.node-label {
  font-size: 14px;
  font-weight: 500;
  color: #303133;
  margin-right: 10px;
}

/* 排序号样式 */
.node-sort-order {
  margin-left: 10px;
  font-size: 11px;
  color: #909399;
  background-color: #f5f7fa;
  padding: 2px 6px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.el-tree-node__content:hover .node-sort-order {
  background-color: #e4e7ed;
}

/* 树节点连接线 */
.el-tree-node__children {
  position: relative;
  padding-left: 24px;
}

.el-tree-node__children:before {
  content: "";
  position: absolute;
  left: 12px;
  top: 0;
  bottom: 0;
  width: 1px;
  background-color: #ebeef5;
}

.el-tree-node:last-child > .el-tree-node__children:before {
  height: 50%;
}

.el-tree-node__expand-icon {
  position: relative;
  z-index: 1;
}

/* 树节点动画 */
.el-tree-node__children-enter-active,
.el-tree-node__children-leave-active {
  transition: all 0.3s ease;
  overflow: hidden;
}

.el-tree-node__children-enter-from,
.el-tree-node__children-leave-to {
  opacity: 0;
  transform: translateX(10px);
}

/* 选中状态的节点样式 */
.el-tree-node.is-current > .el-tree-node__content {
  background-color: rgba(64, 158, 255, 0.1);
}

/* 加载状态优化 */
.v-loading-mask {
  background-color: rgba(255, 255, 255, 0.8);
  border-radius: 12px;
}

.text-danger {
  color: #f56c6c;
}

.empty-tree-message {
  margin-top: 20px;
  padding: 20px;
  text-align: center;
}
</style>
