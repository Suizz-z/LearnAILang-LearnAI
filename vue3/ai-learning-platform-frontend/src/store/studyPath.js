import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { studyPathApi } from "@/api/study_path";
import { ElMessage } from "element-plus";

export const studyPathStore = defineStore("studyPath", () => {
  // 原有学习路径相关状态
  const pathID = ref(null);
  const knowledge = ref(null);
  const catalogData = ref(null);
  const error = ref(null);

  // 新增：AI习题生成相关配置参数
  const topic = ref(""); // 知识点
  const difficulty = ref("简单"); // 难度（简单/中等/困难）
  const problemCount = ref("5"); // 题数（5/10/15/20）
  const problemType = ref("混合题型"); // 题型（单选/多选/判断/混合）

  // 新增：习题生成与答题状态管理
  const isGenerating = ref(false); // 是否正在生成习题
  const problems = ref([]); // 生成的习题列表
  const currentIndex = ref(0); // 当前题目索引
  const userAnswers = ref({}); // 存储所有题目的用户答案（{索引: 答案}）
  const submitted = ref({}); // 存储所有题目的提交状态（{索引: 是否提交}）
  const tempAnswer = ref(""); // 临时存储当前未提交的答案
  const showResultDialog = ref(false); // 是否显示结果弹窗
  const answerHistory = ref([]); // 存储所有题目的答题记录
  const problemHistory = ref([]); // 存储所有题目的答题记录
  const analysisResult = ref(""); // 存储AI分析结果
  const isAnalyzing = ref(false); // 分析加载状态

  // 初始化：从localStorage读取pathID
  const storePathId = localStorage.getItem("pathID");
  if (storePathId) {
    pathID.value = JSON.parse(storePathId);
  }

  // 新增：计算属性 - 当前题目
  const currentProblem = computed(() => {
    return problems.value[currentIndex.value] || {};
  });

  // 新增：计算属性 - 当前用户答案（已提交的）
  const userAnswer = computed({
    get() {
      // 根据当前题目类型返回对应格式的答案
      const answer = userAnswers.value[currentIndex.value];
      if (currentProblem.value.type === "multiple") {
        return answer ? [...answer] : [];
      }
      return answer || "";
    },
    set(val) {
      userAnswers.value[currentIndex.value] = val;
    },
  });

  // 新增：计算属性 - 当前题目是否已提交
  const isSubmitted = computed(() => {
    return submitted.value.hasOwnProperty(currentIndex.value);
  });

  // 新增：计算属性 - 临时答案是否有效（非空）
  const isAnswerValid = computed(() => {
    if (currentProblem.value.type === "multiple") {
      return Array.isArray(tempAnswer.value) && tempAnswer.value.length > 0;
    }
    return !!tempAnswer.value;
  });

  // 新增：计算属性 - 当前答案是否正确
  const isCorrect = computed(() => {
    if (!isSubmitted.value || !currentProblem.value.correctAnswer) return false;

    const correctAnswer = currentProblem.value.correctAnswer;
    const answer = userAnswers.value[currentIndex.value];

    // 处理单选/判断题
    if (
      currentProblem.value.type === "single" ||
      currentProblem.value.type === "judge"
    ) {
      return answer === correctAnswer;
    }

    // 处理多选题（不考虑顺序）
    if (currentProblem.value.type === "multiple") {
      if (!Array.isArray(answer) || answer.length !== correctAnswer.length) {
        return false;
      }
      return answer.every((item) => correctAnswer.includes(item));
    }

    return false;
  });

  // 新增：计算属性 - 已完成题目数量（已提交的）
  const completedCount = computed(() => {
    return Object.keys(submitted.value).length;
  });

  // 新增：计算属性 - 统计数据（正确/错误/得分）
  const correctCount = computed(() => {
    let count = 0;
    Object.keys(submitted.value).forEach((index) => {
      const problem = problems.value[index];
      const answer = userAnswers.value[index];
      const correctAnswer = problem.correctAnswer;

      if (problem.type === "single" || problem.type === "judge") {
        if (answer === correctAnswer) count++;
      } else if (problem.type === "multiple") {
        if (
          answer.length === correctAnswer.length &&
          answer.every((item) => correctAnswer.includes(item))
        ) {
          count++;
        }
      }
    });
    return count;
  });

  const wrongCount = computed(() => {
    return completedCount.value - correctCount.value;
  });

  const score = computed(() => {
    if (problems.value.length === 0) return 0;
    return Math.round((correctCount.value / problems.value.length) * 100);
  });

  //创建学习路径
  async function createStudyPath(target_knowledge, user_id) {
    try {
      const res = await studyPathApi.createStudyPath(target_knowledge, user_id);

      if (!res?.success) {
        const message = res?.error || "创建学习路径失败";
        error.value = message;
        throw new Error(message);
      }

      // 解析JSON数据
      const parsedData =
        typeof res.data === "string" ? JSON.parse(res.data) : res.data;

      if (!parsedData || typeof parsedData !== "object") {
        throw new Error("学习路径数据解析失败");
      }

      pathID.value =
        parsedData.key0 ??
        parsedData.pathID ??
        parsedData.pathId ??
        parsedData.id ??
        null;
      catalogData.value =
        parsedData.data ??
        parsedData.catalogData ??
        parsedData.catalogs ??
        null;
      knowledge.value = target_knowledge;

      if (!pathID.value) {
        throw new Error("路径ID未返回");
      }

      // 存储到localStorage
      localStorage.setItem("pathID", JSON.stringify(pathID.value));

      return { success: true };
    } catch (err) {
      error.value = err.message || "创建学习路径失败";
      if (import.meta?.env?.DEV) {
        console.error("创建学习路径错误:", err);
      }
      throw err;
    }
  }

  // 新增：生成习题
  async function createProblem() {
    if (!topic.value.trim()) {
      ElMessage.warning("请输入知识点");
      return;
    }

    isGenerating.value = true;
    problems.value = [];
    currentIndex.value = 0;
    userAnswers.value = {};
    submitted.value = {};
    tempAnswer.value = "";
    showResultDialog.value = false;
    answerHistory.value = []; // 重置答题记录

    try {
      const res = await studyPathApi.createProblem(
        topic.value,
        problemType.value,
        difficulty.value,
        problemCount.value
      );

      if (res.success) {
        // 解析API返回的嵌套JSON
        const result = JSON.parse(res.data);
        const resData = JSON.parse(result.output);

        // 格式化题目数据（映射正确答案为选项文本）

        const formattedProblems = resData.map((problem) => {
          let correctAnswer;

          switch (problem.type) {
            case "single":
              // 单选题answer直接是选项文本，直接赋值
              correctAnswer = problem.answer;
              break;
            case "multiple":
              // 多选题answer是选项文本数组，直接赋值
              correctAnswer = problem.answer;
              break;
            case "judge":
              // 判断题answer直接是选项文本（正确/错误），直接赋值
              correctAnswer = problem.answer;
              break;
            default:
              correctAnswer = "";
          }

          return {
            ...problem,
            correctAnswer,
            explanation: problem.explanation || "无解析",
          };
        });

        problems.value = formattedProblems;
        ElMessage.success(`成功生成 ${formattedProblems.length} 道习题`);
      } else {
        ElMessage.error(res.error || "生成习题失败");
      }
    } catch (err) {
      console.error("生成习题失败:", err);
      ElMessage.error("生成习题失败，请重试");
    } finally {
      isGenerating.value = false;
    }
  }

  // 新增：提交当前题目答案
  function submitAnswer() {
    if (!isAnswerValid.value) {
      ElMessage.warning("请选择答案后再提交");
      return;
    }

    // 保存当前答案
    userAnswers.value[currentIndex.value] = tempAnswer.value;
    // 标记为已提交
    submitted.value[currentIndex.value] = true;

    // 自动跳转下一题（最后一题不跳转）
    if (currentIndex.value < problems.value.length - 1) {
      setTimeout(() => {
        nextProblem();
      }, 2000);
    } else {
      ElMessage.success("已完成所有题目！");
    }
  }

  // 新增：上一题
  function prevProblem() {
    if (currentIndex.value > 0) {
      currentIndex.value--;
      // 恢复当前题目的临时答案（如果有）
      if (
        userAnswers.value.hasOwnProperty(currentIndex.value) &&
        !submitted.value[currentIndex.value]
      ) {
        tempAnswer.value = userAnswers.value[currentIndex.value];
      } else if (!submitted.value[currentIndex.value]) {
        // 如果未提交且没有临时答案，重置临时答案
        tempAnswer.value = currentProblem.value.type === "multiple" ? [] : "";
      }
    }
  }

  // 新增：下一题
  function nextProblem() {
    if (currentIndex.value < problems.value.length - 1) {
      // 保存当前题目的答题记录（仅当已提交时）
      if (submitted.value[currentIndex.value]) {
        const current = currentProblem.value;
        answerHistory.value.push({
          problemIndex: currentIndex.value, // 题目索引
          question: current.question, // 题目内容
          type: current.type, // 题型（single/multiple/judge）
          correctAnswer: current.correctAnswer, // 正确答案
          userAnswer: userAnswers.value[currentIndex.value], // 用户答案
          isCorrect: isCorrect.value, // 是否正确
        });
      }

      // 切换到下一题
      currentIndex.value++;
      if (
        userAnswers.value.hasOwnProperty(currentIndex.value) &&
        !submitted.value[currentIndex.value]
      ) {
        tempAnswer.value = userAnswers.value[currentIndex.value];
      } else if (!submitted.value[currentIndex.value]) {
        tempAnswer.value = currentProblem.value.type === "multiple" ? [] : "";
      }
    }
  }

  // 新增：保存最后一题记录（在查看结果前调用）
  function saveLastProblemRecord() {
    const lastIndex = problems.value.length - 1;
    // 如果最后一题已提交且未被保存过
    if (
      lastIndex >= 0 &&
      submitted.value[lastIndex] &&
      !answerHistory.value.some((item) => item.problemIndex === lastIndex)
    ) {
      const current = currentProblem.value;
      answerHistory.value.push({
        problemIndex: lastIndex,
        question: current.question,
        type: current.type,
        correctAnswer: current.correctAnswer,
        userAnswer: userAnswers.value[lastIndex],
        isCorrect: isCorrect.value,
      });
    }
  }

  // 新增：输出答题记录到控制台
  async function saveAnswerHistory() {
    // 确保最后一题已被保存
    saveLastProblemRecord();

    // 调用后端接口保存答题记录
    const res = await studyPathApi.saveProblem(
      getAnalysisText(),
      JSON.stringify(answerHistory.value),
      difficulty.value,
      topic.value,
      problems.value.length,
      score.value,
      localStorage.getItem("user")
    );

    if (res.success) {
      ElMessage.success("答题记录已保存");
    } else {
      ElMessage.error(res.error || "保存失败");
    }
  }

  // 新增：重新练习
  function restartPractice() {
    currentIndex.value = 0;
    userAnswers.value = {};
    submitted.value = {};
    tempAnswer.value = "";
    showResultDialog.value = false;
    answerHistory.value = []; // 清空答题记录
  }

  // 新增：更新配置参数的方法
  function updateDifficulty(val) {
    difficulty.value = val;
  }

  function updateProblemCount(val) {
    problemCount.value = val;
  }

  function updateProblemType(val) {
    problemType.value = val;
  }

  // 新增：生成学习分析文本
  function getAnalysisText() {
    if (problems.value.length === 0) return "";

    if (score.value >= 90) {
      return `恭喜你！你对${topic.value}的掌握非常出色，继续保持！`;
    } else if (score.value >= 70) {
      return `不错哦！你对${topic.value}有较好的掌握，但还有提升空间。`;
    } else if (score.value >= 60) {
      return `你对${topic.value}有基本的了解，建议加强练习巩固知识点。`;
    } else {
      return `你对${topic.value}的掌握还不够，建议重新学习相关内容后再练习。`;
    }
  }

  // 新增：查询用户做题记录
  async function searchProblem() {
    const res = await studyPathApi.searchProblem(localStorage.getItem("user"));
    if (res.success) {
      ElMessage.success("查询成功");
      problemHistory.value = res.data;
    } else {
      ElMessage.error(res.error || "查询失败");
    }
  }

  async function getProblemAnalysis(recordId) {
    if (!recordId) {
      ElMessage.warning("缺少记录ID");
      return;
    }

    isAnalyzing.value = true;
    try {
      const res = await studyPathApi.analysisProblem(recordId);
      if (res.success) {
        // 解析JSON获取output字段
        const analysisData = JSON.parse(res.data);
        console.log("分析数据:", analysisData);
        analysisResult.value = analysisData.output;
        return analysisData.output;
      } else {
        ElMessage.error(res.error || "获取分析失败");
      }
    } catch (err) {
      console.error("分析请求失败:", err);
      ElMessage.error("分析请求失败，请重试");
    } finally {
      isAnalyzing.value = false;
    }
  }

  return {
    // 原有学习路径相关
    pathID,
    knowledge,
    catalogData,
    error,
    createStudyPath,

    // 习题生成配置
    topic,
    difficulty,
    problemCount,
    problemType,

    // 习题状态
    isGenerating,
    problems,
    currentIndex,
    userAnswers,
    submitted,
    tempAnswer,
    showResultDialog,
    answerHistory,
    problemHistory,
    analysisResult,
    isAnalyzing,

    // 计算属性
    currentProblem,
    userAnswer,
    isSubmitted,
    isAnswerValid,
    isCorrect,
    completedCount,
    correctCount,
    wrongCount,
    score,

    // 习题操作方法
    createProblem,
    submitAnswer,
    prevProblem,
    nextProblem,
    restartPractice,
    updateDifficulty,
    updateProblemCount,
    updateProblemType,
    getAnalysisText,
    saveLastProblemRecord,
    saveAnswerHistory,
    searchProblem,
    getProblemAnalysis,
  };
});
