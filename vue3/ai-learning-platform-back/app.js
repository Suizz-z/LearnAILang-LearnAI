import { CozeAPI } from "@coze/api";
import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const loadDotEnv = () => {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(currentDir, ".env"),
    path.resolve(currentDir, "..", ".env"),
  ];
  const envPath = candidates.find((p) => fsSync.existsSync(p));
  if (!envPath) return;
  const raw = fsSync.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = String(line || "").trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
};

loadDotEnv();

const apiClient = new CozeAPI({
  token: process.env.COZE_TOKEN || process.env.COZE_API_TOKEN || "",
  baseURL: "https://api.coze.cn",
});

if (!apiClient.token) {
  throw new Error(
    "Missing COZE_TOKEN (or COZE_API_TOKEN) environment variable. Put it in your shell env or in a .env file (project root or ai-learning-platform-back)."
  );
}

const passwordOverrideFilePath = path.resolve(
  currentDir,
  "password_overrides.json"
);
let passwordOverrideCache = null;
let passwordOverrideWriteQueue = Promise.resolve();

const ensurePasswordOverrideCache = async () => {
  if (passwordOverrideCache) return passwordOverrideCache;
  try {
    const raw = await fs.readFile(passwordOverrideFilePath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.items) {
      passwordOverrideCache = parsed;
      return passwordOverrideCache;
    }
  } catch {}
  passwordOverrideCache = { version: 1, items: {} };
  return passwordOverrideCache;
};

const queueWritePasswordOverrides = async (nextCache) => {
  passwordOverrideCache = nextCache;
  passwordOverrideWriteQueue = passwordOverrideWriteQueue.then(() =>
    fs.writeFile(
      passwordOverrideFilePath,
      JSON.stringify(passwordOverrideCache),
      "utf8"
    )
  );
  return passwordOverrideWriteQueue;
};

const createPasswordOverrideRecord = (plainPassword, userId) => {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(plainPassword || ""), salt, 64);
  return {
    user_id: userId ? String(userId) : "",
    salt: salt.toString("base64"),
    hash: hash.toString("base64"),
    updated_at: new Date().toISOString(),
  };
};

const verifyPasswordOverrideRecord = (plainPassword, record) => {
  const saltB64 = record?.salt || "";
  const hashB64 = record?.hash || "";
  if (!saltB64 || !hashB64) return false;
  const salt = Buffer.from(String(saltB64), "base64");
  const expected = Buffer.from(String(hashB64), "base64");
  const actual = crypto.scryptSync(String(plainPassword || ""), salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
};

const allowedOrigins = new Set(
  (
    process.env.CORS_ORIGINS ||
    "http://localhost,http://127.0.0.1,http://localhost:5173,http://localhost:8090,http://127.0.0.1:5173,http://127.0.0.1:8090"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const pickAllowedOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return "";
  return allowedOrigins.has(origin) ? origin : "";
};

const app = express();
app.use(bodyParser.json());

// 解决跨域问题（关键）
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      return callback(null, allowedOrigins.has(origin));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"], // 添加可能需要的头部
    credentials: true, // 允许携带凭证
  })
);

app.use(express.json());

app.get("/api/register", async (req, res) => {
  const { username, email, phone, password } = req.query;
  const register_time = new Date().toLocaleString();
  console.log(username, email, phone, register_time);

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7526134534849478719",
      parameters: {
        avatar: "/uploads/avatars/john.jpg",
        email: email,
        input: "",
        last_login_time: "",
        nickname: username,
        password: password,
        phone: phone,
        register_time: register_time,
        status: 0,
        user_id: 0,
        username: username,
      },
    });
    console.log(cozeWorkFlows);

    const rawData = cozeWorkFlows.data;
    const parsedData = JSON.parse(rawData);

    const filteredData = Object.fromEntries(
      Object.entries(parsedData).filter(([key, value]) => value.trim() !== "")
    );

    res.status(200).json({
      success: true,
      data: filteredData,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/login", async (req, res) => {
  const { phone, password } = req.query;
  console.log(phone);

  const phoneClean = String(phone || "").trim();
  const passwordPlain = String(password || "");
  try {
    const overrides = await ensurePasswordOverrideCache();
    const record = overrides.items?.[phoneClean];
    if (record) {
      const ok = verifyPasswordOverrideRecord(passwordPlain, record);
      if (!ok || !record.user_id) {
        return res.status(200).json({
          success: true,
          data: { key0: false, data: "" },
        });
      }

      const uidRaw = String(record.user_id);
      const uid = /^\d+$/.test(uidRaw) ? Number(uidRaw) : uidRaw;
      return res.status(200).json({
        success: true,
        data: { key0: true, data: JSON.stringify([{ user_id: uid }]) },
      });
    }
  } catch (e) {}

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7526503661074563098",
      parameters: {
        login: false,
        password: passwordPlain,
        phone: phoneClean,
      },
    });
    console.log(cozeWorkFlows);

    const rawData = cozeWorkFlows.data;
    const parsedData = JSON.parse(rawData);

    res.status(200).json({
      success: true,
      data: parsedData,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/createStudyPath", async (req, res) => {
  const { target_knowledge, user_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7527147627440504866",
      parameters: {
        target_knowledge: target_knowledge,
        user_id: user_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/searchPath", async (req, res) => {
  const { user_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7527876337634705471",
      parameters: {
        user_id: user_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/deletePath", async (req, res) => {
  const { path_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7527973846171910194",
      parameters: {
        path_id: path_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/searchCatalogs", async (req, res) => {
  const { path_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7528628267222319114",
      parameters: {
        path_id: path_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/creatContent", async (req, res) => {
  const { catalog_id, path_id } = req.query;

  if (!catalog_id) {
    return res.status(400).json({
      success: false,
      error: "缺少必要参数: catalog_id",
    });
  }

  if (!path_id) {
    return res.status(400).json({
      success: false,
      error: "缺少必要参数: path_id",
    });
  }

  console.log(`获取目录内容: catalog_id=${catalog_id}, path_id=${path_id}`);
  req.setTimeout(300000); // 5分钟超时

  // 判断是否像是代码开头
  const isCodeStart = (text) => {
    return /^(\s{4}|\t|import\s|def\s|class\s|public\s|#include\s|const\s|let\s|function\s|System\.out|printf|std::|<html|SELECT\s)/i.test(
      text
    );
  };

  // 语言识别函数
  const guessLanguage = (code) => {
    const patterns = [
      { lang: "python", regex: /(import |def |class |print\(|np\.)/ },
      { lang: "java", regex: /(public |class |System\.out|import java)/ },
      { lang: "javascript", regex: /(function |const |let |console\.log)/ },
      { lang: "c++", regex: /(#include|std::|int main)/ },
      { lang: "c", regex: /(#include|printf|scanf)/ },
      { lang: "bash", regex: /(^\$ |ls |cd |pwd|echo)/ },
      { lang: "json", regex: /^\s*\{/ },
      { lang: "html", regex: /^\s*<(!DOCTYPE|html|head|body|div)/ },
      { lang: "sql", regex: /^\s*(SELECT|INSERT|UPDATE|DELETE)/i },
    ];

    for (const { lang, regex } of patterns) {
      if (regex.test(code)) return lang;
    }
    return "plaintext";
  };

  try {
    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    const allowedOrigin = pickAllowedOrigin(req);
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    }
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.flushHeaders();

    const workflowStream = await apiClient.workflows.runs.stream({
      workflow_id: "7529453795445735463",
      parameters: {
        catalog_id: catalog_id,
        path_id: path_id,
      },
    });

    let inCodeBlock = false;
    let currentLang = "plaintext";

    for await (const event of workflowStream) {
      switch (event.event) {
        case "Message": {
          let content = event.data.content;

          // 判断是否是代码段开始
          if (isCodeStart(content) && !inCodeBlock) {
            currentLang = guessLanguage(content);
            content = `\`\`\`${currentLang}\n` + content;
            inCodeBlock = true;
          } else if (
            !isCodeStart(content) &&
            inCodeBlock &&
            content.trim() === ""
          ) {
            content = "\n```\n" + content;
            inCodeBlock = false;
            currentLang = "plaintext";
          }

          // 转义换行
          const escaped = content.replace(/\n/g, "\\n").replace(/\r/g, "\\r");

          res.write(
            `event: message\ndata: ${JSON.stringify({
              type: "chunk",
              content: escaped,
            })}\n\n`
          );
          break;
        }

        case "Done":
          // 如果结束时仍在代码块中，关闭代码块
          if (inCodeBlock) {
            res.write(
              `event: message\ndata: ${JSON.stringify({
                type: "chunk",
                content: "\\n```\\n",
              })}\n\n`
            );
            inCodeBlock = false;
          }

          res.write(
            `event: done\ndata: ${JSON.stringify({
              type: "complete",
            })}\n\n`
          );
          break;

        case "Error":
          res.write(
            `event: error\ndata: ${JSON.stringify({
              type: "error",
              message: event.data.error_message,
            })}\n\n`
          );
          break;

        case "Interrupt":
          res.write(
            `event: interrupt\ndata: ${JSON.stringify({
              type: "interrupt",
              node: event.data.node_title,
            })}\n\n`
          );
          break;
      }

      if (typeof res.flush === "function") {
        res.flush();
      }
    }

    res.write(`event: close\ndata: {}\n\n`);
    res.end();
  } catch (error) {
    console.error("Coze API 流式请求出错:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: "服务器内部错误",
      });
    } else {
      res.write(
        `event: error\ndata: ${JSON.stringify({
          type: "fatal",
          message: error.message,
        })}\n\n`
      );
      res.end();
    }
  }
});

app.get("/api/addNotes", async (req, res) => {
  const {
    userId,
    pathId,
    catalogId,
    title,
    content,
    knowledgePath,
    createTime,
  } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7529479272890236969",
      parameters: {
        catalog_id: catalogId,
        content: content,
        knowledge_path: knowledgePath,
        path_id: pathId,
        remark: "Null",
        title: title,
        user_id: userId,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/searchNotes", async (req, res) => {
  const { user_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7529816821441675327",
      parameters: {
        user_id: user_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/deleteNotes", async (req, res) => {
  const { note_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7529819253869887497",
      parameters: {
        note_id: note_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/createProblem", async (req, res) => {
  const { topic, type, diffculty, count } = req.query;
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7530232119001874470",
      parameters: {
        count: count,
        diffculty: diffculty,
        topic: topic,
        type: type,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/saveProblem", async (req, res) => {
  const {
    analysis,
    answer_record,
    difficulty,
    knowledge_points,
    question_count,
    score,
    user_id,
  } = req.query;
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7530452173630193703",
      parameters: {
        analysis: analysis,
        answer_record: answer_record,
        difficulty: difficulty,
        knowledge_points: knowledge_points,
        question_count: question_count,
        score: score,
        user_id: user_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/searchProblem", async (req, res) => {
  const { user_id } = req.query;

  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7530538545560371240",
      parameters: {
        user_id: user_id,
      },
    });

    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/analysisProblem", async (req, res) => {
  const { record_id } = req.query;
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7530564332368478271",
      parameters: {
        record_id: record_id,
      },
    });

    console.log(cozeWorkFlows);
    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/chat", async (req, res) => {
  const { conversation_id, content } = req.query;

  try {
    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    const allowedOrigin = pickAllowedOrigin(req);
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    }
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.flushHeaders();

    // 创建流式聊天会话 (符合 StreamChatReq 接口)
    const chatStream = await apiClient.chat.stream({
      bot_id: "7540981290536157203",
      user_id: "123456654321",
      conversation_id: conversation_id || "",

      additional_messages: [
        {
          content: content,
          content_type: "text",
          role: "user",
          type: "question",
        },
      ],
    });

    // 处理流式事件 (符合 StreamChatData 类型)
    for await (const event of chatStream) {
      switch (event.event) {
        // 聊天状态事件
        case "conversation.chat.created":
        case "conversation.chat.in_progress":
        case "conversation.chat.completed":
        case "conversation.chat.failed":
        case "conversation.chat.requires_action":
          res.write(`event: ${event.event}\n`);
          res.write(`data: ${JSON.stringify(event.data)}\n\n`);
          break;

        // 消息内容事件
        case "conversation.message.delta":
        case "conversation.message.completed":
          // 处理不同类型的内容
          let content = "";
          if (event.data.content_type === "text") {
            content = event.data.content;
          } else if (event.data.content_type === "object_string") {
            // 处理多模态内容
            try {
              const objContent = JSON.parse(event.data.content);
              content = objContent
                .map((item) => {
                  if (item.type === "text") return item.text;
                  if (item.type === "image")
                    return `[图片: ${item.file_url || item.file_id}]`;
                  if (item.type === "file")
                    return `[文件: ${item.file_url || item.file_id}]`;
                  return "";
                })
                .join("\n");
            } catch (e) {
              content = event.data.content;
            }
          }

          res.write(`event: ${event.event}\n`);
          res.write(
            `data: ${JSON.stringify({
              id: event.data.id,
              role: event.data.role,
              type: event.data.type,
              content: content,
              content_type: event.data.content_type,
            })}\n\n`
          );
          break;

        // 特殊事件
        case "done":
          res.write(`event: done\ndata: {}\n\n`);
          break;

        case "error":
          res.write(`event: error\ndata: ${JSON.stringify(event.data)}\n\n`);
          break;
      }

      // 刷新缓冲区
      if (typeof res.flush === "function") {
        res.flush();
      }
    }

    res.end();
  } catch (error) {
    console.error("Coze API 流式请求出错:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: "服务器内部错误",
      });
    } else {
      // 如果已经开始流式响应，发送错误事件
      res.write(
        `event: error\ndata: ${JSON.stringify({
          code: 500,
          msg: error.message,
        })}\n\n`
      );
      res.end();
    }
  }
});

app.get("/api/getChatMessages", async (req, res) => {
  const { conversation_id } = req.query;
  console.log(conversation_id);
  try {
    const chatInfo = await apiClient.conversations.messages.list(
      conversation_id
    );

    console.log(chatInfo);
    res.status(200).json({
      success: true,
      data: chatInfo,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/saveChatID", async (req, res) => {
  const { conversation_id, conversation_title, user_id } = req.query;
  console.log(conversation_id, conversation_title, user_id);
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7531653475832119323",
      parameters: {
        conversation_id: conversation_id,
        conversation_title: conversation_title,
        user_id: user_id,
      },
    });

    console.log(cozeWorkFlows);
    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/getChatHistory", async (req, res) => {
  const { user_id } = req.query;
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7531963518238621748",
      parameters: {
        user_id: user_id,
      },
    });

    console.log(cozeWorkFlows);
    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/delChatHistory", async (req, res) => {
  const { conversation_id } = req.query;
  console.log(conversation_id);
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7532094700167266356",
      parameters: {
        conversation_id: conversation_id,
      },
    });

    console.log(cozeWorkFlows);
    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/updateChatHistory", async (req, res) => {
  const { conversation_id, conversation_title } = req.query;

  console.log(conversation_id);
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.create({
      workflow_id: "7525707547437842483",
      parameters: {
        conversation_id: conversation_id,
        conversation_title: conversation_title,
      },
    });

    console.log(cozeWorkFlows);
    res.status(200).json({
      success: true,
      data: cozeWorkFlows.data,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

app.get("/api/recentSummary", async (req, res) => {
  const { user_id } = req.query;

  req.setTimeout(300000); // 5分钟超时

  try {
    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    const allowedOrigin = pickAllowedOrigin(req);
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    }
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.flushHeaders();

    const workflowStream = await apiClient.workflows.runs.stream({
      workflow_id: "7543614612013760563",
      parameters: {
        user_id: user_id,
      },
    });

    for await (const event of workflowStream) {
      switch (event.event) {
        case "Message": {
          let content = event.data.content;
          // 转义换行
          const escaped = content.replace(/\n/g, "\\n").replace(/\r/g, "\\r");

          res.write(
            `event: message\ndata: ${JSON.stringify({
              type: "chunk",
              content: escaped,
            })}\n\n`
          );
          break;
        }

        case "Done":
          res.write(
            `event: done\ndata: ${JSON.stringify({
              type: "complete",
            })}\n\n`
          );
          break;

        case "Error":
          res.write(
            `event: error\ndata: ${JSON.stringify({
              type: "error",
              message: event.data.error_message,
            })}\n\n`
          );
          break;

        case "Interrupt":
          res.write(
            `event: interrupt\ndata: ${JSON.stringify({
              type: "interrupt",
              node: event.data.node_title,
            })}\n\n`
          );
          break;
      }

      if (typeof res.flush === "function") {
        res.flush();
      }
    }

    res.write(`event: close\ndata: {}\n\n`);
    res.end();
  } catch (error) {
    console.error("Coze API 流式请求出错:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: "服务器内部错误",
      });
    } else {
      res.write(
        `event: error\ndata: ${JSON.stringify({
          type: "fatal",
          message: error.message,
        })}\n\n`
      );
      res.end();
    }
  }
});
app.get("/api/changePassword", async (req, res) => {
  const { phone, new_password, user_id } = req.query;
  const phoneClean = String(phone || "").trim();
  const newPasswordPlain = String(new_password || "");
  if (!phoneClean || !newPasswordPlain.trim()) {
    return res.status(400).json({
      success: false,
      error: "缺少必要参数",
    });
  }
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.stream({
      workflow_id: "7586586314428104714",
      parameters: {
        phone: phoneClean,
        password: String(newPasswordPlain || "").trim(),
      },
    });
    const resultData = [];
    for await (const chunk of cozeWorkFlows) {
      console.log("当前分片数据：", chunk);
      resultData.push(chunk);
    }
    console.log("完整数据：", resultData);
    const ok = resultData.some(
      (item) => item?.event === "Message" && item?.data?.node_title === "输出"
    );
    if (ok) {
      try {
        const overrides = await ensurePasswordOverrideCache();
        overrides.items = overrides.items || {};
        overrides.items[phoneClean] = createPasswordOverrideRecord(
          String(newPasswordPlain || "").trim(),
          user_id
        );
        await queueWritePasswordOverrides(overrides);
      } catch (e) {}
    }
    res.status(200).json({
      success: true,
      data: resultData,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});
app.get("/api/studyState", async (req, res) => {
  const { catalog_id, is_learn_completed } = req.query;
  try {
    const cozeWorkFlows = await apiClient.workflows.runs.stream({
      workflow_id: "7586957103639855130",
      parameters: {
        catalog_id: catalog_id,
        is_learn_completed: is_learn_completed,
      },
    });
    const resultData = [];
    for await (const chunk of cozeWorkFlows) {
      console.log("当前分片数据：", chunk);
      resultData.push(chunk);
    }
    console.log("完整数据：", resultData);
    res.status(200).json({
      success: true,
      data: resultData,
    });
  } catch (error) {
    console.error("Coze API 请求出错:", error);
    res.status(500).json({
      success: false,
      error: "服务器内部错误",
    });
  }
});

const PORT = 8081;
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
