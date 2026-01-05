import { defineStore } from "pinia";
import { ref } from "vue";
import { userApi } from "@/api/userApi";

export const useAuthStore = defineStore("user", () => {
  const user = ref(null);
  const loading = ref(false);
  const error = ref(null);
  const successMessage = ref(null);
  const isLogin = ref(false);

  const normalizeStoredUser = (storedUser) => {
    if (!storedUser) return null;
    try {
      return JSON.parse(storedUser);
    } catch {
      return storedUser;
    }
  };

  // 初始化时从localStorage读取用户和登录状态
  const initAuthState = () => {
    const storedUser = localStorage.getItem("user");
    const storedIsLogin = localStorage.getItem("isLogin");

    if (storedUser && storedIsLogin === "true") {
      const normalizedUser = normalizeStoredUser(storedUser);
      if (
        normalizedUser !== null &&
        normalizedUser !== undefined &&
        normalizedUser !== ""
      ) {
        user.value = normalizedUser;
        isLogin.value = true;
        localStorage.setItem("user", String(normalizedUser));
      }
    }
  };

  // 调用初始化方法
  initAuthState();

  // 保存登录状态到localStorage的辅助函数
  const saveAuthState = () => {
    if (user.value === null || user.value === undefined || user.value === "") {
      localStorage.removeItem("user");
    } else {
      localStorage.setItem("user", String(user.value));
    }
    localStorage.setItem("isLogin", isLogin.value ? "true" : "false");
  };

  async function register(username, password, phone, email) {
    loading.value = true;
    error.value = null;
    successMessage.value = null;

    try {
      const res = await userApi.register(username, password, phone, email);
      if (!res.success) {
        error.value = res.error;
        return { success: false, message: res.error || "注册失败" };
      }

      const filteredData = Object.fromEntries(
        Object.entries(res.data).filter(
          ([key, value]) =>
            value && typeof value === "string" && value.trim() !== ""
        )
      );
      const message = Object.values(filteredData)[0] || "注册成功";
      successMessage.value = message;
      user.value = username;
      return { success: true, message };
    } catch (e) {
      const msg = e?.message || "注册失败";
      error.value = msg;
      return { success: false, message: msg };
    } finally {
      loading.value = false;
    }
  }

  async function login(phone, password) {
    loading.value = true;
    error.value = null;
    successMessage.value = null;

    try {
      const res = await userApi.login(phone, password);
      if (!res.success) {
        error.value = res.error;
        isLogin.value = false;
        return {
          success: false,
          isLogin: false,
          message: res.error || "登录失败",
        };
      }

      const ok = res.data?.key0 === true;
      isLogin.value = ok;

      if (!ok) {
        const message = "登录失败，请检查手机号或密码";
        successMessage.value = message;
        return { success: true, isLogin: false, message };
      }

      let userId = "";
      try {
        const parsedData = JSON.parse(res.data.data);
        userId = parsedData?.[0]?.user_id ?? "";
      } catch {
        userId = "";
      }

      if (userId === null || userId === undefined || userId === "") {
        isLogin.value = false;
        const message = "登录失败，请检查凭证";
        successMessage.value = message;
        return { success: true, isLogin: false, message };
      }

      user.value = String(userId);
      saveAuthState();
      const message = "登录成功";
      successMessage.value = message;
      return { success: true, isLogin: true, userId: String(userId), message };
    } catch (e) {
      const msg = e?.message || "登录失败";
      error.value = msg;
      isLogin.value = false;
      return { success: false, isLogin: false, message: msg };
    } finally {
      loading.value = false;
    }
  }

  async function changePassword(phone, newPassword) {
    loading.value = true;
    error.value = null;
    successMessage.value = null;

    try {
      const res = await userApi.changePassword(phone, newPassword);
      if (!res.success) {
        error.value = res.error;
        return { success: false, message: res.error || "修改失败" };
      }

      const list = Array.isArray(res.data) ? res.data : [];
      const messageItem = list.find((item) => {
        const nodeTitle = item?.data?.node_title;
        return (
          item?.event === "Message" &&
          (nodeTitle === "输出" || nodeTitle === "输出_1")
        );
      });

      const nodeTitle = messageItem?.data?.node_title || "";
      const content = messageItem?.data?.content || "";
      const ok = nodeTitle === "输出";
      const message = content || (ok ? "修改成功" : "修改失败");

      if (ok) {
        successMessage.value = message;
      } else {
        error.value = message;
      }

      return { success: ok, nodeTitle, message };
    } catch (e) {
      const msg = e?.message || "修改失败";
      error.value = msg;
      return { success: false, message: msg };
    } finally {
      loading.value = false;
    }
  }

  function logout() {
    user.value = null;
    isLogin.value = false;
    // 登出时清除localStorage中的用户信息
    localStorage.removeItem("user");
    localStorage.removeItem("isLogin");
  }

  return {
    user,
    loading,
    error,
    successMessage,
    isLogin,
    register,
    login,
    changePassword,
    logout,
  };
});
