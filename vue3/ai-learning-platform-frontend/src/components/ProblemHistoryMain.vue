<template>
    <el-main class="home-main">
        <div class="history-container">
            <!-- 标题栏 -->
            <div class="header-section">
                <h2 class="page-title">答题历史记录</h2>
                <div class="stats-overview">
                    <div class="stat-item">
                        <span class="stat-label">总答题数</span>
                        <span class="stat-value">{{ totalQuestions }}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">平均得分</span>
                        <span class="stat-value">{{ averageScore.toFixed(1) }}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">正确率</span>
                        <span class="stat-value">{{ successRate.toFixed(1) }}%</span>
                    </div>
                </div>
            </div>
            
            <!-- 搜索框 -->
            <div class="search-container mb-4">
                <el-input 
                    v-model="searchKeyword" 
                    placeholder="搜索知识点或记录ID" 
                    prefix-icon="Search"
                    style="width: 300px;"
                    @keyup.enter="handleSearch"
                    class="search-input"
                ></el-input>
                <el-button type="primary" @click="handleSearch" class="ml-2 search-btn">
                    <el-icon><Search /></el-icon> 搜索
                </el-button>
            </div>
            
            <!-- 表格容器 -->
            <div class="table-wrapper">
                <el-table 
                    :data="filteredHistory" 
                    border 
                    style="width: 100%"
                    :row-class-name="tableRowClassName"
                    :header-cell-style="{background: '#f5f7fa', fontWeight: 'bold'}"
                    highlight-current-row
                >
                    <el-table-column prop="record_id" label="记录ID" width="80"></el-table-column>
                    <el-table-column prop="knowledge_points" label="知识点" width="180"></el-table-column>
                    <el-table-column prop="difficulty" label="难度" width="100">
                        <template #default="scope">
                            <el-tag :type="getDifficultyTagType(scope.row.difficulty)" class="difficulty-tag">
                                {{ scope.row.difficulty }}
                            </el-tag>
                        </template>
                    </el-table-column>
                    <el-table-column prop="question_count" label="题数" width="80"></el-table-column>
                    <el-table-column prop="score" label="得分" width="80">
                        <template #default="scope">
                            <span :class="getScoreClass(scope.row.score)">{{ scope.row.score }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column prop="answer_time" label="答题时间"></el-table-column>
                    <el-table-column label="操作" width="220">
                        <template #default="scope">
                            <el-button 
                                type="primary" 
                                size="small" 
                                @click="showDetails(scope.row)"
                                class="operation-btn view-details"
                            >
                                <el-icon><View /></el-icon> 查看详情
                            </el-button>
                            <el-button 
                                type="success" 
                                size="small" 
                                @click="showAnalysis(scope.row)" 
                                class="ml-2 operation-btn view-analysis"
                            >
                                <el-icon><PieChart /></el-icon> 查看分析
                            </el-button>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <!-- 分页控件 -->
            <div class="pagination-container mt-4">
                <el-pagination
                    v-model:current-page="currentPage"
                    v-model:page-size="pageSize"
                    :page-sizes="[10, 20, 50]"
                    :total="parsedHistory.length"
                    layout="total, sizes, prev, pager, next, jumper"
                    @size-change="handleSizeChange"
                    @current-change="handleCurrentChange"
                    class="pagination"
                />
            </div>

            <!-- 详情弹窗 -->
            <el-dialog 
                v-model="dialogVisible" 
                title="答题详情" 
                width="70%"
                :before-close="handleDialogClose"
                class="detail-dialog"
            >
                <div v-if="currentRecord" class="dialog-content">
                    <div class="record-header">
                        <h3 class="record-title">知识点: {{ currentRecord.knowledge_points }}</h3>
                        <div class="record-meta">
                            <el-tag :type="getDifficultyTagType(currentRecord.difficulty)" class="meta-tag">
                                {{ currentRecord.difficulty }}
                            </el-tag>
                            <span class="meta-item">题数: {{ currentRecord.question_count }}</span>
                            <span class="meta-item">得分: <span :class="getScoreClass(currentRecord.score)">{{ currentRecord.score }}</span></span>
                            <span class="meta-item">答题时间: {{ formatTime(currentRecord.answer_time) }}</span>
                        </div>
                    </div>
                    
                    <div class="answer-details">
                        <h4 class="section-title">答题详情:</h4>
                        <div 
                            v-for="(item, index) in parsedAnswerRecords" 
                            :key="index" 
                            class="question-item"
                            :class="{ 'correct-item': item.isCorrect, 'wrong-item': !item.isCorrect }"
                        >
                            <div class="question-header">
                                <span class="question-number">第{{ index + 1 }}题</span>
                                <el-tag :type="item.isCorrect ? 'success' : 'danger'" class="result-tag">
                                    {{ item.isCorrect ? '正确' : '错误' }}
                                </el-tag>
                            </div>
                            <p class="question-content"><strong>题目:</strong> {{ item.question }}</p>
                            <p><strong>题型:</strong> {{ formatType(item.type) }}</p>
                            <div class="answer-group">
                                <p><strong>你的答案:</strong> <span class="user-answer">{{ formatAnswer(item.userAnswer) }}</span></p>
                                <p><strong>正确答案:</strong> <span class="correct-answer">{{ formatAnswer(item.correctAnswer) }}</span></p>
                            </div>
                            <div v-if="item.explanation" class="explanation-section">
                                <strong>解析:</strong>
                                <p class="explanation-content">{{ item.explanation }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </el-dialog>

            <!-- AI分析弹窗 -->
            <el-dialog 
                v-model="analysisVisible" 
                title="AI学习分析报告" 
                width="70%"
                :before-close="handleAnalysisClose"
                class="analysis-dialog"
            >
                <div class="analysis-content">
                    <!-- 加载动画容器 -->
                    <div v-if="store.isAnalyzing" class="loading-container">
                        <el-icon class="spinner"><Loading /></el-icon>
                        <p class="loading-text">正在生成分析报告，请稍候...</p>
                    </div>
                    
                    <div v-else>
                        <div v-if="store.analysisResult" v-html="renderedAnalysis" class="markdown-body report-content"></div>
                        <div v-else class="no-analysis">
                            <div class="empty-state">
                                <el-icon class="empty-icon"><PieChart /></el-icon>
                                <p class="empty-text">暂无分析数据</p>
                                <p class="empty-desc">点击下方按钮生成AI分析报告，获取个性化学习建议</p>
                                <el-button 
                                    type="primary" 
                                    @click="generateAnalysis"
                                    class="generate-btn"
                                    :disabled="!currentAnalysisRecord"
                                >
                                    生成AI分析报告
                                </el-button>
                            </div>
                        </div>
                    </div>
                </div>
                
                <template #footer>
                    <el-button @click="analysisVisible = false" class="dialog-btn cancel-btn">关闭</el-button>
                    <el-button 
                        type="primary" 
                        @click="downloadAnalysis"
                        :disabled="!store.analysisResult"
                        class="dialog-btn download-btn"
                    >
                        <el-icon><Download /></el-icon> 导出分析报告
                    </el-button>
                </template>
            </el-dialog>
        </div>
    </el-main>
</template>

<script setup>
import { studyPathStore } from '@/store/studyPath';
import { ref, onMounted, computed } from 'vue';
import { ElMessage } from 'element-plus';
import MarkdownIt from 'markdown-it';


const md = new MarkdownIt();
const store = studyPathStore();
const data = ref('');
const parsedHistory = ref([]);
const dialogVisible = ref(false);
const currentRecord = ref(null);
const parsedAnswerRecords = ref([]);
const analysisVisible = ref(false);
const currentAnalysisRecord = ref(null);
const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = ref(10);

// 统计数据计算
const totalQuestions = computed(() => {
    return parsedHistory.value.reduce((total, item) => total + (item.question_count || 0), 0);
});

const averageScore = computed(() => {
    if (parsedHistory.value.length === 0) return 0;
    const total = parsedHistory.value.reduce((sum, item) => sum + (item.score || 0), 0);
    return total / parsedHistory.value.length;
});

const successRate = computed(() => {
    let correct = 0;
    let total = 0;
    
    parsedHistory.value.forEach(record => {
        try {
            const answers = JSON.parse(`[${record.answer_record}]`);
            answers.forEach(answer => {
                total++;
                if (answer.isCorrect) correct++;
            });
        } catch (e) {
            // 解析错误时不统计
        }
    });
    
    return total > 0 ? (correct / total) * 100 : 0;
});

// 格式化时间
const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
};

// 格式化题型
const formatType = (type) => {
    const typeMap = {
        'single': '单选题',
        'multiple': '多选题',
        'judge': '判断题'
    };
    return typeMap[type] || type;
};

// 格式化答案
const formatAnswer = (answer) => {
    if (!answer) return '';
    
    let processedAnswer = Array.isArray(answer) ? answer.join('、') : answer;
    
    processedAnswer = processedAnswer.replace(/u003c/g, '<').replace(/u003e/g, '>');
    
    return processedAnswer;
};

// 获取难度标签类型
const getDifficultyTagType = (difficulty) => {
    const typeMap = {
        '简单': 'success',
        '中等': 'warning',
        '困难': 'danger'
    };
    return typeMap[difficulty] || 'info';
};

// 获取分数样式
const getScoreClass = (score) => {
    if (score >= 90) return 'score-excellent';
    if (score >= 70) return 'score-good';
    if (score >= 60) return 'score-pass';
    return 'score-fail';
};

// 表格行样式
const tableRowClassName = ({ row, rowIndex }) => {
    return rowIndex % 2 === 0 ? 'table-row-even' : 'table-row-odd';
};

// 查看详情
const showDetails = (record) => {
    currentRecord.value = record;
    try {
        parsedAnswerRecords.value = JSON.parse(`[${record.answer_record}]`);
    } catch (e) {
        console.error('解析答题记录失败:', e);
        parsedAnswerRecords.value = [];
        ElMessage.error('解析答题记录失败');
    }
    dialogVisible.value = true;
};

// 关闭详情弹窗
const handleDialogClose = () => {
    dialogVisible.value = false;
    // 重置详情数据，释放内存
    currentRecord.value = null;
    parsedAnswerRecords.value = [];
};

// 查看分析
const showAnalysis = (record) => {
    currentAnalysisRecord.value = record;
    analysisVisible.value = true;
    store.analysisResult = '';
};

// 关闭分析弹窗
const handleAnalysisClose = () => {
    analysisVisible.value = false;
    currentAnalysisRecord.value = null;
    store.analysisResult = '';
};

// 生成分析报告
const generateAnalysis = async () => {
    if (!currentAnalysisRecord.value) return;
    
    try {
        await store.getProblemAnalysis(currentAnalysisRecord.value.record_id);
    } catch (error) {
        console.error('生成分析报告失败:', error);
        ElMessage.error('生成分析报告失败，请重试');
    }
};

// 下载分析报告
const downloadAnalysis = () => {
    if (!store.analysisResult) return;
    
    try {
        // 下载前先转换为HTML
        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>答题分析报告</title>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; padding: 20px; max-width: 800px; margin: 0 auto; }
                    h1 { color: #1a1a1a; border-bottom: 1px solid #eaecef; padding-bottom: 0.3em; }
                    h2 { color: #1a1a1a; border-bottom: 1px solid #eaecef; padding-bottom: 0.3em; }
                    h3 { color: #1a1a1a; }
                    p { margin-bottom: 1em; }
                </style>
            </head>
            <body>
                <h1>答题分析报告 #${currentAnalysisRecord.value.record_id}</h1>
                <p>生成时间: ${new Date().toLocaleString()}</p>
                <hr>
                ${renderedAnalysis.value}
            </body>
            </html>
        `;
        
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `答题分析报告_${currentAnalysisRecord.value.record_id}_${new Date().getTime()}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        ElMessage.success('分析报告导出成功');
    } catch (error) {
        console.error('导出分析报告失败:', error);
        ElMessage.error('导出分析报告失败');
    }
};

// 搜索处理
const handleSearch = () => {
    currentPage.value = 1;
};

// 分页大小改变
const handleSizeChange = (val) => {
    pageSize.value = val;
};

// 页码改变
const handleCurrentChange = (val) => {
    currentPage.value = val;
};

// 过滤历史记录（搜索+分页）
const filteredHistory = computed(() => {
    let result = [...parsedHistory.value];
    
    if (searchKeyword.value) {
        const keyword = searchKeyword.value.toLowerCase();
        result = result.filter(item => 
            (item.record_id?.toString().toLowerCase().includes(keyword)) || 
            (item.knowledge_points?.toLowerCase().includes(keyword))
        );
    }
    
    const startIndex = (currentPage.value - 1) * pageSize.value;
    return result.slice(startIndex, startIndex + pageSize.value);
});

// Markdown渲染
const renderedAnalysis = computed(() => {
    return store.analysisResult ? md.render(store.analysisResult) : '';
});

onMounted(async () => {
    await store.searchProblem();
    data.value = store.problemHistory;
    
    try {
        if (typeof data.value === 'string') {
            const parsedData = JSON.parse(data.value);
            parsedHistory.value = parsedData.data ? JSON.parse(parsedData.data) : [];
        } else if (data.value?.data) {
            parsedHistory.value = JSON.parse(data.value.data);
        }
    } catch (e) {
        console.error('解析历史记录失败:', e);
        parsedHistory.value = [];
        ElMessage.error('解析历史记录失败');
    }
});
</script>

<style scoped>
.home-main {
  width: 100%;
  background-color: #f0f2f5;
  padding: 24px;
  height: 100vh;
  box-sizing: border-box;
  overflow-y: auto;
}

.history-container {
  background: #fff;
  padding: 24px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

/* 标题和统计区域 */
.header-section {
  margin-bottom: 24px;
}

.page-title {
  margin: 0 0 16px 0;
  color: #1f2329;
  font-size: 20px;
  font-weight: 600;
}

.stats-overview {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.stat-item {
  background: #f7f8fa;
  border-radius: 8px;
  padding: 16px;
  flex: 1;
  min-width: 120px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  transition: transform 0.2s, box-shadow 0.2s;
}

.stat-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08);
}

.stat-label {
  display: block;
  color: #6b7280;
  font-size: 14px;
  margin-bottom: 4px;
}

.stat-value {
  display: block;
  color: #1f2329;
  font-size: 20px;
  font-weight: 600;
}

/* 搜索区域 */
.search-container {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.search-input {
  transition: all 0.3s;
}

.search-input:focus {
  box-shadow: 0 0 0 2px rgba(5, 145, 255, 0.1);
}

.search-btn {
  transition: all 0.2s;
}

.search-btn:hover {
  transform: translateY(-1px);
}

/* 表格样式 */
.table-wrapper {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #ebeef5;
}

.el-table {
  border-radius: 8px 8px 0 0;
}

.el-table th {
  background-color: #f5f7fa !important;
  color: #4e5969;
  font-weight: 500;
  height: 48px;
}

.el-table tr {
  height: 52px;
}

.table-row-even {
  background-color: #fff;
}

.table-row-odd {
  background-color: #fafafa;
}

.el-table td {
  transition: background-color 0.2s;
}

.el-table tr:hover td {
  background-color: #f5f8ff !important;
}

.difficulty-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

/* 操作按钮 */
.operation-btn {
  transition: all 0.2s;
  padding: 4px 10px;
}

.operation-btn:hover {
  transform: translateY(-1px);
}

.view-details {
  background-color: #e8f3ff;
  color: #165dff;
  border-color: #d1eaff;
}

.view-details:hover {
  background-color: #d1eaff;
}

.view-analysis {
  background-color: #e6f7ee;
  color: #00b42a;
  border-color: #b7ebc5;
}

.view-analysis:hover {
  background-color: #b7ebc5;
}

/* 分页样式 */
.pagination-container {
  text-align: right;
  margin-top: 16px;
}

.pagination {
  user-select: none;
}

/* 弹窗样式 */
.detail-dialog .el-dialog__header,
.analysis-dialog .el-dialog__header {
  border-bottom: 1px solid #f2f3f5;
  padding: 16px 20px;
}

.detail-dialog .el-dialog__title,
.analysis-dialog .el-dialog__title {
  font-size: 18px;
  font-weight: 600;
  color: #1f2329;
}

.detail-dialog .el-dialog__body,
.analysis-dialog .el-dialog__body {
  padding: 20px;
}

.dialog-content {
  color: #4e5969;
}

.record-header {
  margin-bottom: 20px;
}

.record-title {
  margin: 0 0 12px 0;
  color: #1f2329;
  font-size: 16px;
  font-weight: 500;
}

.record-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  font-size: 14px;
}

.meta-tag {
  padding: 2px 8px;
}

.meta-item {
  color: #6b7280;
}

.section-title {
  margin: 0 0 16px 0;
  color: #1f2329;
  font-size: 16px;
  font-weight: 500;
  padding-bottom: 4px;
  border-bottom: 1px solid #f2f3f5;
}

/* 答题详情样式 */
.answer-details {
  margin-top: 20px;
}

.question-item {
  margin-bottom: 20px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #f2f3f5;
  transition: all 0.2s;
}

.question-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.correct-item {
  border-color: #e6f7ee;
  background-color: #f6ffed;
}

.wrong-item {
  border-color: #fff2f0;
  background-color: #fff1f0;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.question-number {
  font-weight: 500;
  color: #1f2329;
}

.result-tag {
  font-size: 12px;
  padding: 2px 8px;
}

.question-content {
  margin: 0 0 12px 0;
  line-height: 1.6;
}

.answer-group {
  margin: 8px 0;
}

.user-answer {
  color: #4e5969;
}

.correct-answer {
  color: #00b42a;
  font-weight: 500;
}

.explanation-section {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #e5e7eb;
}

.explanation-content {
  margin: 4px 0 0 0;
  color: #6b7280;
  font-size: 14px;
  line-height: 1.6;
}

/* 分析弹窗样式 */
.analysis-content {
  max-height: 500px;
  overflow-y: auto;
  padding: 10px;
}

.report-content {
  color: #4e5969;
  line-height: 1.8;
}

.report-content h2 {
  color: #1f2329;
  margin: 24px 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid #e5e7eb;
}

.report-content h3 {
  color: #1f2329;
  margin: 20px 0 12px 0;
}

.report-content p {
  margin: 0 0 16px 0;
}

/* 空状态样式 */
.no-analysis {
  padding: 40px 20px;
}

.empty-state {
  text-align: center;
  padding: 30px 0;
  color: #6b7280;
}

.empty-icon {
  font-size: 48px;
  color: #c9cdD4;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 16px;
  margin: 0 0 8px 0;
  color: #4e5969;
}

.empty-desc {
  font-size: 14px;
  margin: 0 0 24px 0;
  color: #86909c;
  max-width: 400px;
  margin-left: auto;
  margin-right: auto;
}

.generate-btn {
  padding: 8px 24px;
}

/* 加载样式 */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
}

.spinner {
  margin-bottom: 20px;
  color: #165dff;
}

.loading-text {
  font-size: 16px;
  color: #606266;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { opacity: 0.7; }
  50% { opacity: 1; }
  100% { opacity: 0.7; }
}

/* 弹窗按钮样式 */
.dialog-btn {
  padding: 6px 16px;
  transition: all 0.2s;
}

.dialog-btn:hover {
  transform: translateY(-1px);
}

.cancel-btn {
  margin-right: 8px;
}

.download-btn {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 分数样式 */
.score-excellent {
  color: #00b42a;
  font-weight: bold;
}

.score-good {
  color: #165dff;
  font-weight: bold;
}

.score-pass {
  color: #ff7d00;
  font-weight: bold;
}

.score-fail {
  color: #f53f3f;
  font-weight: bold;
}

/* 间距工具类 */
.mb-4 {
  margin-bottom: 16px;
}

.ml-2 {
  margin-left: 8px;
}

.mt-2 {
  margin-top: 8px;
}

.mt-4 {
  margin-top: 16px;
}

/* Markdown样式 */
.markdown-body {
  box-sizing: border-box;
  min-width: 200px;
  max-width: 980px;
  margin: 0 auto;
  padding: 20px;
}

@media (max-width: 767px) {
  .home-main {
    padding: 12px;
  }
  
  .history-container {
    padding: 16px;
  }
  
  .stats-overview {
    flex-direction: column;
  }
  
  .stat-item {
    width: 100%;
  }
  
  .search-input {
    width: 100% !important;
  }
  
  .search-container {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  
  .search-btn {
    width: 100%;
    margin-left: 0 !important;
  }
  
  .markdown-body {
    padding: 15px;
  }
  
  .detail-dialog,
  .analysis-dialog {
    width: 95% !important;
  }
}
@keyframes rotating {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.spinner {
  animation: rotating 2s linear infinite;
  font-size: 50px;
  color: #409EFF;
  margin-bottom: 20px;
}
</style>
