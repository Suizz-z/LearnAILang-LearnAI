<template>
  <el-container style="height: 93vh; border: 1px solid #e5e7eb;">
    <!-- 侧边栏区域 -->
    <el-aside 
      class="AI-sider" 
      width="320px"
      style="border-right: 1px solid #e5e7eb; box-shadow: 2px 0 6px rgba(0, 0, 0, 0.05);"
    >
    <div style="display: flex; flex-direction: column; gap: 12px; height: 100%;">
      <!-- 新建对话按钮 -->
      <el-button 
        type="primary" 
        style="width: 100%;"
        @click="createNewConversation"
      >
        新建对话
      </el-button>
      
      <Conversations
        v-model:active="activeConversationId"
        :items="formattedConversations"
        :label-max-width="200"
        :show-tooltip="true"
        row-key="id"
        @change="handleChange"
        show-to-top-btn
        show-built-in-menu
        @menu-command="handleMenuCommand"
      />
    </div>

      <!-- 重命名弹窗 -->
      <el-dialog 
        v-model="renameDialogVisible" 
        title="修改对话名称" 
        :width="300"
        @close="resetRenameForm"
      >
        <el-input 
          v-model="newConversationName" 
          placeholder="请输入新的对话名称" 
          maxlength="50"
          show-word-limit
        />
        <template #footer>
          <el-button @click="renameDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmRename">确认</el-button>
        </template>
      </el-dialog>
    </el-aside>
    
    <!-- 主内容区域 -->
    <el-container>
      <el-main class="AI-main" style="border-left: 1px solid transparent;" ref="chatContainer">
        <div style="display: flex; flex-direction: column; gap: 12px; max-width: 800px; margin: 0 auto;">
          <!-- 动态消息列表 -->
          <template v-for="(msg, index) in activeConversation.messages" :key="msg.id">
            <!-- AI回复消息 -->
            <Bubble 
              v-if="msg.role === 'assistant'"
              :content="msg.content" 
              :loading="false" 
              is-markdown
            >
              <template #avatar>
                <el-avatar :src="avatarAI" />
              </template>
              <template #footer>
                <div class="footer-container">
                  <el-button 
                    color="#626aef" 
                    :icon="DocumentCopy" 
                    size="small" 
                    circle 
                    class="copy-btn" 
                    tooltip="复制内容"
                    @click="copyToClipboard(msg.content)"
                  />
                </div>
              </template>
            </Bubble>

            <!-- 用户消息 -->
            <Bubble 
              v-if="msg.role === 'user'"
              :content="msg.content" 
              placement="end"
            >
            </Bubble>
          </template>

          <!-- 正在输入的内容 -->
          <Bubble 
            v-if="activeConversation.loading && activeConversation.currentResponse"
            :content="activeConversation.currentResponse" 
            :loading="activeConversation.loading" 
            typing 
            is-markdown
          >
            <template #avatar>
              <el-avatar :src="avatarAI" />
            </template>
          </Bubble>

          <!-- 后续推荐问题 -->
          <div v-if="activeConversation.followUpQuestions.length" class="content-container-header">
            你可能还想知道：
          </div>
          <Bubble 
            v-for="(question, index) in activeConversation.followUpQuestions" 
            :key="index"
            :avatar-size="avatarSize" 
            typing 
            no-style 
            variant="borderless"
          >
            <template #content>
              <div 
                class="content-borderless-container"
                @click="useFollowUpQuestion(question)"
              >
                {{ question }}
              </div>
            </template>
          </Bubble>

          <!-- 滚动锚点 -->
          <div ref="bottomAnchor" style="height: 0;"></div>
        </div>
        
        <!-- 滚动到底部按钮 -->
        <button 
          v-show="showScrollToBottom"
          class="scroll-to-bottom-btn"
          @click="scrollToBottom"
          aria-label="滚动到最新消息"
        >
          <el-icon><ArrowDown /></el-icon>
          <span class="scroll-badge">{{ unreadCount }}</span>
        </button>
      </el-main>

      <el-footer height="180px" class="footer">
        <Sender 
          class="footer-sender" 
          v-model="activeConversation.content" 
          variant="updown" 
          clearable 
          allow-speech  
          :loading="activeConversation.loading" 
          @submit="handleSend"
          @cancel="chatStore.cancelStream"
          :auto-size="{ minRows: 1, maxRows: 5 }"
        />
      </el-footer>
    </el-container>
  </el-container>
</template>

<script setup>
import { DocumentCopy, ArrowDown } from '@element-plus/icons-vue';
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { ElMessage, ElNotification } from 'element-plus';
import { useChatStore } from '@/store/aiChatStore';
import { storeToRefs } from 'pinia';

// 引入store
const chatStore = useChatStore();

// 从store解构状态
const {
  activeConversationId,
  activeConversation,
  formattedConversations
} = storeToRefs(chatStore);

const renameDialogVisible = ref(false);
const newConversationName = ref('');
const currentEditingItem = ref(null);

// 新增滚动相关变量
const chatContainer = ref(null); // 聊天容器引用
const bottomAnchor = ref(null); // 底部锚点引用
const showScrollToBottom = ref(false); // 是否显示滚动按钮
const isScrolling = ref(false); // 是否正在滚动
const unreadCount = ref(0); // 未读消息计数
const lastReadPosition = ref(0); // 上次阅读位置

// 处理对话切换
function handleChange(newId) {
  if (newId) {
    console.log(`切换到对话: ${newId}`);
    if (chatStore.closeStream) {
      chatStore.cancelStream();
    }
    // 重置未读计数
    unreadCount.value = 0;
  }
}

function handleMenuCommand(command, item) {
  console.log('内置菜单点击事件：', command, item);
  if (command === 'delete') {
    const index = formattedConversations.value.findIndex(
      itemSlef => itemSlef.key === item.key
    );

    if (index !== -1) {
      chatStore.deleteConversation(item.id);
      console.log('删除成功');
      ElMessage.success('删除成功');
    }
  }
  if (command === 'rename') {
    currentEditingItem.value = item;
    newConversationName.value = item.label || '';
    renameDialogVisible.value = true;
  }
}

// 确认重命名
function confirmRename() {
  if (!newConversationName.value.trim()) {
    ElMessage.warning('请输入对话名称');
    return;
  }
  
  if (currentEditingItem.value) {
    chatStore.updateConversationTitle(
      currentEditingItem.value.id, 
      newConversationName.value.trim()
    );
    
    ElMessage.success('重命名成功');
  }
  
  renameDialogVisible.value = false;
  resetRenameForm();
}

// 重置重命名表单
function resetRenameForm() {
  newConversationName.value = '';
  currentEditingItem.value = null;
}

// 创建新对话
function createNewConversation() {
  chatStore.createNewConversation();
  // 新建对话时清空输入框
  if (activeConversation.value) {
    activeConversation.value.content = '';
  }
  ElMessage.info('已创建新对话');
}

// 处理发送消息 - 新增的发送处理函数
function handleSend() {
  const content = activeConversation.value?.content?.trim();
  if (content) {
    chatStore.sendStreamMessage();
  }
}

// 组件内部状态
const avatarAI = 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png';
const avatarSize = '48px';

// 复制到剪贴板功能
const copyToClipboard = (text) => {
  navigator.clipboard.writeText(text).then(() => {
    ElMessage.success('复制成功');
  }).catch(() => {
    ElMessage.error('复制失败');
  });
};

// 使用推荐问题
const useFollowUpQuestion = (question) => {
  if (activeConversation.value) {
    activeConversation.value.content = question;
  }
};

// 监听错误信息
watch(() => activeConversation.value.error, (newVal) => {
  if (newVal) {
    ElNotification.error({
      title: '错误',
      message: newVal,
      duration: 5000
    });
  }
});

// 添加深度监听确保消息更新
watch(() => activeConversation.value.messages, (newVal) => {
  console.log('Messages updated', newVal.length);
  
  // 计算未读消息数
  if (!isScrolling.value && !showScrollToBottom.value) {
    unreadCount.value++;
  }
  
  // 消息更新后滚动到底部
  nextTick(() => {
    scrollToBottom(true);
  });
}, { deep: true, immediate: true });

// 监听当前响应内容的变化
watch(() => activeConversation.value.currentResponse, () => {
  // 当有新的流式响应时，滚动到底部
  if (activeConversation.value.currentResponse) {
    nextTick(() => {
      scrollToBottom(true);
    });
  }
});

// 滚动到底部函数
const scrollToBottom = (smooth = false) => {
  if (!bottomAnchor.value) return;
  
  isScrolling.value = true;
  
  const container = chatContainer.value.$el;
  const anchor = bottomAnchor.value;
  
  // 重置未读计数
  unreadCount.value = 0;
  
  if (smooth) {
    anchor.scrollIntoView({ behavior: 'smooth', block: 'end' });
  } else {
    anchor.scrollIntoView({ behavior: 'auto', block: 'end' });
  }
  
  // 滚动完成后更新状态
  setTimeout(() => {
    checkScrollPosition();
    isScrolling.value = false;
  }, 300);
};

// 检查滚动位置，决定是否显示滚动按钮
const checkScrollPosition = () => {
  if (!chatContainer.value || !bottomAnchor.value) return;
  
  const container = chatContainer.value.$el;
  const anchor = bottomAnchor.value;
  
  // 计算是否在底部（留出50px的阈值）
  const isAtBottom = container.scrollTop + container.clientHeight + 50 >= container.scrollHeight;
  
  showScrollToBottom.value = !isAtBottom;
};

// 初始化滚动事件监听
onMounted(() => {
  chatStore.getChatHistory().then(() => {
    if (formattedConversations.value.length > 0 && !activeConversationId.value) {
      activeConversationId.value = formattedConversations.value[0].id;
    }
    
    // 初始化滚动位置
    nextTick(() => {
      scrollToBottom(false);
      // 添加滚动事件监听
      if (chatContainer.value) {
        chatContainer.value.$el.addEventListener('scroll', checkScrollPosition);
      }
    });
  });
});
</script>
<style scoped>
/* 全局样式优化 */
:deep(*) {
  transition: all 0.25s ease-in-out;
}

/* 侧边栏样式优化 */
.AI-sider {
  background-color: #ffffff;
  padding: 20px;
  display: flex;
  flex-direction: column;
  height: 93vh;
  box-sizing: border-box;
  border-right: 1px solid #f0f2f5;
  box-shadow: 0 0 15px rgba(0, 0, 0, 0.03);
  z-index: 10;
}

.sider-content {
  color: #333;
  font-size: 18px;
  font-weight: 600;
  padding: 15px 20px;
  border-radius: 8px;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4eaf1 100%);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  margin-bottom: 20px;
  text-align: center;
}

/* 主内容区域样式优化 */
.AI-main {
  width: 100%;
  background-color: #f9fafb;
  background-image: 
    radial-gradient(#e2e8f0 0.5px, transparent 0.5px),
    radial-gradient(#e2e8f0 0.5px, #f9fafb 0.5px);
  background-size: 20px 20px;
  background-position: 0 0, 10px 10px;
  padding: 60px 20px;
  height: 93vh;
  box-sizing: border-box;
  overflow-y: auto;
  position: relative;
}

/* 滚动到底部按钮 - 美化版本 */
.scroll-to-bottom-btn {
  position: fixed;
  right: 30px;
  bottom: 220px; /* 在输入框上方 */
  z-index: 100;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #626aef 0%, #4a54e1 100%);
  color: white;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(98, 106, 239, 0.3);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  
  &:hover {
    transform: translateY(-5px) scale(1.05);
    box-shadow: 0 6px 20px rgba(98, 106, 239, 0.4);
    background: linear-gradient(135deg, #555cd9 0%, #4a54e1 100%);
  }
  
  &:active {
    transform: translateY(-2px) scale(0.98);
    box-shadow: 0 3px 10px rgba(98, 106, 239, 0.3);
  }
  
  .el-icon {
    font-size: 22px;
    transition: transform 0.3s ease;
  }
  
  &:hover .el-icon {
    transform: translateY(2px);
  }
}

/* 未读消息徽章 */
.scroll-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  background-color: #ff4d4f;
  color: white;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  box-shadow: 0 2px 5px rgba(255, 77, 79, 0.3);
  animation: pulse 2s infinite;
}

/* 徽章脉冲动画 */
@keyframes pulse {
  0% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(255, 77, 79, 0.4);
  }
  
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 6px rgba(255, 77, 79, 0);
  }
  
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(255, 77, 79, 0);
  }
}

/* 滚动条美化 */
.AI-main::-webkit-scrollbar {
  width: 6px;
}

.AI-main::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 10px;
}

.AI-main::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 10px;
}

.AI-main::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* 消息气泡样式优化 */
:deep(.bubble-container) {
  border-radius: 18px !important;
  padding: 14px 18px !important;
  margin: 8px 0 !important;
  max-width: 90% !important;
}

/* AI消息气泡 */
:deep(.bubble-container:not([placement="end"])) {
  background-color: #ffffff !important;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04) !important;
  border: 1px solid #f1f5f9 !important;
}

/* 用户消息气泡 */
:deep(.bubble-container[placement="end"]) {
  background-color: #626aef !important;
  color: white !important;
  box-shadow: 0 2px 10px rgba(98, 106, 239, 0.2) !important;
}

/* 头像样式优化 */
:deep(.bubble-avatar) {
  width: 42px !important;
  height: 42px !important;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1) !important;
}

/* 复制按钮样式优化 */
.copy-btn {
  transition: all 0.2s ease;
  opacity: 0.7;
}

.copy-btn:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 8px rgba(98, 106, 239, 0.3);
  opacity: 1;
}

/* Markdown内容样式优化 */
:deep(.markdown-body) {
  background-color: transparent !important;
  padding: 0 !important;
  font-size: 15px !important; 
  line-height: 1.6 !important;
}

:deep(.markdown-body h1, .markdown-body h2, .markdown-body h3) {
  font-size: 16px !important;
  margin: 12px 0 8px !important;
  font-weight: 600;
}

:deep(.markdown-body p) {
  margin: 8px 0 !important;
}

:deep(.markdown-body ul) {
  margin: 10px 0 !important;
  padding-left: 24px !important;
}

:deep(.markdown-body code) {
  background-color: #1e293b !important;
  color: #ffffff;
  padding: 2px 6px !important;
  border-radius: 4px !important;
  font-size: 0.9em !important;
}

:deep(.markdown-body pre) {
  background-color: #1e293b !important;
  color: #e2e8f0 !important;
  padding: 14px !important;
  border-radius: 8px !important;
  margin: 12px 0 !important;
  overflow-x: auto !important;
}

/* 推荐内容样式优化 */
.content-container-header {
  font-size: 12px;
  color: #94a3b8;
  margin-bottom: 8px;
  font-weight: 500;
  margin-top: 10px;
}

.content-borderless-container {
  user-select: none;
  padding: 14px 18px;
  cursor: pointer;
  transition: all 0.3s;
  border-radius: 12px;
  background-color: #ffffff;
  border: 1px solid #f1f5f9;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
  
  &:hover {
    background-color: #f8fafc;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    border-color: #e2e8f0;
  }
}
.footer {
  background-color: #f9fafb;
  background-image: 
    radial-gradient(#e2e8f0 0.5px, transparent 0.5px),
    radial-gradient(#e2e8f0 0.5px, #f9fafb 0.5px);
  background-size: 20px 20px;
  background-position: 0 0, 10px 10px;
}
.footer .el-sender {
  width: 100%;
  max-width: 800px;
  margin: auto;
  padding: 10px;
}
</style>
    