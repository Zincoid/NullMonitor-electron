<template>
  <div class="log-monitor">
    <div class="toolbar">
      <span>服务器: {{ serverUrl }}</span>
      <!-- 合并后的连接/断开按钮 -->
      <button class="action-btn" :class="{
        'connect-btn': status === 0,
        'disconnect-btn': status === 2,
        'connecting-btn': status === 1,
      }" @click="handleConnectDisconnect" :disabled="status === 1">
        {{ connectButtonText }}
      </button>
      <button class="settings-btn" @click="openSettings">设置</button>
      <button class="clear-btn" @click="clearLogs">清空</button>

      <!-- 自动滚动开关 -->
      <div class="auto-scroll-toggle">
        <label>
          <input type="checkbox" v-model="autoScroll" />
          自动滚动
        </label>
      </div>

      <!-- 发送消息区域 -->
      <div class="send-area">
        <input type="text" v-model="sendText" placeholder="输入指令..." :disabled="status !== 2"
          @keyup.enter="sendInvoke" />
        <button class="send-btn" @click="sendInvoke" :disabled="status !== 2 || !sendText.trim()">
          {{ status !== 2 ? "未连接" : "调用" }}
        </button>
      </div>
    </div>

    <!-- 日志显示区域 -->
    <div class="log-container" ref="logContainer">
      <div v-for="(log, index) in logs" :key="index" class="log-entry" :class="{ 'log-error': log.level === 'ERROR' }">
        <span class="log-time">{{ log.time }}</span>
        <span class="log-level" :style="{ color: getLevelColor(log.level) }">[{{ log.level }}]</span>
        <span class="log-message">{{ log.message }}</span>
      </div>
    </div>

    <!-- 设置弹窗 -->
    <div v-if="showSettings" class="settings-modal" @click.self="closeSettings">
      <div class="settings-dialog">
        <h3>设置</h3>
        <div class="form-item">
          <label>Server：</label>
          <input type="text" v-model="tempServerUrl" placeholder="例如 ws://example.com/endpoint" />
        </div>
        <div class="form-item">
          <label>Token：</label>
          <input type="text" v-model="tempToken" placeholder="登录 http://nullbot.zincoid.online/ 获取" />
        </div>
        <div class="dialog-actions">
          <button @click="saveSettings" class="save-btn">保存</button>
          <button @click="closeSettings" class="cancel-btn">取消</button>
        </div>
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
      userId: null,
      userName: null,
      sessionId: null,
      serverUrl:
        localStorage.getItem("log-monitor-serverUrl") || "ws://nullbot.zincoid.online/ws",
      token:
        localStorage.getItem("log-monitor-token") || "",
      stompClient: null,
      status: 0, // 0: 未连接, 1: 连接中, 2: 已连接
      logs: [],
      sendText: "",
      retryCount: 0,
      maxRetries: 3,
      showSettings: false,
      tempToken: "",
      tempServerUrl: "",
      // 新增：自动滚动开关，从 localStorage 读取默认值
      autoScroll: localStorage.getItem("log-monitor-autoScroll") !== "false", // 默认 true
    };
  },
  computed: {
    // 合并按钮的文本
    connectButtonText() {
      if (this.status === 0) return "连接";
      if (this.status === 1) return "连接中...";
      return "断开";
    },
  },
  watch: {
    userId(newVal) {
      this.$emit("update:user-id", newVal);
    },
    userName(newVal) {
      this.$emit("update:user-name", newVal);
    },
    serverUrl(newVal) {
      this.$emit("update:server-url", newVal);
    },
    status(newVal) {
      this.$emit("update:status", newVal);
    },
    // 监听 autoScroll 变化，保存到 localStorage
    autoScroll(newVal) {
      localStorage.setItem("log-monitor-autoScroll", newVal);
    },
  },
  methods: {
    // 处理连接/断开按钮点击
    handleConnectDisconnect() {
      if (this.status === 0) {
        this.connect();
      } else if (this.status === 2) {
        this.disconnect();
      }
    },

    openSettings() {
      this.tempToken = this.token;
      this.tempServerUrl = this.serverUrl;
      this.showSettings = true;
    },
    closeSettings() {
      this.showSettings = false;
    },
    saveSettings() {
      this.token = this.tempToken;
      this.serverUrl = this.tempServerUrl;
      localStorage.setItem("log-monitor-token", this.token);
      localStorage.setItem("log-monitor-serverUrl", this.serverUrl);
      if (this.status !== 0) {
        this.disconnect();
        this.addLog({
          time: new Date().toLocaleString(),
          level: "WARN",
          message: "连接参数已修改 请重新连接",
        });
      }
      this.closeSettings();
    },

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
          this.retryCount = 0;
          this.status = 2;
          this.addLog({
            time: new Date().toLocaleString(),
            level: "CONNECTED",
            message: "已连接到服务器",
          });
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
          this.stompClient.subscribe("/user/queue/invoke", (message) => {
            try {
              const result = JSON.parse(message.body);
              const level = result.code === 200 ? "INFO" : "ERROR";
              let displayMsg = result.message;
              if (result.data && result.data.result) {
                displayMsg += `\n${result.data.result}`;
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
                message: `解析调用响应失败 - ${e.message}`,
              });
            }
          });
          this.stompClient.subscribe("/user/queue/info", (message) => {
            try {
              const result = JSON.parse(message.body);
              this.userId = result.userId;
              this.userName = result.userName;
              this.sessionId = result.sessionId;
            } catch (e) {
              this.addLog({
                time: new Date().toLocaleString(),
                level: "ERROR",
                message: `解析登入信息失败 - ${e.message}`,
              });
            }
          });

          // 主动请求用户信息
          this.stompClient.publish({
            destination: "/ws/info",
          });
        },

        // 在 methods 外部（或内部）的 stompClient 配置中
        onHeartbeatReceived: () => {
          this.retryCount = 0;
          // this.addLog({
          //   time: new Date().toLocaleString(),
          //   level: "INFO",
          //   message: "心跳已接收",
          // });
          this.$emit('heartbeat-received');  // 新增：通知父组件心跳收到
        },

        onHeartbeatLost: () => {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "WARN",
            message: "心跳已丢失",
          });
          if (++this.retryCount >= this.maxRetries) this.disconnect();
          this.$emit('heartbeat-lost');      // 新增：通知父组件心跳丢失
        },

        onStompError: (frame) => {
          const errorMsg = frame.headers["message"] || "Unknown STOMP error";
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: `STOMP 错误: ${errorMsg}`,
          });
          const isAuthError =
            errorMsg.includes("Invalid Token") ||
            errorMsg.includes("Invalid Admin") ||
            errorMsg.includes("No Token");
          if (isAuthError) {
            this.disconnect();
            this.addLog({
              time: new Date().toLocaleString(),
              level: "WARN",
              message: "请检查 Token 是否正确或重新获取",
            });
          } else {
            if (++this.retryCount >= this.maxRetries) {
              this.disconnect();
            }
          }
        },

        onWebSocketError: (event) => {
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: "WebSocket 错误: " + (event.message || "Unknown WS error"),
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
          this.userId = null;
          this.userName = null;
          this.sessionId = null;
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
      // 仅当 autoScroll 为 true 时自动滚动
      if (this.autoScroll) {
        this.$nextTick(() => {
          const container = this.$refs.logContainer;
          if (container) {
            container.scrollTop = container.scrollHeight;
          }
        });
      }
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
    },
  },
  beforeMount() {
    this.$emit("update:server-url", this.serverUrl);
    this.$emit("update:status", this.status);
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
  flex-wrap: nowrap;
  /* 改为 nowrap，禁止换行 */
  overflow: hidden;
  /* 允许水平滚动 */
  white-space: nowrap;
  /* 防止内部文本换行（可选） */
}

.toolbar span {
  color: #9cdcfe;
  font-size: 13px;
}

/* 基础按钮样式 */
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

/* 连接按钮样式（状态0） */
.connect-btn {
  background: #2e7d32;
}

.connect-btn:hover:not(:disabled) {
  background: #1b5e20;
  color: #f0f0f0;
}

/* 断开按钮样式（状态2） */
.disconnect-btn {
  background: #c5442a;
}

.disconnect-btn:hover:not(:disabled) {
  background: #a33c22;
  color: #f0f0f0;
}

/* 连接中按钮样式（状态1） */
.connecting-btn {
  background: #ffb74d;
  color: #1e1e1e;
  cursor: not-allowed;
}

.connecting-btn:disabled {
  opacity: 0.7;
}

/* 清空按钮 */
.clear-btn {
  background: #ed6a02;
}

.clear-btn:hover:not(:disabled) {
  background: #b85e00;
  color: #f0f0f0;
}

/* 设置按钮 */
.settings-btn {
  background: #8a2be2;
}

.settings-btn:hover:not(:disabled) {
  background: #6a1b9a;
  color: #f0f0f0;
}

/* 自动滚动开关样式 */
.auto-scroll-toggle {
  display: flex;
  align-items: center;
  color: #d4d4d4;
  font-size: 12px;
  margin-left: 4px;
}

.auto-scroll-toggle input {
  margin-right: 4px;
  cursor: pointer;
}

/* 调用按钮 */
.send-area .send-btn {
  background: #0e639c;
}

.send-area .send-btn:hover:not(:disabled) {
  background: #0b4f7a;
  color: #f0f0f0;
}

/* 禁用按钮样式 */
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

.log-container {
  flex: 1;
  overflow-y: auto;
  background: #252526;
  border: 1px solid #3a3a3a;
  padding: 8px;
  font-family: "Consolas", "Courier New", monospace;
  font-size: 12px;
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

/* 设置弹窗样式 */
.settings-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.settings-dialog {
  background: #2d2d2d;
  border-radius: 6px;
  padding: 20px;
  width: 400px;
  max-width: 90%;
  color: #e0e0e0;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.5);
}

.settings-dialog h3 {
  margin-top: 0;
  margin-bottom: 20px;
  color: #9cdcfe;
  font-size: 16px;
  font-weight: normal;
}

.form-item {
  margin-bottom: 15px;
}

.form-item label {
  display: block;
  margin-bottom: 5px;
  font-size: 13px;
  color: #aaa;
}

.form-item input {
  width: 100%;
  background: #3a3a3a;
  border: 1px solid #555;
  color: #d4d4d4;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 13px;
  box-sizing: border-box;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.dialog-actions button {
  border: none;
  color: white;
  padding: 6px 16px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 13px;
  transition: background-color 0.2s;
}

.save-btn {
  background: #0e639c;
}

.save-btn:hover {
  background: #0b4f7a;
}

.cancel-btn {
  background: #6b6b6b;
}

.cancel-btn:hover {
  background: #5a5a5a;
}
</style>