<template>
  <div id="app">
    <div class="title-bar">
      <span class="title">Null Monitor v1.0.0 - {{ childUserId ? `${childUserName}(${childUserId})` : '' }} [{{ statusText }}]</span>
      <div class="window-controls">
        <!-- 置顶按钮 -->
        <button 
          @click="toggleAlwaysOnTop" 
          :class="{ active: isAlwaysOnTop }"
          title="窗口置顶"
        >📌</button>
        <button @click="minimizeWindow">─</button>
        <button @click="closeWindow">✕</button>
      </div>
    </div>
    <LogMonitor
      ref="logMonitor"
      class="log-monitor"
      @update:user-id="handleUserIdUpdate"
      @update:user-name="handleUserNameUpdate"
      @update:token="handleTokenUpdate"
      @update:server-url="handleServerUrlUpdate"
      @update:status="handleStatusUpdate"
      @update:logs="handleLogsUpdate"
    />
  </div>
</template>

<script>
import LogMonitor from "./components/LogMonitor.vue";

export default {
  name: "App",
  components: { LogMonitor },
  data() {
    return {
      childUserId: null,
      childUserName: null,
      childServerUrl: "",
      childStatus: 0, // 0:未连接, 1:连接中, 2:已连接
      isAlwaysOnTop: false, // 窗口置顶状态
    };
  },
  computed: {
    statusText() {
      const map = ["未连接", "连接中", "已连接"];
      return map[this.childStatus] || "未知";
    },
  },
  methods: {
    handleUserIdUpdate(val) {
      this.childUserId = val;
    },
    handleUserNameUpdate(val) {
      this.childUserName = val;
    },
    handleServerUrlUpdate(val) {
      this.childServerUrl = val;
    },
    handleStatusUpdate(val) {
      this.childStatus = val;
    },
    handleTokenUpdate() {},
    handleLogsUpdate() {},
    
    minimizeWindow() {
      window.electronAPI.minimizeWindow();
    },
    closeWindow() {
      window.electronAPI.closeWindow();
    },
    // 新增：切换窗口置顶
    toggleAlwaysOnTop() {
      const newState = !this.isAlwaysOnTop;
      // 调用 Electron 主进程暴露的方法，设置窗口置顶状态
      if (window.electronAPI && window.electronAPI.setAlwaysOnTop) {
        window.electronAPI.setAlwaysOnTop(newState);
        this.isAlwaysOnTop = newState;
      } else {
        console.warn('electronAPI.setAlwaysOnTop 未定义，请在主进程中实现');
        // 可降级为仅本地状态切换（UI演示）
        // this.isAlwaysOnTop = newState;
      }
    },
  },
};
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
  overflow: hidden;
}

#app {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #1e1e1e;
  color: #d4d4d4;
  overflow: hidden;
}

.title-bar {
  height: 30px;
  background: #2d2d2d;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  -webkit-app-region: drag;
  user-select: none;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  z-index: 10;
}

.title {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: calc(100% - 160px); /* 为三个按钮预留更多空间 */
}

.window-controls {
  -webkit-app-region: no-drag;
  display: flex;
  align-items: center;
  gap: 6px; /* 按钮间间距稍增大 */
}

.window-controls button {
  background: none;
  border: none;
  color: #cccccc;
  font-size: 16px;
  cursor: pointer;
  outline: none;
  width: 28px;
  height: 24px;    /* 从 28px 减小为 24px */
  line-height: 24px; /* 与高度一致，确保文字垂直居中 */
  text-align: center;
  border-radius: 4px;
  transition: background-color 0.2s;
  padding: 0;
  /* 移除 margin-left，使用 gap 统一控制间距 */
}

.window-controls button:hover {
  background: #3a3a3a;
}

/* 置顶按钮激活状态 */
.window-controls button.active {
  background: #3a3a3a;
  color: white;
}

.window-controls button:last-child:hover {
  background: #c42b1c;
  color: white;
}

.log-monitor {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>