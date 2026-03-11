<template>
  <div id="app">
    <!-- 自定义标题栏 -->
    <div class="title-bar" @mousedown="dragWindow">
      <span class="title">Null Monitor - v1.0.0</span>
      <div class="window-controls">
        <button @click="minimizeWindow">─</button>
        <button @click="closeWindow">✕</button>
      </div>
    </div>
    <!-- 日志监控组件 -->
    <LogMonitor />
  </div>
</template>

<script>
import LogMonitor from "./components/LogMonitor.vue";

export default {
  name: "App",
  components: {
    LogMonitor,
  },
  methods: {
    minimizeWindow() {
      window.electronAPI.minimizeWindow();
    },
    closeWindow() {
      window.electronAPI.closeWindow();
    },
    dragWindow() {
      // 拖动由 CSS 处理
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
