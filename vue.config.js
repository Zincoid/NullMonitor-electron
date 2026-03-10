const { defineConfig } = require('@vue/cli-service')
// module.exports = defineConfig({
//   transpileDependencies: true
// })

module.exports = {
  pluginOptions: {
    electronBuilder: {
      mainProcessFile: 'src/background.js',   // 指定主进程入口
      preload: 'src/preload.js',               // 指定预加载脚本
      builderOptions: {
        // 可添加打包配置
      }
    }
  }
};
