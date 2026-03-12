<template>
  <div id="app">
    <div class="title-bar">
      <span class="title">
        Null Monitor v1.0.0 - {{ childUserId ? `${childUserName}(${childUserId})` : '' }}
        [ <span :style="{ color: statusColor }">{{ statusText }}</span> ]
        <span v-if="childStatus === 2" class="heart-icon" :class="heartState">
          {{ heartState === 'broken' ? '💔' : '❤️' }}
        </span>
      </span>
      <div class="window-controls">
        <button @click="toggleAlwaysOnTop" :class="{ active: isAlwaysOnTop }" title="窗口置顶">📌</button>
        <button @click="minimizeWindow">─</button>
        <button @click="closeWindow">✕</button>
      </div>
    </div>
    <LogMonitor ref="logMonitor" class="log-monitor" @update:user-id="handleUserIdUpdate"
      @update:user-name="handleUserNameUpdate" @update:server-url="handleServerUrlUpdate"
      @update:status="handleStatusUpdate" @heartbeat-received="onHeartbeatReceived" @heartbeat-lost="onHeartbeatLost" />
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
    };
  },
  computed: {
    statusText() {
      const map = ["未连接", "连接中", "已连接"];
      return map[this.childStatus] || "未知";
    },
    statusColor() {
      switch (this.childStatus) {
        case 0: return '#ff4d4d'; // 未连接红色
        case 1: return '#ffb74d'; // 连接中黄色
        case 2: return '#77d452'; // 已连接绿色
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
    minimizeWindow() {
      window.electronAPI.minimizeWindow();
    },
    closeWindow() {
      window.electronAPI.closeWindow();
    },
    toggleAlwaysOnTop() {
      const newState = !this.isAlwaysOnTop;
      if (window.electronAPI && window.electronAPI.setAlwaysOnTop) {
        window.electronAPI.setAlwaysOnTop(newState);
        this.isAlwaysOnTop = newState;
      } else {
        console.warn('electronAPI.setAlwaysOnTop 未定义');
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
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.3);
  }

  100% {
    transform: scale(1);
  }
}
</style>