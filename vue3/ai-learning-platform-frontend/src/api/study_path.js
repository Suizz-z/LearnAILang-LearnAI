import request from "@/utils/request";
import { streamRequest } from "@/utils/request";

export const studyPathApi = {
  normalizeApiPayload(payload) {
    if (typeof payload !== "string") return payload;
    try {
      return JSON.parse(payload);
    } catch {
      return payload;
    }
  },

  async createStudyPath(target_knowledge, user_id) {
    try {
      const response = await request.get("/api/createStudyPath", {
        params: {
          target_knowledge,
          user_id,
        },
        timeout: 300000,
      });
      return { success: true, data: response.data };
    } catch (error) {
      if (error?.code === "ECONNABORTED") {
        return { success: false, error: "生成超时，请稍后重试" };
      }
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "创建失败",
      };
    }
  },

  async searchStudyPath(user_id) {
    try {
      const response = await request.get("/api/searchPath", {
        params: {
          user_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "查询失败",
      };
    }
  },
  async deleteStudyPath(path_id) {
    try {
      const response = await request.get("/api/deletePath", {
        params: {
          path_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "删除失败",
      };
    }
  },
  async searchCatalogs(path_id) {
    try {
      const response = await request.get("/api/searchCatalogs", {
        params: {
          path_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "查询失败",
      };
    }
  },
  async studyState(catalog_id, is_learn_completed) {
    try {
      const response = await request.get("/api/studyState", {
        params: {
          catalog_id,
          is_learn_completed,
        },
      });
      const root = this.normalizeApiPayload(response.data);
      const topSuccess =
        typeof root === "object" && root !== null && "success" in root
          ? root?.success === true
          : true;

      const eventsRaw = Array.isArray(root) ? root : root?.data;
      const events = this.normalizeApiPayload(eventsRaw);
      const safeEvents = Array.isArray(events) ? events : [];

      const outputEvent = safeEvents.find((item) => {
        const itemData = this.normalizeApiPayload(item?.data);
        return itemData?.node_title === "输出";
      });
      const outputData = this.normalizeApiPayload(outputEvent?.data);
      const outputContent = outputData?.content ?? null;

      if (topSuccess && outputContent !== null && outputContent !== undefined) {
        return { success: true, data: root, output: String(outputContent) };
      }

      if (topSuccess) {
        return { success: true, data: root, output: null };
      }

      if (outputContent !== null && outputContent !== undefined) {
        return { success: true, data: root, output: String(outputContent) };
      }

      return { success: false, data: root, error: "修改失败" };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "修改失败",
      };
    }
  },
  async addNotes(
    userId,
    pathId,
    catalogId,
    title,
    content,
    knowledgePath,
    createTime
  ) {
    try {
      const response = await request.get("/api/addNotes", {
        params: {
          userId,
          pathId,
          catalogId,
          title,
          content,
          knowledgePath,
          createTime,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "添加失败",
      };
    }
  },
  async searchNotes(user_id) {
    try {
      const response = await request.get("/api/searchNotes", {
        params: {
          user_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "查询失败",
      };
    }
  },
  async deleteNotes(note_id) {
    try {
      const response = await request.get("/api/deleteNotes", {
        params: {
          note_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "删除失败",
      };
    }
  },
  async createProblem(topic, type, diffculty, count) {
    try {
      const response = await request.get("/api/createProblem", {
        params: {
          topic,
          type,
          diffculty,
          count,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "创建失败",
      };
    }
  },
  async saveProblem(
    analysis,
    answer_record,
    difficulty,
    knowledge_points,
    question_count,
    score,
    user_id
  ) {
    try {
      const response = await request.get("/api/saveProblem", {
        params: {
          analysis,
          answer_record,
          difficulty,
          knowledge_points,
          question_count,
          score,
          user_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "保存失败",
      };
    }
  },
  async searchProblem(user_id) {
    try {
      const response = await request.get("/api/searchProblem", {
        params: {
          user_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "查询失败",
      };
    }
  },
  async analysisProblem(record_id) {
    try {
      const response = await request.get("/api/analysisProblem", {
        params: {
          record_id,
        },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "分析失败",
      };
    }
  },
  async recentSummary(userId, { onMessage, onError, onComplete }) {
    const url = `/api/recentSummary?user_id=${encodeURIComponent(userId)}`;

    // 发起流式请求
    const close = await streamRequest(
      url,
      { method: "GET" },
      (event) => {
        try {
          // 解析SSE事件数据
          const data = JSON.parse(event.data);
          onMessage?.(data);

          // 如果是完成类型，调用完成回调
          if (data.type === "complete") {
            onComplete?.();
          }
        } catch (err) {
          onError?.(new Error(`解析数据失败: ${err.message}`));
        }
      },
      (err) => {
        onError?.(err);
      },
      () => {
        onComplete?.();
      }
    );

    // 返回关闭流的函数
    return close;
  },
};
