import { chatStreamRequest } from '@/utils/request';
import request from '@/utils/request';

// API模块：集中管理所有API请求
export const chatApi = {
  // 原有的非流式聊天请求
  async chat(conversation_id, content) {
    try {
      const response = await request.get('/api/chat', {
        params: {
          conversation_id,
          content
        }
      });
      return { success: true, data: response.data };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || '聊天失败' 
      };
    }
  },
  // 新增的保存对话ID请求
  async saveChatID(conversation_id, conversation_title, user_id) {
    try {
      const response = await request.get('/api/saveChatID', {
        params: {
          conversation_id,
          conversation_title,
          user_id
        }
      });
      return { success: true, data: response.data };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || '保存对话ID失败' 
      };
    }
  },
  
  // 新增的流式聊天请求
  chatStream(conversation_id, content, callbacks) {
    return chatStreamRequest('/api/chat', {
      conversation_id,
      content
    }, callbacks);
  },

    // 新增的获取对话历史请求
    async getChatHistory(user_id) {
      try {
        const response = await request.get('/api/getChatHistory', {
          params: {
            user_id
          }
        });
        
        // 解析后端返回的嵌套JSON数据
        let data = response.data;
        if (typeof data === 'string') {
          data = JSON.parse(data);
        }
        console.log(data);
        // 如果data字段还是字符串，继续解析
        if (typeof data.data === 'string') {
          data.data = JSON.parse(data.data);
        }
        console.log(data.data);
        return { success: true, data: data.data };
      } catch (error) {
        return { 
          success: false, 
          error: error.response?.data?.message || '获取对话历史失败' 
        };
      }
    },
    // 新增的获取对话消息请求
    async getConversationMessages(conversation_id) {
      try {
        const response = await request.get('/api/getChatMessages', {
          params: {
            conversation_id
          }
        });
        return { success: true, data: response.data };
      } catch (error) {
        return { 
          success: false, 
          error: error.response?.data?.message || '获取对话消息失败' 
        };
      }
    },
    // 新增的删除对话请求
    async deleteConversation(conversation_id) {
      try {
        const response = await request.get('/api/delChatHistory', {
          params: {
            conversation_id
          }
        });
        return { success: true, data: response.data };
      } catch (error) {
        return { 
          success: false, 
          error: error.response?.data?.message || '删除对话历史失败' 
        };
      }
    },
    // 新增的更新对话标题请求
    async updateConversationTitle(conversation_id, conversation_title) {
      try {
        const response = await request.get('/api/updateChatHistory', {
          params: {
            conversation_id,
            conversation_title
          }
        });
        return { success: true, data: response.data };
      } catch (error) {
        return { 
          success: false, 
          error: error.response?.data?.message || '更新对话标题失败' 
        };
      }
    },
};
