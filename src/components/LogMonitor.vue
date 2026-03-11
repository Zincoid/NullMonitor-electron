<template>
  <div class="log-monitor">
    <div class="toolbar">
      <span>服务器端点: {{ serverUrl }}</span>
      <!-- 连接控制按钮 -->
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

      <!-- 新增：设置按钮 -->
      <button class="settings-btn" @click="openSettings">设置</button>

      <!-- 发送消息区域 -->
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
          {{ status !== 2 ? "未连接" : "调用" }}
        </button>
      </div>
    </div>

    <!-- 日志显示区域 -->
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

    <!-- 设置弹窗 -->
    <div v-if="showSettings" class="settings-modal" @click.self="closeSettings">
      <div class="settings-dialog">
        <h3>设置</h3>
        <div class="form-item">
          <label>服务器端点：</label>
          <input
            type="text"
            v-model="tempServerUrl"
            placeholder="例如 ws://example.com/endpoint"
          />
        </div>
        <div class="form-item">
          <label>Token：</label>
          <input
            type="text"
            v-model="tempToken"
            placeholder="登录 http://nullbot.zincoid.online/ 获取"
          />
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
      // 从 localStorage 读取初始值，若无则使用默认值
      serverUrl:
        localStorage.getItem("log-monitor-serverUrl") ||
        "ws://nullbot.zincoid.online/ws",
      token:
        localStorage.getItem("log-monitor-token") ||
        "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJpZCI6MjY2MDE4MTE1NCwidHlwZSI6MSwiZXhwIjoxNzczMzM5NDAyfQ.ZCM4v5Vs7MKTB5wQW1tHj0tSCbadncnThqJFBLnyVdTUWc2e61hYUfzCmaQ1wY5xHcETq7D88DkqW3-ixZ5LZMEUt0Q3YnmniC9UUePvC5bj99lQt03EgM4YuaKVyb9VLQIFU6PAt2jC7V3YH_yWHIqwmet7AgfGAcBEvEqNCH5u65nRHLE7ZB5D4KvTdtjYdqiFup6MQS1EF5Da-115xTCDKLmh493Qfew_Ba2u7qRSIoYzALbx0ZCGeaGJ4XQ9uoTdlFq6lSHk90if6yXCJsuxcgOrDcJGbIMrSLMmDJHHMl3wri_5LuGDwT0dS-0zYMHsFMfCNYtMRps50UPgWg",
      stompClient: null,
      status: 0, // 0: 未连接, 1: 连接中, 2: 已连接
      // userId: 0,
      logs: [],
      sendText: "",
      retryCount: 0,
      maxRetries: 3,
      // 设置弹窗相关
      showSettings: false,
      tempToken: "",
      tempServerUrl: "",
    };
  },
  watch: {
    // userId(newVal) {
    //   this.$emit('update:userId', newVal);
    // },
    serverUrl(newVal) {
      this.$emit("update:server-url", newVal);
    },
    status(newVal) {
      this.$emit("update:status", newVal);
    },
  },
  methods: {
    // 打开设置弹窗，将当前值填入临时变量
    openSettings() {
      this.tempToken = this.token;
      this.tempServerUrl = this.serverUrl;
      this.showSettings = true;
    },
    // 关闭弹窗（不保存）
    closeSettings() {
      this.showSettings = false;
    },
    // 保存设置
    saveSettings() {
      // 更新正式数据
      this.token = this.tempToken;
      this.serverUrl = this.tempServerUrl;
      // 保存到 localStorage
      localStorage.setItem("log-monitor-token", this.token);
      localStorage.setItem("log-monitor-serverUrl", this.serverUrl);
      // 如果当前已连接 自动断开（因为连接参数改变）
      if (this.status !== 0) {
        this.disconnect();
        this.addLog({
          time: new Date().toLocaleString(),
          level: "WARN",
          message: "连接参数已修改 请重新连接",
        });
      }
      // 手动触发父更新事件
      this.$emit("update:token", this.token);
      this.$emit("update:server-url", this.serverUrl);
      // 关闭弹窗
      this.closeSettings();
    },

    // 连接 WebSocket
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

        onStompError: (frame) => {
          const errorMsg = frame.headers["message"] || "Unknown STOMP error";
          this.addLog({
            time: new Date().toLocaleString(),
            level: "ERROR",
            message: `STOMP 错误: ${errorMsg}`,
          });
          // 判断是否为认证/权限错误
          const isAuthError =
            errorMsg.includes("Invalid Token") ||
            errorMsg.includes("Invalid Admin") ||
            errorMsg.includes("No Token")
          if (isAuthError) {
            // 认证错误直接断开，不再重试
            this.disconnect();
            // 额外提示用户检查 Token
            this.addLog({
              time: new Date().toLocaleString(),
              level: "WARN",
              message: "请检查 Token 是否正确或重新获取",
            });
          } else {
            // 其他 STOMP 错误，按重试次数处理
            if (++this.retryCount >= this.maxRetries) {
              this.disconnect();
            }
          }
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

    // 断开连接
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

    // 清空日志
    clearLogs() {
      this.logs = [];
    },

    // 添加日志并自动滚动到底部
    addLog(log) {
      this.logs.push(log);
      this.$nextTick(() => {
        const container = this.$refs.logContainer;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      });
    },

    // 根据日志级别返回颜色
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

    // 发送指令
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
    // 组件挂载前触发父组件更新事件确保初始值同步
    // this.$emit("update:userId", this.userId);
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
  flex-wrap: wrap;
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

/* 连接按钮 */
.connect-btn {
  background: #2e7d32;
}
.connect-btn:hover:not(:disabled) {
  background: #1b5e20;
  color: #f0f0f0;
}

/* 断开按钮 */
.disconnect-btn {
  background: #c5442a;
}
.disconnect-btn:hover:not(:disabled) {
  background: #a33c22;
  color: #f0f0f0;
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