<template>
    <el-main class="problem-main">
        <div class="container">
            <!-- 标题与控制区 -->
            <div class="header-section">
                <div class="title-bar">
                    <h1 class="page-title">AI 习题生成</h1>
                    <el-button 
                        type="info" 
                        @click="goToRecord"
                        class="record-btn"
                    >
                        <el-icon><Clock /></el-icon>
                        做题记录
                    </el-button>
                </div>
                <div class="control-panel">
                    <el-button 
                        type="primary" 
                        @click="store.createProblem"
                        :loading="store.isGenerating"
                        class="generate-btn"
                    >
                        <el-icon v-if="!store.isGenerating"><Icons.Refresh /></el-icon>
                        生成新习题
                    </el-button>
                    
                    <el-select
                        v-model="store.difficulty"
                        placeholder="难度"
                        class="difficulty-select"
                        @change="store.updateDifficulty"
                    >
                        <el-option label="简单" value="简单"></el-option>
                        <el-option label="中等" value="中等"></el-option>
                        <el-option label="困难" value="困难"></el-option>
                    </el-select>
                    
                    <el-select
                        v-model="store.problemCount"
                        placeholder="题数"
                        class="count-select"
                        @change="store.updateProblemCount"
                    >
                        <el-option label="5题" value="5"></el-option>
                        <el-option label="10题" value="10"></el-option>
                        <el-option label="15题" value="15"></el-option>
                        <el-option label="20题" value="20"></el-option>
                    </el-select>
                    
                    <el-select
                        v-model="store.problemType"
                        placeholder="题型"
                        class="type-select"
                        @change="store.updateProblemType"
                    >
                        <el-option label="单选题" value="单选题"></el-option>
                        <el-option label="多选题" value="多选题"></el-option>
                        <el-option label="判断题" value="判断题"></el-option>
                        <el-option label="混合题型" value="混合题型"></el-option>
                    </el-select>
                </div>
            </div>
            
            <!-- 知识点输入 -->
            <el-card class="topic-card">
                <el-input
                    v-model="store.topic"
                    placeholder="输入知识点（例如：Element plus的树组件）"
                    class="topic-input"
                    :prefix-icon="Icons.Book"
                    clearable
                />
            </el-card>
            
            <!-- 生成状态提示 -->
            <div v-if="store.isGenerating" class="generating-state">
                <el-card class="generating-card">
                    <div class="generating-content" v-loading="store.isGenerating"
                        element-loading-text="AI正在生成习题，请稍候..."
                        element-loading-background="rgba(255, 255, 255, 0.8)">
                        <div class="loading-animation">
                            <div class="pulse-dot"></div>
                        </div>
                    </div>
                </el-card>
            </div>
            
            <!-- 习题区域 -->
            <div v-else-if="store.problems.length > 0" class="problems-container">
                <!-- 进度条 -->
                <div class="progress-section">
                    <div class="progress-info">
                        <span>进度：{{ store.currentIndex + 1 }}/{{ store.problems.length }}</span>
                        <span class="completed-count" v-if="store.completedCount > 0">
                            已完成：{{ store.completedCount }}题
                        </span>
                    </div>
                    <el-progress
                        :percentage="((store.currentIndex + 1) / store.problems.length) * 100"
                        :stroke-width="6"
                        stroke-linecap="round"
                        class="progress-bar"
                    />
                </div>
                
                <!-- 题目卡片 -->
                <el-card class="problem-card">
                    <div class="problem-content">
                        <div class="problem-header">
                            <span class="problem-number">{{ store.currentIndex + 1 }}.</span>
                            <span class="problem-type">
                                {{ 
                                    store.currentProblem.type === 'single' ? '单选题' : 
                                    store.currentProblem.type === 'multiple' ? '多选题' : '判断题' 
                                }}
                            </span>
                        </div>
                        
                        <div class="problem-question">
                            {{ store.currentProblem.question }}
                        </div>
                        
                        <!-- 选项区域 -->
                        <div class="options-container">
                            <!-- 单选题 -->
                            <el-radio-group
                                v-model="store.tempAnswer"
                                class="options-list"
                                v-if="store.currentProblem.type === 'single'"
                                :disabled="store.isSubmitted"
                            >
                                <el-radio
                                    v-for="(option, idx) in store.currentProblem.options"
                                    :key="idx"
                                    :value="option"
                                    class="option-item"
                                >
                                    {{ option }}
                                </el-radio>
                            </el-radio-group>
                            
                            <!-- 多选题 -->
                            <el-checkbox-group
                                v-model="store.tempAnswer"
                                class="options-list"
                                v-if="store.currentProblem.type === 'multiple'"
                                :disabled="store.isSubmitted"
                            >
                                <el-checkbox
                                    v-for="(option, idx) in store.currentProblem.options"
                                    :key="idx"
                                    :value="option"
                                    class="option-item"
                                >
                                    {{ option }}
                                </el-checkbox>
                            </el-checkbox-group>
                            
                            <!-- 判断题 -->
                            <el-radio-group
                                v-model="store.tempAnswer"
                                class="options-list judge-options"
                                v-if="store.currentProblem.type === 'judge'"
                                :disabled="store.isSubmitted"
                            >
                                <el-radio
                                    v-for="(option, idx) in store.currentProblem.options"
                                    :key="idx"
                                    :value="option"
                                    class="option-item judge-option"
                                >
                                    {{ option }}
                                </el-radio>
                            </el-radio-group>
                        </div>
                        
                        <!-- 答案解析 (已提交时显示) -->
                        <div v-if="store.isSubmitted" class="answer-explanation">
                            <el-divider content-position="left">答案解析</el-divider>
                            
                            <div class="correct-answer">
                                <span class="label">正确答案：</span>
                                <span class="content">
                                    {{ Array.isArray(store.currentProblem.correctAnswer) 
                                        ? store.currentProblem.correctAnswer.join('，') 
                                        : store.currentProblem.correctAnswer 
                                    }}
                                </span>
                            </div>
                            
                            <div class="user-answer" :class="{ correct: store.isCorrect, wrong: !store.isCorrect }">
                                <span class="label">你的答案：</span>
                                <span class="content">
                                    {{ store.userAnswer ? (Array.isArray(store.userAnswer) ? store.userAnswer.join('，') : store.userAnswer) : '未作答' }}
                                </span>
                                <span class="result-tag">{{ store.isCorrect ? '正确' : '错误' }}</span>
                            </div>
                            
                            <div class="explanation-text">
                                <span class="label">解析：</span>
                                <span class="content">{{ store.currentProblem.explanation }}</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 操作按钮 -->
                    <div class="problem-actions">
                        <el-button
                            @click="store.prevProblem"
                            :disabled="store.currentIndex === 0"
                            class="action-btn prev-btn"
                        >
                            <el-icon><Icons.ArrowLeft /></el-icon>
                            上一题
                        </el-button>
                        
                        <template v-if="!store.isSubmitted">
                            <el-button
                                type="primary"
                                @click="store.submitAnswer"
                                :disabled="!store.isAnswerValid"
                                class="action-btn submit-btn"
                            >
                                <el-icon><Icons.Check /></el-icon>
                                提交答案
                            </el-button>
                        </template>
                        
                        <template v-if="store.isSubmitted">
                            <el-button
                                type="success"
                                @click="store.nextProblem"
                                :disabled="store.currentIndex === store.problems.length - 1"
                                class="action-btn next-btn"
                            >
                                下一题
                                <el-icon><Icons.ArrowRight /></el-icon>
                            </el-button>
                            
                            <el-button
                                v-if="store.currentIndex === store.problems.length - 1"
                                type="info"
                                @click="hideShow"
                                class="action-btn result-btn"
                            >
                                <el-icon><Icons.PieChart /></el-icon>
                                查看结果
                            </el-button>
                        </template>
                    </div>
                </el-card>
            </div>
            
            <!-- 初始状态 -->
            <div v-else class="empty-state">
                <el-empty
                    description="请输入知识点并生成习题"
                    class="empty-component"
                >
                    <template #image>
                        <el-icon class="empty-icon"><Icons.Document /></el-icon>
                    </template>
                </el-empty>
            </div>
        </div>
        
        <!-- 结果弹窗 -->
        <el-dialog
            title="答题结果"
            v-model="store.showResultDialog"
            width="60%"
            :close-on-click-modal="false"
        >
            <div class="result-stats">
                <div class="stat-item total">
                    <div class="stat-value">{{ store.problems.length }}</div>
                    <div class="stat-label">总题数</div>
                </div>
                <div class="stat-item correct">
                    <div class="stat-value">{{ store.correctCount }}</div>
                    <div class="stat-label">做对</div>
                </div>
                <div class="stat-item wrong">
                    <div class="stat-value">{{ store.wrongCount }}</div>
                    <div class="stat-label">做错</div>
                </div>
                <div class="stat-item score">
                    <div class="stat-value">{{ store.score }}分</div>
                    <div class="stat-label">得分</div>
                </div>
            </div>
            
            <el-divider />
            
            <div class="result-analysis">
                <h3 class="analysis-title">
                    <el-icon><Icons.Chart /></el-icon>
                    学习分析
                </h3>
                <p class="analysis-text">
                    {{ store.getAnalysisText() }}
                </p>
            </div>
            
            <template #footer>
                <el-button @click="store.restartPractice">重新练习</el-button>
                <el-button type="primary" @click="store.showResultDialog = false">关闭</el-button>
            </template>
        </el-dialog>
    </el-main>
</template>

<script setup>
import { studyPathStore } from '@/store/studyPath'; // 导入Pinia store
import * as Icons from '@element-plus/icons-vue';

import {Clock} from '@element-plus/icons-vue';

import { useRouter } from 'vue-router';

// 实例化store
const store = studyPathStore();
const router = useRouter();
// 新增：隐藏/显示结果弹窗
async function hideShow() {
  store.showResultDialog = true;
  await store.saveAnswerHistory();
}

function goToRecord() {
  // 假设做题记录页面路由为 '/record'，根据实际路由修改
  router.push('/problemHistory');
  
}
</script>

<style scoped>
.container {
  max-width: 1000px;
  margin: 0 auto;
  padding: 0 20px;
}

.header-section {
  margin-bottom: 30px;
}

.title-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.record-btn {
  padding: 8px 16px;
}

.page-title {
  font-size: 2rem;
  font-weight: 700;
  margin-bottom: 20px;
  text-align: center;
  text-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.control-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  align-items: center;
}

.generate-btn {
  padding: 10px 24px;
}

.difficulty-select, .count-select, .type-select {
  width: 140px;
}

.topic-card {
  background-color: rgba(255, 255, 255, 0.9);
  border-radius: 8px;
  margin-bottom: 30px;
  border: none;
}

.topic-input {
  width: 100%;
  font-size: 1rem;
}

.generating-state {
  margin-top: 50px;
}

.generating-card {
  background-color: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  border: none;
}

.generating-content {
  padding: 60px 20px;
  text-align: center;
}

.loading-animation {
  margin-top: 20px;
}

.pulse-dot {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: #2196f3;
  margin: 0 auto;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 15px rgba(33, 150, 243, 0);
  }
  100% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(33, 150, 243, 0);
  }
}

.progress-section {
  margin-bottom: 20px;
  color: #fff;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-weight: 500;
}

.progress-bar {
  background-color: rgba(255, 255, 255, 0.2);
}

.problems-container {
  margin-top: 20px;
}

.problem-card {
  background-color: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  border: none;
  overflow: hidden;
  margin-bottom: 30px;
}

.problem-content {
  padding: 30px;
}

.problem-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 15px;
  align-items: center;
}

.problem-number {
  font-weight: bold;
  color: #2196f3;
  font-size: 1.1rem;
}

.problem-type {
  background-color: rgba(33, 150, 243, 0.1);
  color: #2196f3;
  padding: 3px 10px;
  border-radius: 12px;
  font-size: 0.85rem;
}

.problem-question {
  font-size: 1.1rem;
  color: #333;
  margin-bottom: 25px;
  line-height: 1.6;
}

.options-container {
  margin-bottom: 20px;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  /* 关键：让选项靠左对齐 */
  align-items: flex-start; 
}

.option-item {
  padding: 12px 15px;
  border-radius: 8px;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  /* 重置 margin，确保排列整齐 */
  margin: 0; 
  width: 100%; 
  box-sizing: border-box; 
}

.option-item:hover {
  background-color: #f5f7fa;
}

.option-item .el-radio,
.option-item .el-checkbox {
  margin-right: 10px !important; 
}

.judge-options {
  flex-direction: row;
  gap: 20px;
}

.judge-option {
  flex: 1;
  justify-content: center;
}

.answer-explanation {
  margin-top: 25px;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.correct-answer, .user-answer, .explanation-text {
  margin-bottom: 15px;
  line-height: 1.6;
}

.label {
  font-weight: 600;
  color: #333;
  margin-right: 8px;
}

.content {
  color: #555;
}

.user-answer.correct .content {
  color: #4caf50;
}

.user-answer.wrong .content {
  color: #f44336;
}

.result-tag {
  margin-left: 10px;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.85rem;
  font-weight: 500;
}

.user-answer.correct .result-tag {
  background-color: rgba(76, 175, 80, 0.1);
  color: #4caf50;
}

.user-answer.wrong .result-tag {
  background-color: rgba(244, 67, 54, 0.1);
  color: #f44336;
}

.problem-actions {
  display: flex;
  justify-content: space-between;
  padding: 15px 30px;
  background-color: #f9fafb;
  border-top: 1px solid #f1f5f9;
}

.action-btn {
  padding: 8px 20px;
}

.prev-btn {
  order: 1;
}

.submit-btn {
  order: 2;
}

.next-btn {
  order: 2;
}

.result-btn {
  order: 3;
  margin-left: 10px;
}

.empty-state {
  margin-top: 80px;
  text-align: center;
}

.empty-component {
  --el-empty-description-color: rgba(255, 255, 255, 0.8);
}

.empty-icon {
  font-size: 80px;
  color: rgba(255, 255, 255, 0.6);
}

.result-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 25px;
  justify-content: center;
}

.stat-item {
  background-color: #f5f7fa;
  padding: 20px;
  border-radius: 10px;
  text-align: center;
  min-width: 120px;
  flex: 1;
  max-width: 200px;
}

.stat-item.total {
  background-color: rgba(33, 150, 243, 0.1);
}

.stat-item.correct {
  background-color: rgba(76, 175, 80, 0.1);
}

.stat-item.wrong {
  background-color: rgba(244, 67, 54, 0.1);
}

.stat-item.score {
  background-color: rgba(156, 39, 176, 0.1);
}

.stat-value {
  font-size: 2.2rem;
  font-weight: bold;
  margin-bottom: 5px;
  color: #333;
}

.stat-item.correct .stat-value {
  color: #4caf50;
}

.stat-item.wrong .stat-value {
  color: #f44336;
}

.stat-item.score .stat-value {
  color: #9c27b0;
}

.stat-item.total .stat-value {
  color: #2196f3;
}

.stat-label {
  color: #666;
  font-size: 0.9rem;
}

.result-analysis {
  margin-top: 15px;
}

.analysis-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 15px;
  color: #333;
  font-size: 1.1rem;
}

.analysis-text {
  line-height: 1.7;
  color: #555;
  background-color: #f8fafc;
  padding: 15px;
  border-radius: 8px;
}

@media (max-width: 768px) {
  .control-panel {
    flex-direction: column;
    align-items: stretch;
  }
  
  .difficulty-select, .count-select, .type-select {
    width: 100%;
  }
  
  .problem-actions {
    flex-wrap: wrap;
    gap: 10px;
  }
  
  .action-btn {
    flex: 1;
    min-width: 120px;
  }
  
  .judge-options {
    flex-direction: column;
  }
}
</style>