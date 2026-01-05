<template>
  <div class="top-bar">
    <el-header class="header-container">
      <div class="logo">
        <img src="/favicon.ico" alt="CodeAI Logo" class="logo-img" />
        <span class="logo-text">CodeAI</span>
      </div>

      <el-menu
        class="nav-menu"
        mode="horizontal"
        background-color="transparent"
        text-color="#fff"
        active-text-color="#409EFF"
        :router="true"
      >
        <el-menu-item route="home" index="1">首页</el-menu-item>
        <el-sub-menu index="2">
          <template #title>学习路径</template>
          <el-menu-item route="study" index="2-1" style="color: black"
            >创建学习路径</el-menu-item
          >
          <el-menu-item route="lookPath" index="2-2" style="color: black"
            >我的学习路径</el-menu-item
          >
          <el-menu-item route="Notes" index="2-3" style="color: black"
            >查看学习笔记</el-menu-item
          >
          <el-menu-item route="problem" index="2-4" style="color: black"
            >习题本</el-menu-item
          >
        </el-sub-menu>
        <el-menu-item route="tutor" index="3">AI 导师</el-menu-item>
      </el-menu>

      <div class="user-actions" v-if="!isLogin">
        <el-button
          :loading="loginLoading"
          type="primary"
          size="small"
          @click="dialogLoginVisible = true"
          class="custom-btn login-btn"
        >
          <i class="fa fa-user-circle mr-1"></i> 登录
        </el-button>

        <el-dialog
          v-model="dialogLoginVisible"
          title="登录"
          width="30%"
          @closed="onLoginDialogClosed"
        >
          <el-alert
            v-if="loginError"
            :title="loginError"
            type="error"
            show-icon
            :closable="false"
            class="login-error"
          />
          <el-form :model="loginForm" :rules="loginRules" ref="loginFormRef">
            <el-form-item
              label="手机号"
              :label-width="formLabelWidth"
              prop="phone"
            >
              <el-input
                type="text"
                v-model="loginForm.phone"
                autocomplete="off"
                clearable
              />
            </el-form-item>
            <el-form-item
              label="密码"
              :label-width="formLabelWidth"
              prop="password"
            >
              <el-input
                type="password"
                v-model="loginForm.password"
                autocomplete="off"
                clearable
              />
            </el-form-item>
          </el-form>
          <div class="login-help">
            <el-button link type="primary" @click="openResetPassword">
              忘记密码？
            </el-button>
          </div>

          <template #footer>
            <span class="dialog-footer">
              <el-button @click="dialogLoginVisible = false">返回</el-button>
              <el-button
                type="primary"
                :loading="loginLoading"
                @click="submitLogin"
              >
                登录
              </el-button>
            </span>
          </template>
        </el-dialog>

        <el-dialog
          v-model="dialogResetVisible"
          title="重置密码"
          width="30%"
          @closed="onResetDialogClosed"
        >
          <el-steps :active="resetStep" finish-status="success" align-center>
            <el-step title="验证身份" />
            <el-step title="设置新密码" />
          </el-steps>

          <div class="reset-body">
            <el-form
              v-if="resetStep === 0"
              :model="resetForm"
              :rules="resetStep1Rules"
              ref="resetStep1FormRef"
            >
              <el-form-item
                label="手机号/邮箱"
                :label-width="formLabelWidth"
                prop="contact"
              >
                <el-input v-model="resetForm.contact" clearable />
              </el-form-item>
              <el-form-item
                label="验证码"
                :label-width="formLabelWidth"
                prop="code"
              >
                <el-input v-model="resetForm.code" clearable>
                  <template #append>
                    <el-button
                      :disabled="resetCountdown > 0 || resetSending"
                      :loading="resetSending"
                      @click="sendResetCode"
                    >
                      {{
                        resetCountdown > 0 ? `${resetCountdown}s` : "获取验证码"
                      }}
                    </el-button>
                  </template>
                </el-input>
              </el-form-item>
            </el-form>

            <el-form
              v-else
              :model="resetForm"
              :rules="resetStep2Rules"
              ref="resetStep2FormRef"
            >
              <el-form-item
                label="新密码"
                :label-width="formLabelWidth"
                prop="newPassword"
              >
                <el-input
                  v-model="resetForm.newPassword"
                  type="password"
                  show-password
                  clearable
                />
              </el-form-item>
              <el-form-item
                label="确认密码"
                :label-width="formLabelWidth"
                prop="confirmPassword"
              >
                <el-input
                  v-model="resetForm.confirmPassword"
                  type="password"
                  show-password
                  clearable
                />
              </el-form-item>
            </el-form>
          </div>

          <template #footer>
            <span class="dialog-footer">
              <el-button @click="closeResetPassword">取消</el-button>
              <el-button v-if="resetStep === 1" @click="resetStep = 0">
                上一步
              </el-button>
              <el-button
                v-if="resetStep === 0"
                type="primary"
                @click="goResetStep2"
              >
                下一步
              </el-button>
              <el-button v-else type="primary" @click="submitResetPassword">
                完成
              </el-button>
            </span>
          </template>
        </el-dialog>

        <el-button
          :loading="registerLoading"
          type="primary"
          size="small"
          @click="dialogRegisterVisible = true"
          class="custom-btn register-btn"
          effect="light"
        >
          <i class="fa fa-pencil-alt mr-1"></i> 注册
        </el-button>
        <el-dialog
          v-model="dialogRegisterVisible"
          title="注册"
          width="30%"
          @closed="onRegisterDialogClosed"
        >
          <el-form
            :model="registerForm"
            :rules="registerRules"
            ref="registerFormRef"
          >
            <el-form-item
              label="用户名"
              :label-width="formLabelWidth"
              prop="name"
            >
              <el-input
                type="text"
                v-model="registerForm.name"
                autocomplete="off"
                clearable
              />
            </el-form-item>
            <el-form-item
              label="密码"
              :label-width="formLabelWidth"
              prop="password"
            >
              <el-input
                type="password"
                v-model="registerForm.password"
                autocomplete="off"
                clearable
              />
            </el-form-item>
            <el-form-item
              label="手机号"
              :label-width="formLabelWidth"
              prop="phone"
            >
              <el-input
                type="text"
                v-model="registerForm.phone"
                autocomplete="off"
                clearable
              />
            </el-form-item>
            <el-form-item
              label="邮箱"
              :label-width="formLabelWidth"
              prop="email"
            >
              <el-input
                type="email"
                v-model="registerForm.email"
                autocomplete="off"
                clearable
              />
            </el-form-item>
          </el-form>

          <template #footer>
            <span class="dialog-footer">
              <el-button @click="dialogRegisterVisible = false">返回</el-button>
              <el-button
                type="primary"
                :loading="registerLoading"
                @click="submitRegister"
              >
                注册
              </el-button>
            </span>
          </template>
        </el-dialog>
      </div>

      <div class="user-actions logged-in" v-else>
        <el-dropdown trigger="click" @command="onUserCommand">
          <div class="user-trigger">
            <el-avatar :size="28" class="user-avatar">
              {{ userInitial }}
            </el-avatar>
            <span class="user-name">{{ displayName }}</span>
            <i class="fa fa-angle-down user-caret"></i>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="changePassword">
                修改密码
              </el-dropdown-item>
              <el-dropdown-item divided command="logout">
                退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>

      <el-dialog
        v-model="dialogChangePasswordVisible"
        title="修改密码"
        width="30%"
      >
        <el-form
          :model="changePasswordForm"
          :rules="changePasswordRules"
          ref="changePasswordFormRef"
        >
          <el-form-item
            label="手机号"
            :label-width="formLabelWidth"
            prop="phone"
          >
            <el-input
              v-model="changePasswordForm.phone"
              type="text"
              clearable
            />
          </el-form-item>
          <el-form-item
            label="新密码"
            :label-width="formLabelWidth"
            prop="newPassword"
          >
            <el-input
              v-model="changePasswordForm.newPassword"
              type="password"
              show-password
              clearable
            />
          </el-form-item>
          <el-form-item
            label="确认新密码"
            :label-width="formLabelWidth"
            prop="confirmPassword"
          >
            <el-input
              v-model="changePasswordForm.confirmPassword"
              type="password"
              show-password
              clearable
            />
          </el-form-item>
        </el-form>

        <template #footer>
          <span class="dialog-footer">
            <el-button @click="dialogChangePasswordVisible = false">
              取消
            </el-button>
            <el-button
              type="primary"
              :loading="changePasswordLoading"
              @click="submitChangePassword"
            >
              确认修改
            </el-button>
          </span>
        </template>
      </el-dialog>
    </el-header>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import {
  ElHeader,
  ElMenu,
  ElMenuItem,
  ElButton,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElAlert,
  ElSteps,
  ElStep,
  ElDropdown,
  ElDropdownMenu,
  ElDropdownItem,
  ElAvatar,
} from "element-plus";
import { useAuthStore } from "@/store/user";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";

const router = useRouter();

const dialogLoginVisible = ref(false);
const loginLoading = ref(false);
const loginFormRef = ref(null);
const loginError = ref("");

const dialogRegisterVisible = ref(false);
const registerLoading = ref(false);
const formLabelWidth = "140px";
const registerFormRef = ref(null);
const store = useAuthStore();

const { user, error, successMessage, isLogin } = storeToRefs(store);

const loginForm = reactive({
  phone: "",
  password: "",
});

const registerForm = reactive({
  name: "",
  password: "",
  phone: "",
  email: "",
});

const dialogResetVisible = ref(false);
const resetStep = ref(0);
const resetForm = reactive({
  contact: "",
  code: "",
  newPassword: "",
  confirmPassword: "",
});
const resetStep1FormRef = ref(null);
const resetStep2FormRef = ref(null);
const resetSending = ref(false);
const resetCountdown = ref(0);
const resetCodeRequested = ref(false);
let resetCountdownTimer = null;

const dialogChangePasswordVisible = ref(false);
const changePasswordLoading = ref(false);
const changePasswordForm = reactive({
  phone: "",
  newPassword: "",
  confirmPassword: "",
});
const changePasswordFormRef = ref(null);

const displayName = computed(() => {
  if (user.value === null || user.value === undefined || user.value === "") {
    return "未登录";
  }
  const raw = String(user.value);
  if (/^\d+$/.test(raw)) return `用户${raw}`;
  return raw;
});

const userInitial = computed(() => {
  const name = displayName.value || "U";
  return name.slice(0, 1).toUpperCase();
});

async function submitRegister() {
  registerLoading.value = true;
  try {
    const valid = await registerFormRef.value?.validate?.().catch(() => false);
    if (!valid) return;

    const result = await store.register(
      registerForm.name,
      registerForm.password,
      registerForm.phone,
      registerForm.email
    );

    if (result?.success) {
      ElMessage.success(result.message || "注册成功");
      dialogRegisterVisible.value = false;
    } else {
      ElMessage.error(result?.message || "注册失败");
    }
  } finally {
    registerLoading.value = false;
  }
}

async function submitLogin() {
  loginLoading.value = true;
  loginError.value = "";
  try {
    const valid = await loginFormRef.value?.validate?.().catch(() => false);
    if (!valid) return;

    const result = await store.login(loginForm.phone, loginForm.password);

    if (result?.success && result?.isLogin) {
      ElMessage.success(result.message || "登录成功");
      dialogLoginVisible.value = false;
      let targetPath = "";
      let targetTs = 0;
      try {
        const raw = sessionStorage.getItem("redirectAfterLogin") || "";
        sessionStorage.removeItem("redirectAfterLogin");
        if (raw && raw.trim().startsWith("{")) {
          const parsed = JSON.parse(raw);
          targetPath = String(parsed?.path || "");
          targetTs = Number(parsed?.ts || 0);
        } else {
          targetPath = raw;
          targetTs = Date.now();
        }
      } catch (e) {}

      const now = Date.now();
      const maxAgeMs = 5 * 60 * 1000;
      if (targetPath && now - targetTs <= maxAgeMs) {
        router.replace(targetPath);
      }
      return;
    }

    const msg =
      result?.message ||
      error.value ||
      successMessage.value ||
      "登录失败，请检查手机号或密码";
    loginError.value = msg;
  } finally {
    loginLoading.value = false;
  }
}

function onLoginDialogClosed() {
  loginError.value = "";
  loginForm.password = "";
}

function onRegisterDialogClosed() {
  registerForm.password = "";
}

function openResetPassword() {
  resetStep.value = 0;
  resetForm.contact = loginForm.phone || "";
  resetForm.code = "";
  resetForm.newPassword = "";
  resetForm.confirmPassword = "";
  resetSending.value = false;
  resetCountdown.value = 0;
  resetCodeRequested.value = false;
  clearResetCountdown();
  dialogLoginVisible.value = false;
  dialogResetVisible.value = true;
}

function closeResetPassword() {
  dialogResetVisible.value = false;
  resetStep.value = 0;
  resetSending.value = false;
  resetCountdown.value = 0;
  resetCodeRequested.value = false;
  clearResetCountdown();
  dialogLoginVisible.value = true;
}

function onResetDialogClosed() {
  resetSending.value = false;
  resetCountdown.value = 0;
  resetCodeRequested.value = false;
  clearResetCountdown();
}

function clearResetCountdown() {
  if (resetCountdownTimer) {
    clearInterval(resetCountdownTimer);
    resetCountdownTimer = null;
  }
}

async function sendResetCode() {
  if (resetCountdown.value > 0 || resetSending.value) return;

  const ok = await new Promise((resolve) => {
    if (!resetStep1FormRef.value?.validateField) return resolve(false);
    resetStep1FormRef.value
      .validateField("contact")
      .then(() => resolve(true))
      .catch(() => resolve(false));
  });
  if (!ok) return;

  resetSending.value = true;
  try {
    resetCodeRequested.value = true;
    resetCountdown.value = 60;
    ElMessage.success("验证码已发送（演示环境固定为 123456）");
    clearResetCountdown();
    resetCountdownTimer = setInterval(() => {
      if (resetCountdown.value <= 1) {
        resetCountdown.value = 0;
        clearResetCountdown();
        return;
      }
      resetCountdown.value -= 1;
    }, 1000);
  } finally {
    resetSending.value = false;
  }
}

async function goResetStep2() {
  const valid = await resetStep1FormRef.value?.validate?.().catch(() => false);
  if (!valid) return;
  resetStep.value = 1;
}

async function submitResetPassword() {
  const valid = await resetStep2FormRef.value?.validate?.().catch(() => false);
  if (!valid) return;

  ElMessage.success("密码已重置，请使用新密码登录");
  dialogResetVisible.value = false;
  dialogLoginVisible.value = true;
  loginForm.phone = resetForm.contact;
  loginForm.password = "";
  loginError.value = "";
}

function logout() {
  // 清除登录状态
  store.logout();
  router.push("/home");
  ElMessage.success("已退出登录");
}

function onUserCommand(command) {
  if (command === "logout") {
    logout();
    return;
  }
  if (command === "changePassword") {
    dialogChangePasswordVisible.value = true;
    changePasswordForm.phone = "";
    changePasswordForm.newPassword = "";
    changePasswordForm.confirmPassword = "";
  }
}

async function submitChangePassword() {
  if (changePasswordLoading.value) return;
  const valid = await changePasswordFormRef.value
    ?.validate?.()
    .catch(() => false);
  if (!valid) return;

  changePasswordLoading.value = true;
  try {
    const result = await store.changePassword(
      changePasswordForm.phone,
      changePasswordForm.newPassword
    );
    if (result?.success) {
      ElMessage.success(result.message || "密码已更新，请重新登录");
      dialogChangePasswordVisible.value = false;
      logout();
      return;
    }

    ElMessage.error(result?.message || "修改失败");
  } finally {
    changePasswordLoading.value = false;
  }
}

const loginRules = reactive({
  phone: [
    { required: true, message: "请输入手机号", trigger: "blur" },
    {
      pattern: /^1[3-9]\d{9}$/,
      message: "请输入正确的手机号格式",
      trigger: "blur",
    },
  ],
  password: [
    { required: true, message: "请输入密码", trigger: "blur" },
    { min: 6, max: 16, message: "长度在 6 到 16 个字符", trigger: "blur" },
  ],
});

const registerRules = reactive({
  name: [
    { required: true, message: "请输入用户名", trigger: "blur" },
    { min: 3, max: 10, message: "长度在 3 到 10 个字符", trigger: "blur" },
  ],
  password: [
    { required: true, message: "请输入密码", trigger: "blur" },
    { min: 6, max: 16, message: "长度在 6 到 16 个字符", trigger: "blur" },
  ],
  phone: [
    { required: true, message: "请输入手机号", trigger: "blur" },
    {
      pattern: /^1[3-9]\d{9}$/,
      message: "请输入正确的手机号格式",
      trigger: "blur",
    },
  ],
  email: [
    { required: true, message: "请输入邮箱", trigger: "blur" },
    { type: "email", message: "请输入正确的邮箱格式", trigger: "blur" },
  ],
});

const resetContactValidator = (rule, value, callback) => {
  const raw = String(value || "").trim();
  if (!raw) return callback(new Error("请输入手机号或邮箱"));
  const isPhone = /^1[3-9]\d{9}$/.test(raw);
  const isEmail = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(raw);
  if (!isPhone && !isEmail)
    return callback(new Error("请输入正确的手机号或邮箱"));
  return callback();
};

const resetCodeValidator = (rule, value, callback) => {
  const raw = String(value || "").trim();
  if (!raw) return callback(new Error("请输入验证码"));
  if (!resetCodeRequested.value) return callback(new Error("请先获取验证码"));
  if (raw !== "123456") return callback(new Error("验证码错误"));
  return callback();
};

const resetStep1Rules = reactive({
  contact: [{ validator: resetContactValidator, trigger: "blur" }],
  code: [{ validator: resetCodeValidator, trigger: "blur" }],
});

const resetConfirmValidator = (rule, value, callback) => {
  if (!value) return callback(new Error("请再次输入密码"));
  if (value !== resetForm.newPassword)
    return callback(new Error("两次密码不一致"));
  return callback();
};

const resetStep2Rules = reactive({
  newPassword: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 6, max: 16, message: "长度在 6 到 16 个字符", trigger: "blur" },
  ],
  confirmPassword: [{ validator: resetConfirmValidator, trigger: "blur" }],
});

const changePasswordConfirmValidator = (rule, value, callback) => {
  if (!value) return callback(new Error("请再次输入新密码"));
  if (value !== changePasswordForm.newPassword) {
    return callback(new Error("两次密码不一致"));
  }
  return callback();
};

const changePasswordRules = reactive({
  phone: [
    { required: true, message: "请输入手机号", trigger: "blur" },
    {
      pattern: /^1[3-9]\d{9}$/,
      message: "请输入正确的手机号格式",
      trigger: "blur",
    },
  ],
  newPassword: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 6, max: 16, message: "长度在 6 到 16 个字符", trigger: "blur" },
  ],
  confirmPassword: [
    { validator: changePasswordConfirmValidator, trigger: "blur" },
  ],
});
</script>

<style scoped>
/* 导航栏容器 */
.header-container {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  background: linear-gradient(90deg, #1e3c72 0%, #2a5298 100%);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  position: sticky;
  top: 0;
  z-index: 100;
  width: 100%;
}

/* Logo区域 */
.logo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-img {
  height: 36px;
  width: 36px;
  object-fit: contain;
}

.logo-text {
  font-size: 20px;
  font-weight: 600;
  color: white;
  letter-spacing: 0.5px;
}

/* 导航菜单 */
.nav-menu {
  flex: 1;
  display: flex;
  justify-content: center;
  border-bottom: none !important;
  list-style-type: none !important;
  padding: 0 !important;
}

.el-menu-item {
  list-style-type: none !important;
  padding: 0 24px !important;
  font-size: 16px;
  transition: all 0.3s ease;
  position: relative;
}
.el-sub-menu {
  list-style-type: none !important;
  padding: 0 24px !important;
  font-size: 16px;
  transition: all 0.3s ease;
  position: relative;
}

.el-menu-item::after {
  content: "";
  position: absolute;
  width: 0;
  height: 2px;
  bottom: 0;
  left: 50%;
  background-color: #409eff;
  transition: width 0.3s ease, left 0.3s ease;
}

.el-menu-item:hover::after,
.el-menu-item.is-active::after {
  width: 100%;
  left: 0;
}

/* 用户操作区通用样式 */
.user-actions {
  display: flex !important;
  align-items: center;
  gap: 12px;
}

/* 未登录状态按钮样式 */
.custom-btn {
  border-radius: 6px;
  padding: 6px 16px;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-btn {
  color: #fff !important;
  border: 1px solid rgba(255, 255, 255, 0.3) !important;
  background-color: rgba(255, 255, 255, 0.1) !important;
}

.login-btn:hover {
  background-color: rgba(255, 255, 255, 0.2) !important;
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.register-btn {
  background: linear-gradient(135deg, #409eff, #66b1ff) !important;
  border: none !important;
  color: white !important;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.4);
}

.register-btn:hover {
  background: linear-gradient(135deg, #3a8ee6, #5cadff) !important;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.5);
}

/* 已登录状态按钮样式 */
.logged-in {
  gap: 20px;
}

.user-btn {
  color: rgba(255, 255, 255, 0.9) !important;
  font-size: 14px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 4px;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
}

.user-btn:hover {
  color: #fff !important;
  background-color: rgba(255, 255, 255, 0.1) !important;
}

.profile-btn {
  position: relative;
}

.profile-btn::after {
  content: "";
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 0;
  height: 1px;
  background-color: #409eff;
  transition: width 0.3s ease, left 0.3s ease;
}

.profile-btn:hover::after {
  width: 100%;
  left: 0;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 8px;
  transition: all 0.2s ease;
}

.user-trigger:hover {
  background-color: rgba(255, 255, 255, 0.12);
}

.user-avatar {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.user-name {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.user-caret {
  opacity: 0.85;
  font-size: 14px;
}

/* 按钮加载状态 */
.login-btn.is-loading:before,
.register-btn.is-loading:before {
  background-color: transparent !important;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-thumb {
  background-color: rgba(255, 255, 255, 0.3);
  border-radius: 3px;
}
::-webkit-scrollbar-track {
  background-color: transparent;
}

/* Logo 动画效果 */
.logo {
  transition: transform 0.3s ease;
}
.logo:hover {
  transform: scale(1.05);
}
.logo-text {
  background: linear-gradient(90deg, #ffffff, #e0efff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

/* 导航菜单增强 */
.el-menu {
  backdrop-filter: blur(10px);
}
.el-sub-menu .el-sub-menu__title {
  transition: all 0.3s ease !important;
  position: relative;
}
.el-sub-menu .el-sub-menu__title::after {
  content: "";
  position: absolute;
  width: 0;
  height: 2px;
  bottom: 0;
  left: 50%;
  background-color: #409eff;
  transition: width 0.3s ease, left 0.3s ease;
}
.el-sub-menu .el-sub-menu__title:hover::after {
  width: 100%;
  left: 0;
}
.el-sub-menu .el-menu-item {
  padding: 0 16px !important;
  margin: 4px 0;
  border-radius: 4px;
}
.el-sub-menu .el-menu-item:hover {
  background-color: rgba(64, 158, 255, 0.1) !important;
}

/* 对话框美化 */
.el-dialog {
  border-radius: 12px !important;
  overflow: hidden;
  box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.15) !important;
  animation: dialogFadeIn 0.3s ease forwards;
}
@keyframes dialogFadeIn {
  from {
    opacity: 0;
    transform: translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.el-dialog__header {
  background: linear-gradient(90deg, #1e3c72 0%, #2a5298 100%);
  padding: 16px 20px !important;
}
.el-dialog__title {
  color: #fff !important;
  font-weight: 600 !important;
}
.el-dialog__close {
  color: rgba(255, 255, 255, 0.7) !important;
  transition: all 0.3s ease;
}
.el-dialog__close:hover {
  color: #fff !important;
  transform: rotate(90deg);
}
.el-dialog__body {
  padding: 24px 20px !important;
}
.el-form-item__label {
  color: #333 !important;
  font-weight: 500 !important;
}
.el-input {
  border-radius: 6px !important;
  transition: all 0.3s ease !important;
}
.el-input:focus-within {
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.2) !important;
}

/* 按钮状态动画 */
.el-button {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
  position: relative;
  overflow: hidden;
}
.el-button::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 140%;
  height: 140%;
  background: rgba(255, 255, 255, 0.1);
  transform: translate(-50%, -50%) scale(0);
  border-radius: 50%;
  transition: transform 0.5s ease;
}
.el-button:active::before {
  transform: translate(-50%, -50%) scale(1);
}

.login-error {
  margin-bottom: 12px;
}

.login-help {
  display: flex;
  justify-content: flex-end;
  margin-top: -8px;
  padding: 0 2px 8px;
}

.reset-body {
  margin-top: 16px;
}

/* 移动端菜单按钮（默认隐藏，小屏幕显示） */
.mobile-menu-btn {
  display: none;
  color: #fff;
  font-size: 22px;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 4px;
  transition: background-color 0.3s ease;
}
.mobile-menu-btn:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

/* 响应式优化调整 */
@media (max-width: 768px) {
  .mobile-menu-btn {
    display: block;
  }
  .nav-menu {
    position: fixed;
    top: 64px;
    left: 0;
    right: 0;
    background: linear-gradient(180deg, #1e3c72 0%, #2a5298 100%);
    flex-direction: column;
    align-items: center;
    padding: 20px 0 !important;
    z-index: 99;
    transform: translateY(-100%);
    opacity: 0;
    transition: transform 0.3s ease, opacity 0.3s ease;
  }
  .nav-menu.show {
    transform: translateY(0);
    opacity: 1;
  }
  .el-menu-item,
  .el-sub-menu {
    width: 100% !important;
    text-align: center;
    padding: 12px 0 !important;
    margin: 4px 0;
  }
  .el-sub-menu .el-menu {
    position: static;
    background: rgba(255, 255, 255, 0.1);
    margin-top: 10px;
  }
}

/* 滚动时导航栏效果 */
.header-container.scrolled {
  background: linear-gradient(90deg, #1e3c72 0%, #2a5298 100%);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

/* 响应式调整 */
@media (max-width: 768px) {
  .header-container {
    padding: 0 16px;
  }

  .nav-menu {
    display: none;
  }

  .custom-btn,
  .user-btn {
    padding: 6px 12px;
    font-size: 12px;
  }

  .user-actions {
    gap: 8px;
  }
}
</style>
