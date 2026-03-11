<template>
  <div id="app">
    <div class="title-bar" @mousedown="dragWindow">
      <span class="title">Null Monitor v1.0.0 - {{childServerUrl}} [{{ statusText }}]</span>
      <div class="window-controls">
        <button @click="minimizeWindow">─</button>
        <button @click="closeWindow">✕</button>
      </div>
    </div>
    <!-- 使用子组件并监听事件 -->
    <LogMonitor
      ref="logMonitor"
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
      // childUserId: "",
      childServerUrl: "",
      childStatus: 0, // 0:未连接, 1:连接中, 2:已连接
    };
  },
  computed: {
    statusText() {
      const map = ["未连接", "连接中", "已连接"];
      return map[this.childStatus] || "未知";
    },
  },
  methods: {
    // 事件处理方法
    // handleUserIdUpdate(val) {
    //   this.childUserId = val;
    // },
    handleServerUrlUpdate(val) {
      this.childServerUrl = val;
    },
    handleStatusUpdate(val) {
      this.childStatus = val;
    },
    // 窗口控制方法
    minimizeWindow() {
      window.electronAPI.minimizeWindow();
    },
    closeWindow() {
      window.electronAPI.closeWindow();
    },
    dragWindow() {},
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
}
.title {
  font-size: 14px;
  font-weight: 500;
}
.window-controls {
  -webkit-app-region: no-drag;
}
.window-controls button {
  background: none;
  border: none;
  color: #cccccc;
  font-size: 16px;
  margin-left: 8px;
  cursor: pointer;
  outline: none;
  width: 24px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  border-radius: 3px;
}
.window-controls button:hover {
  background: #3a3a3a;
}
.window-controls button:last-child:hover {
  background: #c42b1c;
  color: white;
}
</style>
