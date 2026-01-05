import request from "@/utils/request";

// API模块：集中管理所有API请求
export const userApi = {
  async register(username, password, phone, email) {
    try {
      const response = await request.get("/api/register", {
        params: {
          username,
          password,
          phone,
          email,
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
          "注册失败",
      };
    }
  },
  async login(phone, password) {
    try {
      const response = await request.get("/api/login", {
        params: {
          phone,
          password,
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
          "登录失败",
      };
    }
  },
  async changePassword(phone, new_password) {
    try {
      const response = await request.get("/api/changePassword", {
        params: {
          phone,
          new_password,
          user_id: localStorage.getItem("user") || "",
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
          "修改失败",
      };
    }
  },
};
