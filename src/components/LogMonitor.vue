<!-- components/LogMonitor.vue (完整修改后) -->
<template>
  <div class="log-monitor" :class="{ 'mini-mode': miniMode }" :style="{ position: miniMode ? 'relative' : 'static' }">
    <!-- 工具栏（迷你模式下隐藏） -->
    <div class="toolbar" v-if="!miniMode">
      <span>服务器: {{ serverUrl }}</span>
      <button class="action-btn" :class="{
        'connect-btn': status === 0,
        'disconnect-btn': status === 2,
        'connecting-btn': status === 1,
      }" @click="handleConnectDisconnect" :disabled="status === 1">
        {{ connectButtonText }}
      </button>
      <button class="settings-btn" @click="openSettings">设置</button>
      <button class="clear-btn" @click="clearLogs">清空</button>
      <div class="auto-scroll-toggle">
        <label>
          <input type="checkbox" v-model="autoScroll" />
          自动滚动
        </label>
      </div>
      <div class="send-area">
        <input type="text" v-model="sendText" placeholder="输入指令..." :disabled="status !== 2"
          @keyup.enter="sendInvoke" />
        <button class="send-btn" @click="sendInvoke" :disabled="status !== 2 || !sendText.trim()">
          {{ status !== 2 ? "未连接" : "调用" }}
        </button>
      </div>
    </div>

    <!-- 日志显示区域 -->
    <div class="log-container" ref="logContainer" :class="{ 'no-drag': miniMode }">
      <div v-for="(log, index) in logs" :key="index" class="log-entry" :class="{ 'log-error': log.level === 'ERROR' }">
        <span class="log-time">{{ log.time }}</span>
        <span class="log-level" :style="{ color: getLevelColor(log.level) }">[{{ log.level }}]</span>
        <span class="log-message">{{ log.message }}</span>
      </div>
    </div>

    <!-- 迷你模式下的控制按钮（新增锁定按钮） -->
    <template v-if="miniMode">
      <!-- 退出按钮（左上角），锁定时隐藏 -->
      <div v-if="!locked" class="mini-exit-button" @click="exitMiniMode" title="退出迷你模式">
        ⤢
      </div>
      <!-- 拖动按钮（右上角），锁定时隐藏 -->
      <div v-if="!locked" class="drag-handle" title="拖动此区域移动窗口">
        ⠿
      </div>
      <!-- 锁定/解锁按钮（左下角），始终显示 -->
      <div class="mini-lock-button" :class="{ locked: locked }" @click="toggleLock" title="锁定/解锁窗口点击穿透">
        {{ locked ? '🔒' : '🔓' }}
      </div>
    </template>

    <!-- 设置弹窗 -->
    <div v-if="showSettings" class="settings-modal" @click.self="closeSettings">
      <div class="settings-dialog">
        <h3>设置</h3>
        <div class="form-item">
          <label>Server URL：</label>
          <input type="text" v-model="tempServerUrl" placeholder="例如 ws://example.com/endpoint" />
        </div>
        <div class="form-item">
          <label>Token：</label>
          <input type="text" v-model="tempToken" placeholder="登录 http://nullbot.zincoid.online/ 获取" />
        </div>
        <div class="form-item">
          <label>Mini Opacity：{{ miniOpacity.toFixed(2) }}</label>
          <input type="range" min="0.1" max="1.0" step="0.05" v-model.number="miniOpacity" @input="onOpacityChange" />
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
  props: {
    miniMode: { type: Boolean, default: false }
  },
  data() {
    return {
      userId: null,
      userName: null,
      sessionId: null,
      serverUrl: localStorage.getItem("log-monitor-serverUrl") || "ws://nullbot.zincoid.online/ws",
      token: localStorage.getItem("log-monitor-token") || "",
      stompClient: null,
      status: 0,
      logs: [],
      sendText: "",
      retryCount: 0,
      maxRetries: 3,
      showSettings: false,
      tempToken: "",
      tempServerUrl: "",
      autoScroll: localStorage.getItem("log-monitor-autoScroll") !== "false",
      miniOpacity: parseFloat(localStorage.getItem("log-monitor-miniOpacity")) || 1.0,
      locked: false, // 新增：锁定状态
    };
  },
  computed: {
    connectButtonText() {
      if (this.status === 0) return "连接";
      if (this.status === 1) return "连接中...";
      return "断开";
    },
  },
  watch: {
    userId(newVal) { this.$emit("update:user-id", newVal); },
    userName(newVal) { this.$emit("update:user-name", newVal); },
    serverUrl(newVal) { this.$emit("update:server-url", newVal); },
    status(newVal) { this.$emit("update:status", newVal); },
    autoScroll(newVal) { localStorage.setItem("log-monitor-autoScroll", newVal); },
    miniMode(newVal, oldVal) {
      if (newVal === oldVal) return;
      if (newVal) {
        this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: "已进入迷你模式 (拖动下方: 移动; 左上按钮: 退出; 右上按钮: 锁定/解锁)" });
      } else {
        // 退出迷你模式时，确保锁定模式关闭
        if (this.locked) this.toggleLock();
        this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: "已退出迷你模式" });
      }
    },
  },
  methods: {
    onOpacityChange() {
      localStorage.setItem("log-monitor-miniOpacity", this.miniOpacity);
      this.$emit("update:mini-opacity", this.miniOpacity);
    },
    handleConnectDisconnect() {
      if (this.status === 0) this.connect();
      else if (this.status === 2) this.disconnect();
    },
    openSettings() {
      this.tempToken = this.token;
      this.tempServerUrl = this.serverUrl;
      this.showSettings = true;
    },
    closeSettings() { this.showSettings = false; },
    saveSettings() {
      this.token = this.tempToken;
      this.serverUrl = this.tempServerUrl;
      localStorage.setItem("log-monitor-token", this.token);
      localStorage.setItem("log-monitor-serverUrl", this.serverUrl);
      if (this.status !== 0) {
        this.disconnect();
        this.addLog({ time: new Date().toLocaleString(), level: "WARN", message: "连接参数已修改 请重新连接" });
      }
      this.closeSettings();
    },
    connect() {
      if (this.status !== 0) return;
      this.status = 1;
      this.stompClient = new Client({
        brokerURL: this.serverUrl,
        connectHeaders: { token: `Bearer ${this.token}` },
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        connectionTimeout: 5000,
        reconnectDelay: 1000,
        debug: (msg) => console.log(msg),
        onConnect: () => {
          this.retryCount = 0;
          this.status = 2;
          this.addLog({ time: new Date().toLocaleString(), level: "CONNECTED", message: "已连接到服务器" });
          this.stompClient.subscribe("/topic/log", (message) => {
            try {
              const logData = JSON.parse(message.body);
              this.addLog({ time: new Date().toLocaleString(), level: logData.level || "INFO", message: logData.message });
            } catch (e) {
              this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: message.body });
            }
          });
          this.stompClient.subscribe("/user/queue/invoke", (message) => {
            try {
              const result = JSON.parse(message.body);
              const level = result.code === 200 ? "INFO" : "ERROR";
              let displayMsg = result.message;
              if (result.data && result.data.result) displayMsg += `\n${result.data.result}`;
              this.addLog({ time: new Date().toLocaleString(), level: level, message: displayMsg });
            } catch (e) {
              this.addLog({ time: new Date().toLocaleString(), level: "ERROR", message: `解析调用响应失败 - ${e.message}` });
            }
          });
          this.stompClient.subscribe("/user/queue/info", (message) => {
            try {
              const result = JSON.parse(message.body);
              this.userId = result.userId;
              this.userName = result.userName;
              this.sessionId = result.sessionId;
            } catch (e) {
              this.addLog({ time: new Date().toLocaleString(), level: "ERROR", message: `解析登入信息失败 - ${e.message}` });
            }
          });
          this.stompClient.publish({ destination: "/ws/info" });
        },
        onHeartbeatReceived: () => { this.retryCount = 0; this.$emit('heartbeat-received'); },
        onHeartbeatLost: () => {
          this.addLog({ time: new Date().toLocaleString(), level: "WARN", message: "心跳已丢失" });
          if (++this.retryCount >= this.maxRetries) this.disconnect();
          this.$emit('heartbeat-lost');
        },
        onStompError: (frame) => {
          const errorMsg = frame.headers["message"] || "Unknown STOMP error";
          this.addLog({ time: new Date().toLocaleString(), level: "ERROR", message: `STOMP 错误: ${errorMsg}` });
          const isAuthError = errorMsg.includes("Invalid Token") || errorMsg.includes("Invalid Admin") || errorMsg.includes("No Token");
          if (isAuthError) {
            this.disconnect();
            this.addLog({ time: new Date().toLocaleString(), level: "WARN", message: "请检查 Token 是否正确或重新获取" });
          } else {
            if (++this.retryCount >= this.maxRetries) this.disconnect();
          }
        },
        onWebSocketError: (event) => {
          this.addLog({ time: new Date().toLocaleString(), level: "ERROR", message: "WebSocket 错误: " + (event.message || "Unknown WS error") });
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
          this.addLog({ time: new Date().toLocaleString(), level: "ERROR", message: "连接已失败" });
        } else {
          this.userId = null; this.userName = null; this.sessionId = null;
          this.addLog({ time: new Date().toLocaleString(), level: "DISCONNECTED", message: "连接已断开" });
        }
        this.retryCount = 0;
        this.status = 0;
      }
    },
    clearLogs() { this.logs = []; },
    addLog(log) {
      this.logs.push(log);
      if (this.autoScroll) {
        this.$nextTick(() => { const container = this.$refs.logContainer; if (container) container.scrollTop = container.scrollHeight; });
      }
    },
    getLevelColor(level) {
      switch (level) {
        case "CONNECTED": return "#77d452";
        case "DISCONNECTED": return "#f48771";
        case "ERROR": return "#c5442a";
        case "WARN": return "#cca700";
        case "INFO": return "#75beff";
        default: return "#c61ef0";
      }
    },
    sendInvoke() {
      if (!this.stompClient || this.status !== 2 || !this.sendText.trim()) return;
      this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: "正在调用: " + this.sendText });
      this.stompClient.publish({ destination: "/ws/invoke", body: this.sendText, headers: { "content-type": "text/plain" } });
    },
    exitMiniMode() { this.$emit('exit-mini'); },
    // 新增：切换锁定模式
    toggleLock() {
      this.locked = !this.locked;
      // 通知主进程启用/禁用锁定模式（点击穿透）
      if (window.electronAPI?.setLockedMode) {
        window.electronAPI.setLockedMode(this.locked);
      }
      // 如果退出锁定，确保鼠标事件恢复正常（主进程会自动处理，但这里加一条提示）
      if (!this.locked) {
        this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: "窗口已解锁" });
      } else {
        this.addLog({ time: new Date().toLocaleString(), level: "INFO", message: "窗口已锁定 (应用区域点击穿透)" });
      }
    },
  },
  beforeMount() {
    this.$emit("update:server-url", this.serverUrl);
    this.$emit("update:status", this.status);
    this.$emit("update:mini-opacity", this.miniOpacity);
  },
  beforeUnmount() {
    if (this.stompClient) this.stompClient.deactivate();
    // 确保退出时关闭锁定模式
    if (this.locked && window.electronAPI?.setLockedMode) {
      window.electronAPI.setLockedMode(false);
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
  transition: padding 0.2s;
}

.log-monitor.mini-mode {
  padding: 0;
  position: relative;
}

.log-monitor.mini-mode .toolbar {
  display: none;
}

.log-container {
  flex: 1;
  overflow-y: auto;
  background: #252526;
  border: 1px solid #3a3a3a;
  padding: 8px;
  font-family: "Consolas", "Courier New", monospace;
  font-size: 12px;
  -webkit-app-region: no-drag;
}

.log-monitor.mini-mode .log-container::-webkit-scrollbar {
  display: none;
}

.log-container::-webkit-scrollbar {
  width: 8px;
  background: #2a2a2a;
}

.log-container::-webkit-scrollbar-thumb {
  background: #4a4a4a;
  border-radius: 4px;
}

.log-container::-webkit-scrollbar-thumb:hover {
  background: #5a5a5a;
}

.toolbar {
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: nowrap;
  overflow: hidden;
  white-space: nowrap;
}

.toolbar span {
  color: #9cdcfe;
  font-size: 13px;
}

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

.connect-btn {
  background: #2e7d32;
}

.connect-btn:hover:not(:disabled) {
  background: #1b5e20;
  color: #f0f0f0;
}

.disconnect-btn {
  background: #c5442a;
}

.disconnect-btn:hover:not(:disabled) {
  background: #a33c22;
  color: #f0f0f0;
}

.connecting-btn {
  background: #ffb74d;
  color: #1e1e1e;
  cursor: not-allowed;
}

.connecting-btn:disabled {
  opacity: 0.7;
}

.clear-btn {
  background: #ed6a02;
}

.clear-btn:hover:not(:disabled) {
  background: #b85e00;
  color: #f0f0f0;
}

.settings-btn {
  background: #8a2be2;
}

.settings-btn:hover:not(:disabled) {
  background: #6a1b9a;
  color: #f0f0f0;
}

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

.send-area .send-btn {
  background: #0e639c;
}

.send-area .send-btn:hover:not(:disabled) {
  background: #0b4f7a;
  color: #f0f0f0;
}

.toolbar button:disabled,
.send-area .send-btn:disabled {
  background: #3a3a3a !important;
  color: #777 !important;
  cursor: not-allowed;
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

/* 迷你模式下的通用按钮样式 */
.mini-exit-button,
.mini-lock-button {
  position: absolute;
  width: 24px;
  height: 24px;
  background: rgba(60, 60, 60, 0.8);
  color: #fff;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  cursor: pointer;
  user-select: none;
  z-index: 100;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.mini-exit-button {
  left: 8px;
  top: 8px;
}

.drag-handle {
  position: absolute;
  bottom: 8px;
  left: 8px;
  right: 8px;
  width: auto;
  height: 24px;
  background: rgba(60, 60, 60, 0.8);
  color: #fff;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  user-select: none;
  z-index: 100;
  opacity: 0;
  transition: opacity 0.3s ease;
  -webkit-app-region: drag;  /* 可拖动区域 */
  cursor: grab;
}

.mini-lock-button {
  right: 8px;
  top: 8px;
}

.mini-lock-button.locked {
  background: rgba(100, 100, 100, 0.9);
}

/* 锁定时红色背景 */
.log-monitor.mini-mode:hover .mini-exit-button,
.log-monitor.mini-mode:hover .drag-handle,
.log-monitor.mini-mode:hover .mini-lock-button {
  opacity: 0.6;
}

.mini-exit-button:hover,
.drag-handle:hover,
.mini-lock-button:hover {
  opacity: 1 !important;
  background: rgba(100, 100, 100, 0.9);
}

.drag-handle:active {
  cursor: grabbing;
}

/* 设置弹窗 */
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

.form-item input[type="text"] {
  width: 100%;
  background: #3a3a3a;
  border: 1px solid #555;
  color: #d4d4d4;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 13px;
  box-sizing: border-box;
}

.form-item input[type="range"] {
  width: 100%;
  margin: 5px 0;
  cursor: pointer;
  background: #3a3a3a;
  height: 4px;
  border-radius: 2px;
}

.form-item input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #0e639c;
  cursor: pointer;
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