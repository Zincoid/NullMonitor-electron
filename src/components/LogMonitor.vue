<template>
  <div class="log-monitor">
    <div class="toolbar">
      <span>服务器端点: {{ serverUrl }}</span>
      <!-- 为各按钮添加独立类名，便于分别控制颜色 -->
      <button class="connect-btn" @click="connect" :disabled="status !== 0">
        连接
      </button>
      <button
        class="disconnect-btn"
        @click="disconnect"
        :disabled="status !== 2"
      >
        断开
      </button>
      <button class="clear-btn" @click="clearLogs">清空</button>

      <!-- 发送消息区域：右对齐 -->
      <div class="send-area">
        <input
          type="text"
          v-model="sendText"
          placeholder="输入指令..."
          :disabled="status !== 2"
          @keyup.enter="sendInvoke"
        />
        <button
          class="send-btn"
          @click="sendInvoke"
          :disabled="status !== 2 || !sendText.trim()"
        >
          {{ this.status !== 2 ? "未连接" : "调用" }}
        </button>
      </div>
    </div>

    <div class="log-container" ref="logContainer">
      <div
        v-for="(log, index) in logs"
        :key="index"
        class="log-entry"
        :class="{ 'log-error': log.level === 'ERROR' }"
      >
        <span class="log-time">{{ log.time }}</span>
        <span class="log-level" :style="{ color: getLevelColor(log.level) }"
          >[{{ log.level }}]</span
        >
        <span class="log-message">{{ log.message }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import { Client } from "@stomp/stompjs";

export default {
  name: "LogMonitor",
  data() {
    return {
      serverUrl: "ws://nullbot.zincoid.online/ws",
      token: "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJpZCI6MjY2MDE4MTE1NCwidHlwZSI6MSwiZXhwIjoxNzczMzM5NDAyfQ.ZCM4v5Vs7MKTB5wQW1tHj0tSCbadncnThqJFBLnyVdTUWc2e61hYUfzCmaQ1wY5xHcETq7D88DkqW3-ixZ5LZMEUt0Q3YnmniC9UUePvC5bj99lQt03EgM4YuaKVyb9VLQIFU6PAt2jC7V3YH_yWHIqwmet7AgfGAcBEvEqNCH5u65nRHLE7ZB5D4KvTdtjYdqiFup6MQS1EF5Da-115xTCDKLmh493Qfew_Ba2u7qRSIoYzALbx0ZCGeaGJ4XQ9uoTdlFq6lSHk90if6yXCJsuxcgOrDcJGbIMrSLMmDJHHMl3wri_5LuGDwT0dS-0zYMHsFMfCNYtMRps50UPgWg",
      stompClient: null,
      status: 0, // 0: 未连接, 1: 连接中, 2: 已连接
      logs: [],
      sendText: "",
      retryCount: 0, // 当前重试次数
      maxRetries: 3, // 最大重试次数
    };
  },
  methods: {
    connect() {
      if (this.status !== 0) return;
      this.status = 1;

      this.stompClient = new Client({
        brokerURL: this.serverUrl,
        connectHeaders: {
          token: `Bearer ${this.token}`,
        },
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        connectionTimeout: 5000,
        reconnectDelay: 1000,
        debug: (msg) => {
          console.log(msg);
        },

        onConnect: () => {
          this.retryCount = 0; // 连接成功 重置计数器
          this.status = 2;
          this.addLog({
            time: new Date().toLocaleString(),
            level: "CONNECTED",
            message: "已连接到服务器",
          });
          // 订阅日志主题
          this.stompClient.subscribe("/topic/log", (message) => {
            try {
              const logData = JSON.parse(message.body);
              this.addLog({
                time: new Date().toLocaleString(),
                level: logData.level || "INFO",
                message: logData.message,
              });
            } catch (e) {
              this.addLog({
                time: new Date().toLocaleString(),
                level: "INFO",
                message: message.body,
              });
            }
          });
          // 订阅私有调用响应队列
          this.stompClient.subscribe("/user/queue/invoke", (message) => {
            try {
              const result = JSON.parse(message.body);
              const level = result.code === 200 ? "INFO" : "ERROR";
              let displayMsg = result.message;
              if (result.data && result.data.result) {
                displayMsg += `: ${result.data.result}`;
              }
              this.addLog({
                time: new Date().toLocaleString(),
                level: level,
                message: displayMsg,
              });
            } catch (e) {
              this.addLog({
                time: new Date().toLocaleString(),
                level: "ERROR",
                message: `解析调用响应失败: ${e.message}`,
              });
            }
          });
        },

        onHeartbeatReceived: () => {
          this.retryCount = 0;
          this.addLog({
            time: new Date().toLocaleString(),
            level: "INFO",
            message: "心跳已接收",
          });
        },

        onHeartbeatLost: () => {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "WARN",
            message: "心跳已丢失",
          });
          if (++this.retryCount >= this.maxRetries) this.disconnect();
        },

        // onDisconnect: () => {
        //   this.status = 0;
        //   this.addLog({
        //     time: new Date().toLocaleString(),
        //     level: "DISCONNECTED",
        //     message: "连接已断开",
        //   });
        // },

        onStompError: (frame) => {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: `STOMP 错误: ${frame.headers["message"]}`,
          });
          if (++this.retryCount >= this.maxRetries) this.disconnect();
        },

        onWebSocketError: (event) => {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: "WebSocket 错误: " + (event.message || "Unknown error."),
          });
          if (++this.retryCount >= this.maxRetries) this.disconnect();
        },
      });

      this.stompClient.activate();
    },

    disconnect() {
      if (this.stompClient && this.status !== 0) {
        this.stompClient.deactivate();
        this.stompClient = null;
        if (this.status === 1) {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: "连接已失败",
          });
        } else {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "DISCONNECTED",
            message: "连接已断开",
          });
        }
        this.retryCount = 0;
        this.status = 0;
      }
    },

    clearLogs() {
      this.logs = [];
    },

    addLog(log) {
      this.logs.push(log);
      this.$nextTick(() => {
        const container = this.$refs.logContainer;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      });
    },

    getLevelColor(level) {
      switch (level) {
        case "CONNECTED":
          return "#77d452";
        case "DISCONNECTED":
          return "#f48771";
        case "ERROR":
          return "#c5442a";
        case "WARN":
          return "#cca700";
        case "INFO":
          return "#75beff";
        default:
          return "#c61ef0";
      }
    },

    sendInvoke() {
      if (!this.stompClient || this.status !== 2 || !this.sendText.trim())
        return;

      this.addLog({
        time: new Date().toLocaleString(),
        level: "INFO",
        message: "正在调用: " + this.sendText,
      });

      this.stompClient.publish({
        destination: "/ws/invoke",
        body: this.sendText,
        headers: { "content-type": "text/plain" },
      });

      // 清空输入框
      // this.sendText = "";
    },
  },
  beforeUnmount() {
    if (this.stompClient) {
      this.stompClient.deactivate();
    }
  },
};
</script>

<style scoped>
.log-monitor {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #1e1e1e;
  padding: 10px;
}

.toolbar {
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.toolbar span {
  color: #9cdcfe;
  font-size: 13px;
}
/* 基础按钮样式 — 移除了背景色，由各独立类控制，增加过渡效果 */
.toolbar button,
.send-area .send-btn {
  border: none;
  color: white;
  padding: 4px 10px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 12px;
  transition: background-color 0.2s, color 0.2s;
}

/* 连接按钮 — 绿色 */
.connect-btn {
  background: #2e7d32;
}
.connect-btn:hover:not(:disabled) {
  background: #1b5e20;
  color: #f0f0f0;
}

/* 断开按钮 — 红色 */
.disconnect-btn {
  background: #c5442a;
}
.disconnect-btn:hover:not(:disabled) {
  background: #a33c22;
  color: #f0f0f0;
}

/* 清空按钮 — 橙色 */
.clear-btn {
  background: #ed6a02;
}
.clear-btn:hover:not(:disabled) {
  background: #b85e00;
  color: #f0f0f0;
}

/* 调用按钮 — 蓝色（原为绿色，现改为蓝色） */
.send-area .send-btn {
  background: #0e639c; /* 蓝色调 */
}
.send-area .send-btn:hover:not(:disabled) {
  background: #0b4f7a;
  color: #f0f0f0;
}

/* 禁用样式 — 统一灰色，确保优先级覆盖所有彩色背景 */
.toolbar button:disabled,
.send-area .send-btn:disabled {
  background: #3a3a3a !important;
  color: #777 !important;
  cursor: not-allowed;
}
.toolbar button:disabled:hover,
.send-area .send-btn:disabled:hover {
  background: #3a3a3a !important;
  color: #777 !important;
}

.send-area {
  display: flex;
  gap: 5px;
  margin-left: auto;
}
.send-area input {
  background: #3a3a3a;
  border: 1px solid #555;
  color: #d4d4d4;
  padding: 4px 8px;
  border-radius: 3px;
  font-size: 12px;
  width: 250px;
}
.send-area input:disabled {
  background: #2a2a2a;
  color: #777;
  border-color: #444;
}
/* 调用按钮原有样式已合并到上方，此处不再重复定义背景 */

.log-container {
  flex: 1;
  overflow-y: auto;
  background: #252526;
  border: 1px solid #3a3a3a;
  padding: 8px;
  font-family: "Consolas", "Courier New", monospace;
  font-size: 12px;
  overflow-y: auto;
}
.log-container::-webkit-scrollbar {
  display: none;
}
.log-entry {
  margin-bottom: 2px;
  white-space: pre-wrap;
  word-break: break-all;
}
.log-time {
  color: #fcfcfc81;
  margin-right: 8px;
}
.log-level {
  font-weight: bold;
  margin-right: 8px;
}
.log-error {
  background-color: rgba(244, 135, 113, 0.1);
}
.log-message {
  color: #d4d4d4;
}
</style>