import axios from 'axios';

// 创建axios实例，配置后端基础地址
const request = axios.create({
  baseURL: 'http://localhost:8081',  // 后端服务地址
  timeout: 90000  // 请求超时时间
});

// 请求拦截器（可选，如添加token）
request.interceptors.request.use(
  (config) => {
    // 示例：添加认证token
    // config.headers.Authorization = `Bearer ${localStorage.getItem('token')}`;
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器（可选，统一处理错误）
request.interceptors.response.use(
  (response) => {
    return response.data;  // 直接返回后端数据，简化前端处理
  },
  (error) => {
    if (import.meta?.env?.DEV) {
      console.error('请求错误：', error);
    }
    return Promise.reject(error);
  }
);

export const streamRequest = (url, onMessage, onError, onComplete) => {
  const fullUrl = `${request.defaults.baseURL}${url}`;
  const eventSource = new EventSource(fullUrl);
  
  let isClosed = false;
  
  // 关闭连接函数
  const close = () => {
    if (!isClosed) {
      eventSource.close();
      isClosed = true;
    }
  };
  
  // 消息事件处理
  eventSource.addEventListener('message', (event) => {
    try {
      const parsedData = JSON.parse(event.data);
      if (parsedData.type === 'chunk') {
        // 处理转义字符
        const content = parsedData.content.replace(/\\n/g, '\n').replace(/\\r/g, '\r');
        onMessage(content);
      }
    } catch (error) {
      console.error('解析消息失败:', error);
    }
  });
  
  // 自定义事件处理
  eventSource.addEventListener('done', (event) => {
    try {
      const parsedData = JSON.parse(event.data);
      if (parsedData.type === 'complete') {
        onComplete?.();
        close();
      }
    } catch (error) {
      console.error('解析完成事件失败:', error);
    }
  });
  
  eventSource.addEventListener('error', (event) => {
    try {
      const parsedData = JSON.parse(event.data);
      let errorMessage = '流式请求错误';
      
      if (parsedData.type === 'error') {
        errorMessage = parsedData.message || errorMessage;
      } else if (parsedData.type === 'fatal') {
        errorMessage = `严重错误: ${parsedData.message}`;
      }
      
      onError?.(new Error(errorMessage));
      close();
    } catch (parseError) {
      onError?.(new Error('未知错误'));
      close();
    }
  });
  
  eventSource.addEventListener('interrupt', (event) => {
    try {
      const parsedData = JSON.parse(event.data);
      const nodeName = parsedData.node || '未知节点';
      onError?.(new Error(`流程中断于: ${nodeName}`));
      close();
    } catch (error) {
      onError?.(new Error('流程中断'));
      close();
    }
  });
  
  eventSource.addEventListener('close', () => {
    close();
  });
  
  // 处理网络错误
  eventSource.onerror = (err) => {
    if (eventSource.readyState === EventSource.CLOSED) {
      // 正常关闭，不触发错误
      return;
    }
    
    console.error('EventSource 错误:', err);
    onError?.(new Error('连接中断'));
    close();
  };
  
  return close;
};

export const chatStreamRequest = (url, params, callbacks) => {
  const { onMessage, onStatus, onError, onComplete, onFollowUp } = callbacks;
  
  // 构建带参数的URL
  const urlParams = new URLSearchParams(params);
  const fullUrl = `${request.defaults.baseURL}${url}?${urlParams.toString()}`;
  
  const eventSource = new EventSource(fullUrl);
  let isClosed = false;
  let currentMessage = ''; // 用于拼接增量消息
  
  // 关闭连接函数
  const close = () => {
    if (!isClosed) {
      eventSource.close();
      isClosed = true;
    }
  };
  
  // 处理聊天状态事件
  eventSource.addEventListener('conversation.chat.created', (event) => {
    try {
      const data = JSON.parse(event.data);
      onStatus?.('created', data);
    } catch (error) {
      console.error('解析created事件失败:', error);
    }
  });
  
  eventSource.addEventListener('conversation.chat.in_progress', (event) => {
    try {
      const data = JSON.parse(event.data);
      onStatus?.('in_progress', data);
    } catch (error) {
      console.error('解析in_progress事件失败:', error);
    }
  });
  
  // 处理消息增量事件
  eventSource.addEventListener('conversation.message.delta', (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.content_type === 'text') {
        currentMessage += data.content;
        onMessage?.(currentMessage);
      }
    } catch (error) {
      console.error('解析delta事件失败:', error);
    }
  });
  
  // 处理完成的消息
  eventSource.addEventListener('conversation.message.completed', (event) => {
    try {
      const data = JSON.parse(event.data);
      // 处理回答类型消息
      if (data.type === 'answer') {
        currentMessage = data.content;
        onMessage?.(currentMessage);
      }
      // 处理跟进问题
      if (data.type === 'follow_up') {
        onFollowUp?.(data.content);
      }
    } catch (error) {
      console.error('解析completed事件失败:', error);
    }
  });
  
  // 处理聊天完成事件
  eventSource.addEventListener('conversation.chat.completed', (event) => {
    try {
      const data = JSON.parse(event.data);
      onStatus?.('completed', data);
      onComplete?.(currentMessage, data);
      close();
    } catch (error) {
      console.error('解析chat.completed事件失败:', error);
    }
  });
  
  // 处理结束事件
  eventSource.addEventListener('done', () => {
    close();
  });
  
  // 错误处理
  eventSource.addEventListener('error', (event) => {
    try {
      const data = JSON.parse(event.data);
      onError?.(new Error(data.last_error?.msg || '请求发生错误'));
    } catch (error) {
      onError?.(new Error('未知错误'));
    }
    close();
  });
  
  // 网络错误处理
  eventSource.onerror = (err) => {
    if (eventSource.readyState === EventSource.CLOSED) {
      return;
    }
    console.error('EventSource 错误:', err);
    onError?.(new Error('连接中断，请重试'));
    close();
  };
  
  return close;
};

export default request;
