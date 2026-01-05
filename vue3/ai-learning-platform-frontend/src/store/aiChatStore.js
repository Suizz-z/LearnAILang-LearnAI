import { defineStore } from 'pinia';
import { ref, watch, computed } from 'vue';
import { chatApi } from '@/api/aiChat';

export const useChatStore = defineStore('chat', () => {

    const conversations = ref({}); 
    const activeConversationId = ref(''); // 当前激活的对话ID
    const closeStream = ref(null); // 流式请求关闭函数
    const messageHistory = ref([]); // 用于左侧列表展示

    // 获取当前激活的对话
    const activeConversation = computed(() => {
        return conversations.value[activeConversationId.value] || {
            messages: [],
            title: '新对话',
            content: '',
            currentResponse: '',
            loading: false,
            followUpQuestions: [],
            error: null
        };
    });

    // 格式化对话列表
    const formattedConversations = computed(() => {
        if (!messageHistory.value || !Array.isArray(messageHistory.value)) {
            return [];
        }
        const uniqueConvs = {};
        messageHistory.value.forEach(item => {
            if (item.conversation_id && !uniqueConvs[item.conversation_id]) {
                uniqueConvs[item.conversation_id] = {
                    id: item.conversation_id,
                    label: item.conversation_title || '未命名会话',
                    originalId: item.id,
                    userId: item.user_id
                };
            }
        });
        return Object.values(uniqueConvs).sort((a, b) => b.originalId - a.originalId);
    });

    // 监听激活对话变化，加载消息
    watch(activeConversationId, (newVal) => {
        if (newVal && !conversations.value[newVal]) {
            loadConversation(newVal);
        }
    }, { immediate: true });

    // 发送流式消息
    function sendStreamMessage() {
        const conv = activeConversation.value;
        if (!conv.content.trim() || conv.loading) return;

        conv.error = null;
        conv.currentResponse = '';
        conv.followUpQuestions = [];
        conv.loading = true;

        // 保存用户输入的内容
        const userInput = conv.content.trim();
        
        // 立即清空输入框
        conv.content = '';

        // 如果没有激活的对话，创建新对话
        let convId = activeConversationId.value;
        if (!convId) {
            // 生成临时ID
            convId = '';
            activeConversationId.value = convId;
            // 初始化新对话
            initConversation(convId, {
                title: userInput.substring(0, 20) || '未命名会话',
                content: '',
            });
            // 激活新对话
            activeConversation.value.loading = true;


        }

        // 添加用户消息到当前对话 - 关键修复：确保用户消息立即被添加
        const userMessage = {
            id: Date.now().toString(),
            role: 'user',
            content: userInput
        };
        
        // 确保对话对象存在
        if (!conversations.value[convId]) {
            initConversation(convId);
        }
        
        // 将用户消息添加到消息列表
        conversations.value[convId].messages.push(userMessage);

        // 添加临时变量保存新创建的会话ID
        let newConversationId = null;

        closeStream.value = chatApi.chatStream(
            convId,
            userInput,
            {
                onMessage: (text) => {
                    if (conversations.value[convId]) {
                        conversations.value[convId].currentResponse = text;
                    }
                },
                onStatus: (status, data) => {
                    if (status === 'created' && data.conversation_id) {
                        // 保存新ID
                        newConversationId = data.conversation_id;
                        // 更新对话ID映射
                        if (newConversationId !== convId) {
                            // 迁移对话数据到新ID
                            conversations.value[newConversationId] = conversations.value[convId];
                            delete conversations.value[convId];
                            activeConversationId.value = newConversationId;
                            convId = newConversationId;
                        }
                    }
                },
                onComplete: (fullText, data) => {
                    // 添加AI消息到当前对话
                    if (conversations.value[convId]) {
                        conversations.value[convId].messages.push({
                            id: data.id || Date.now().toString(),
                            role: 'assistant',
                            content: fullText
                        });
                        
                        // 如果创建了新对话，保存ID
                        if (newConversationId) {
                            saveChatID(newConversationId);
                        }
                        
                        conversations.value[convId].currentResponse = '';
                        conversations.value[convId].loading = false;
                        closeStream.value = null;
                    }
                },
                onFollowUp: (question) => {
                    if (conversations.value[convId]) {
                        conversations.value[convId].followUpQuestions.push(question);
                    }
                },
                onError: (err) => {
                    if (conversations.value[convId]) {
                        conversations.value[convId].error = err.message;
                        conversations.value[convId].loading = false;
                        closeStream.value = null;
                    }
                }
            }
        );
    }

    // 初始化对话
    function initConversation(convId, options = {}) {
        conversations.value[convId] = {
            messages: options.messages || [],
            title: options.title || '未命名会话',
            content: options.content || '',
            currentResponse: '',
            loading: false,
            followUpQuestions: [],
            error: null
        };
    }

    // 取消流式请求
    function cancelStream() {
        if (closeStream.value) {
            closeStream.value();
            closeStream.value = null;
            if (activeConversation.value) {
                activeConversation.value.loading = false;
            }
        }
    }

    // 使用推荐问题
    function useFollowUpQuestion(question) {
        if (activeConversation.value) {
            activeConversation.value.content = question;
        }
    }

    // 保存对话ID
    async function saveChatID(chatID) {
        const saveChatResponse = await chatApi.saveChatID(
            chatID,
            conversations.value[chatID]?.title || '新的会话',
            localStorage.getItem('user')
        );
        if (saveChatResponse.success) {
            console.log('对话ID保存成功');
            await getChatHistory();
        } else {
            console.error('对话ID保存失败:', saveChatResponse.error);
        }
    }

    // 获取对话历史
    async function getChatHistory() {
        const user_id = localStorage.getItem('user');
        if (!user_id) {
            console.error('用户ID不存在');
            return;
        }
        try {
            const chatHistoryResponse = await chatApi.getChatHistory(user_id);
            if (chatHistoryResponse.success) {
                messageHistory.value = chatHistoryResponse.data;
                console.log('对话历史获取成功:', messageHistory.value);
            } else {
                console.error('对话历史获取失败:', chatHistoryResponse.error);
            }
        } catch (err) {
            console.error('获取历史失败:', err);
        }
    }

    // 加载指定对话
    async function loadConversation(convId) {
        // 如果已加载过该对话，直接返回
        if (conversations.value[convId]) {
            return;
        }
        
        try {
            const response = await chatApi.getConversationMessages(convId);
            if (response.success) {
                // 按id升序排序
                const sortedMessages = [...response.data.data].sort((a, b) => {
                    return a.id.localeCompare(b.id);
                });
                
                // 初始化对话数据
                initConversation(convId, {
                    messages: sortedMessages,
                    title: response.data.title || '未命名会话'
                });
                
                console.log('加载对话成功:', convId);
            } else {
                console.error('获取对话消息失败:', response.error);
                // 即使加载失败也初始化一个空对话
                initConversation(convId);
            }
        } catch (err) {
            console.error('加载对话失败:', err);
            // 出错时初始化一个空对话
            initConversation(convId);
        }
    }

    // 创建新对话
    function createNewConversation() {
        // 取消当前可能的流
        if (closeStream.value) {
            cancelStream();
        }
        
        // 生成临时ID
        const newConvId = '';

        // 初始化新对话
        initConversation(newConvId, {
            content: '',
            loading: false
        });
        // 激活新对话
        activeConversationId.value = newConvId;
        
        return newConvId;
    }

    // 删除对话
    async function deleteConversation(convId) {
        try {
            const response = await chatApi.deleteConversation(convId);
            if (response.success) {
                console.log('删除对话成功:', response.data);
                // 从本地状态中移除对话
                delete conversations.value[convId];
                
                // 如果删除的是当前激活的对话
                if (convId === activeConversationId.value) {
                    // 获取剩余对话列表
                    const remainingConvs = Object.keys(conversations.value);
                    if (remainingConvs.length > 0) {
                        // 激活第一个剩余对话
                        activeConversationId.value = remainingConvs[0];
                    } else {
                        // 没有剩余对话，创建新对话
                        createNewConversation();
                    }
                }
                
                // 重新获取历史，更新左侧列表
                await getChatHistory();
            } else {
                console.error('删除对话失败:', response.error);
            }
        } catch (err) {
            console.error('删除对话失败:', err);
        }
    }
    
    // 更新对话标题
    async function updateConversationTitle(convId, newTitle) {
        try {
            const response = await chatApi.updateConversationTitle(convId, newTitle);
            if (response.success) {
                console.log('更新对话标题成功:', response.data);
                // 更新本地状态
                if (conversations.value[convId]) {
                    conversations.value[convId].title = newTitle;
                }
                // 刷新对话列表
                await getChatHistory();
            } else {
                console.error('更新对话标题失败:', response.error);
            }
        } catch (err) {
            console.error('更新对话标题失败:', err);
        }
    }

    return {
        conversations,
        activeConversationId,
        activeConversation,
        sendStreamMessage,
        cancelStream,
        useFollowUpQuestion,
        getChatHistory,
        formattedConversations,
        loadConversation,
        deleteConversation,
        updateConversationTitle,
        createNewConversation
    };
});
    