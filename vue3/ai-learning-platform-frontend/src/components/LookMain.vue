<template>
  <div class="common-layout main-content">
    <div class="header-container">
      <h1 class="page-title">我的学习路径</h1>
      <div class="search-filter-container">
        <el-input
          v-model="searchQuery"
          placeholder="搜索学习路径..."
          prefix-icon="Search"
          clearable
          @clear="fetchStudyPaths"
          @keyup.enter="fetchStudyPaths"
        ></el-input>
        <el-select
          v-model="filterOption"
          placeholder="筛选方式"
          @change="fetchStudyPaths"
        >
          <el-option label="全部" value="all"></el-option>
          <el-option label="节点数最多" value="nodes_desc"></el-option>
          <el-option label="节点数最少" value="nodes_asc"></el-option>
          <el-option label="最新创建" value="time_desc"></el-option>
          <el-option label="最早创建" value="time_asc"></el-option>
        </el-select>
      </div>
    </div>

    <el-divider></el-divider>

    <el-empty
      v-if="data.length === 0 && !loading"
      description="暂无学习路径"
    ></el-empty>
    <el-skeleton
      v-else-if="loading"
      animated
      :count="3"
      variant="card"
    ></el-skeleton>

    <div class="card-container" v-else>
      <el-card
        class="knowledge-card"
        shadow="hover"
        :key="item.target_knowledge"
        v-for="item in displayedData"
      >
        <template #header>
          <div class="card-header">
            <h3>{{ item.target_knowledge }}</h3>
            <div class="time-badge">
              <el-icon class="time-icon"><Clock /></el-icon>
              <span class="create-time">{{
                formatDate(item.create_time)
              }}</span>
            </div>
          </div>
        </template>
        <div class="card-content">
          <div class="stats-container">
            <!-- 总节点数 -->
            <div class="stat-item">
              <el-icon class="stat-icon node-icon"><Link /></el-icon>
              <div class="stat-info">
                <span class="stat-label">总节点数</span>
                <span class="stat-value">{{ item.total_nodes }}</span>
              </div>
            </div>

            <!-- 目录深度 -->
            <div class="stat-item">
              <el-icon class="stat-icon depth-icon"><Menu /></el-icon>
              <div class="stat-info">
                <span class="stat-label">目录深度</span>
                <span class="stat-value">{{ item.catalog_depth }}</span>
              </div>
            </div>
          </div>
        </div>
        <template #footer>
          <div class="card-footer">
            <!-- 关键修改：添加点击事件并传递path_id -->
            <el-button
              type="primary"
              size="small"
              @click="handleViewDetail(item.path_id)"
            >
              查看详情
            </el-button>
            <el-button
              type="primary"
              size="small"
              icon="Edit"
              @click="handleDelete(item.path_id)"
            >
              删除路径
            </el-button>
          </div>
        </template>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { studyPathApi } from "@/api/study_path";
import { ref, computed, onMounted, watch } from "vue";
import { format } from "date-fns";
import { Link, Menu, Clock } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";

const router = useRouter();

const data = ref([]);
const loading = ref(false);
const searchQuery = ref("");
const filterOption = ref("all");

// 计算属性：筛选和排序
const displayedData = computed(() => {
  if (!data.value || data.value.length === 0) return [];

  let filteredData = [...data.value];

  // 搜索过滤
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filteredData = filteredData.filter((item) =>
      item.target_knowledge.toLowerCase().includes(query)
    );
  }

  // 排序
  switch (filterOption.value) {
    case "nodes_desc":
      return filteredData.sort((a, b) => b.total_nodes - a.total_nodes);
    case "nodes_asc":
      return filteredData.sort((a, b) => a.total_nodes - b.total_nodes);
    case "time_desc":
      return filteredData.sort(
        (a, b) => new Date(b.create_time) - new Date(a.create_time)
      );
    case "time_asc":
      return filteredData.sort(
        (a, b) => new Date(a.create_time) - new Date(b.create_time)
      );
    default:
      return filteredData;
  }
});

// 格式化日期
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  // 区分显示今天、昨天和更早的日期
  const date = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date >= today) {
    return `今天 ${format(date, "HH:mm")}`;
  } else if (date >= yesterday) {
    return `昨天 ${format(date, "HH:mm")}`;
  } else {
    return format(date, "MM-dd HH:mm");
  }
};

// 查看详情处理函数
const handleViewDetail = (pathId) => {
  console.log("当前路径ID:", pathId);
  router.push({
    path: "lookPath/nodeDetails", // 假设你的详情页路由
    query: { pathId: pathId }, // 通过query传递参数
  });
};

// 编辑处理函数
const handleDelete = async (pathId) => {
  try {
    const confirm = await ElMessageBox.confirm(
      "确定要删除该学习路径吗？",
      "确认删除",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
      }
    );

    if (confirm === "confirm") {
      const response = await studyPathApi.deleteStudyPath(pathId);
      if (response.success) {
        ElMessage.success("删除成功");
        fetchStudyPaths();
      } else {
        ElMessage.error("删除失败: " + (response.error || "未知错误"));
      }
    }
  } catch (error) {
    if (error !== "cancel") {
      console.error("删除失败:", error);
      ElMessage.error("删除失败");
    }
  }
};

// 数据获取
async function fetchStudyPaths() {
  loading.value = true;
  try {
    const userId = localStorage.getItem("user");
    if (!userId) {
      data.value = [];
      return;
    }

    const response = await studyPathApi.searchStudyPath(userId);

    // 解析双层嵌套的 JSON
    const parsedResponse = JSON.parse(response.data);
    const realData = JSON.parse(parsedResponse.data);

    if (response.success) {
      data.value = realData;
    } else {
      console.error("查询失败", response.error);
      data.value = [];
    }
  } catch (error) {
    console.error("解析失败:", error);
    data.value = [];
  } finally {
    loading.value = false;
  }
}

// 监听搜索和筛选
watch([searchQuery, filterOption], () => {
  clearTimeout(window.searchDebounce);
  window.searchDebounce = setTimeout(() => {
    // 仅本地筛选
  }, 300);
});

onMounted(() => {
  fetchStudyPaths();
});
</script>

<style scoped>
.common-layout {
  min-height: 93vh;
  padding: 20px;
  background-color: #f5f7fa;
}

.main-content {
  flex: 1;
  overflow-y: auto; /* 关键修改：添加垂直滚动 */
}
.header-container {
  margin-bottom: 20px;
}

.page-title {
  margin-bottom: 15px;
  color: #303133;
  font-size: 24px;
  font-weight: 600;
}

.search-filter-container {
  display: flex;
  gap: 15px;
  margin-bottom: 20px;
}

.card-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.knowledge-card {
  border-radius: 8px;
  transition: all 0.3s ease;
  border: 1px solid #ebeef5;
}

.knowledge-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
  border-color: transparent;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px dashed #f0f0f0;
  flex-wrap: wrap;
  gap: 8px;
}

.time-badge {
  display: inline-flex;
  align-items: center;
  background-color: #fff8e6;
  border: 1px solid #ffe8b3;
  border-radius: 20px;
  padding: 3px 12px;
  font-size: 12px;
  color: #e6a23c;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.time-badge:hover {
  background-color: #fff3cd;
  transform: scale(1.03);
}

.time-icon {
  font-size: 14px;
  margin-right: 5px;
}

.create-time {
  letter-spacing: 0.3px;
}

.card-content {
  padding: 15px 0;
}

.stats-container {
  display: flex;
  gap: 20px;
  padding: 10px 0;
}

.stat-item {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 12px 15px;
  background-color: #f9fafb;
  border-radius: 6px;
  transition: background-color 0.2s ease;
}

.stat-item:hover {
  background-color: #f0f2f5;
}

.stat-icon {
  font-size: 20px;
  margin-right: 12px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
}

.node-icon {
  color: #409eff;
  background-color: rgba(64, 158, 255, 0.1);
}

.depth-icon {
  color: #67c23a;
  background-color: rgba(103, 194, 58, 0.1);
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-label {
  color: #606266;
  font-size: 13px;
  margin-bottom: 4px;
}

.stat-value {
  color: #303133;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.card-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 15px;
  border-top: 1px solid #ebeef5;
}

@media (max-width: 400px) {
  .card-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .time-badge {
    align-self: flex-end;
  }
}
</style>
