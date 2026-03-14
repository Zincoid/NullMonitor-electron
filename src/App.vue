<template>
  <div id="app">
    <div v-if="!miniMode" class="title-bar">
      <span class="title">
        Null Monitor v1.0.0 - {{ childUserId ? `${childUserName}(${childUserId})` : '' }}
        [ <span :style="{ color: statusColor }">{{ statusText }}</span> ]
        <span v-if="childStatus === 2" class="heart-icon" :class="heartState">
          {{ heartState === 'broken' ? '💔' : '❤️' }}
        </span>
      </span>
      <div class="window-controls">
        <button @click="toggleAlwaysOnTop" :class="{ active: isAlwaysOnTop }" title="窗口置顶">📌</button>
        <button @click="toggleMiniMode" :class="{ active: miniMode }" title="迷你模式">🗗</button>
        <button @click="minimizeWindow" title="最小化">─</button>
        <button @click="closeWindow" title="关闭">✕</button>
      </div>
    </div>
    <LogMonitor
      ref="logMonitor"
      class="log-monitor"
      :mini-mode="miniMode"
      @update:user-id="handleUserIdUpdate"
      @update:user-name="handleUserNameUpdate"
      @update:server-url="handleServerUrlUpdate"
      @update:status="handleStatusUpdate"
      @update:mini-opacity="handleMiniOpacityUpdate"
      @heartbeat-received="onHeartbeatReceived"
      @heartbeat-lost="onHeartbeatLost"
      @exit-mini="exitMiniMode"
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
      isAlwaysOnTop: false,
      heartState: 'normal',
      miniMode: false,           // 迷你模式状态
      prevAlwaysOnTop: false,    // 进入迷你模式前保存的置顶状态
      miniOpacity: 1.0,          // 迷你模式透明度（默认不透明）
    };
  },
  computed: {
    statusText() {
      const map = ["未连接", "连接中...", "已连接"];
      return map[this.childStatus] || "未知";
    },
    statusColor() {
      switch (this.childStatus) {
        case 0: return '#ff4d4d';
        case 1: return '#ffb74d';
        case 2: return '#77d452';
        default: return '#d4d4d4';
      }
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
      if (val === 2) {
        this.heartState = 'normal';
      }
    },
    // 接收子组件传递的透明度更新
    handleMiniOpacityUpdate(val) {
      this.miniOpacity = val;
      if (this.miniMode) {
        // 如果在迷你模式下，立即应用新透明度
        window.electronAPI?.setWindowOpacity?.(val);
      }
    },
    minimizeWindow() {
      window.electronAPI.minimizeWindow();
    },
    closeWindow() {
      window.electronAPI.closeWindow();
    },
    toggleAlwaysOnTop() {
      const newState = !this.isAlwaysOnTop;
      if (window.electronAPI?.setAlwaysOnTop) {
        window.electronAPI.setAlwaysOnTop(newState);
        this.isAlwaysOnTop = newState;
      }
    },
    toggleMiniMode() {
      const newMode = !this.miniMode;
      if (newMode) {
        // 进入迷你模式：保存当前置顶状态，并强制置顶
        this.prevAlwaysOnTop = this.isAlwaysOnTop;
        if (!this.isAlwaysOnTop && window.electronAPI?.setAlwaysOnTop) {
          window.electronAPI.setAlwaysOnTop(true);
          this.isAlwaysOnTop = true;
        }
        // 应用当前透明度
        window.electronAPI?.setWindowOpacity?.(this.miniOpacity);
      } else {
        // 退出迷你模式：恢复之前保存的置顶状态
        if (window.electronAPI?.setAlwaysOnTop) {
          window.electronAPI.setAlwaysOnTop(this.prevAlwaysOnTop);
        }
        this.isAlwaysOnTop = this.prevAlwaysOnTop;
        // 恢复不透明
        window.electronAPI?.setWindowOpacity?.(1.0);
      }
      this.miniMode = newMode;
    },
    exitMiniMode() {
      if (this.miniMode) {
        this.toggleMiniMode(); // 直接调用切换方法退出
      }
    },
    onHeartbeatReceived() {
      this.heartState = 'beat';
      setTimeout(() => {
        if (this.heartState === 'beat') {
          this.heartState = 'normal';
        }
      }, 300);
    },
    onHeartbeatLost() {
      this.heartState = 'broken';
    },
  },
};
</script>

<style>
/* 样式保持不变 */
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
  max-width: calc(100% - 160px);
}

.window-controls {
  -webkit-app-region: no-drag;
  display: flex;
  align-items: center;
  gap: 6px;
}

.window-controls button {
  background: none;
  border: none;
  color: #cccccc;
  font-size: 16px;
  cursor: pointer;
  outline: none;
  width: 28px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  border-radius: 4px;
  transition: background-color 0.2s;
  padding: 0;
}

.window-controls button:hover {
  background: #3a3a3a;
}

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

.heart-icon {
  display: inline-block;
  margin: 0 4px;
  transition: color 0.2s, transform 0.2s;
  font-size: 16px;
}

.heart-icon.beat {
  color: #ff4d4d;
  animation: pulse 0.3s ease;
}

.heart-icon.broken {
  color: #888;
  transform: scale(0.9);
  opacity: 0.6;
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.3); }
  100% { transform: scale(1); }
}
</style>