<template>
  <div class="log-monitor">
    <div class="toolbar">
      <span>日志服务器: {{ serverUrl }}</span>
      <button @click="connect" :disabled="connected">连接</button>
      <button @click="disconnect" :disabled="!connected">断开</button>
      <button @click="clearLogs">清空</button>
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
export default {
  name: "LogMonitor",
  data() {
    return {
      serverUrl: "ws://101.200.136.96:80/logs", // 替换为你的 Spring Boot WebSocket 地址
      socket: null,
      connected: false,
      logs: [], // 存储日志 { time, level, message }
    };
  },
  methods: {
    connect() {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) return;
      this.socket = new WebSocket(this.serverUrl);

      this.socket.onopen = () => {
        this.connected = true;
        this.addLog({
          time: new Date().toLocaleString(),
          level: "INFO",
          message: "已连接到日志服务器",
        });
      };

      this.socket.onmessage = (event) => {
        try {
          // 假设服务器发送 JSON 格式日志
          const logData = JSON.parse(event.data);
          this.addLog({
            time: new Date().toLocaleString(),
            level: logData.level || "INFO",
            message: logData.message,
          });
        } catch (e) {
          // 纯文本处理
          this.addLog({
            time: new Date().toLocaleString(),
            level: "INFO",
            message: event.data,
          });
        }
      };

      this.socket.onerror = (error) => {
        this.addLog({
          time: new Date().toLocaleString(),
          level: "ERROR",
          message: "WebSocket Error: " + (error.message === undefined ? "未知错误" : error.message),
        });
      };

      this.socket.onclose = () => {
        this.connected = false;
        this.addLog({
          time: new Date().toLocaleString(),
          level: "INFO",
          message: "连接已断开",
        });
        this.socket = null;
      };
    },
    disconnect() {
      if (this.socket) {
        this.socket.close();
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
        case "ERROR":
          return "#f48771";
        case "WARN":
          return "#cca700";
        case "INFO":
          return "#75beff";
        default:
          return "#cccccc";
      }
    },
  },
  beforeUnmount() {
    if (this.socket) {
      this.socket.close();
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
}
.toolbar span {
  color: #9cdcfe;
  font-size: 13px;
}
.toolbar button {
  background: #0e639c;
  border: none;
  color: white;
  padding: 4px 10px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 12px;
}
.toolbar button:disabled {
  background: #3a3a3a;
  cursor: not-allowed;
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
.log-entry {
  margin-bottom: 2px;
  white-space: pre-wrap;
  word-break: break-all;
}
.log-time {
  color: #6a9955;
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