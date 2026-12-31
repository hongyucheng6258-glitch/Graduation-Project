import { createApp } from 'vue'
import { createPinia } from 'pinia'
// —— 梧桐校园设计系统：在 element-plus 之后引入，确保主题覆盖生效 ——
import 'highlight.js/styles/github.css'
import 'katex/dist/katex.min.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/element-theme.css'
import App from './App.vue'
import router from './router'
import { installChunkRecovery } from './utils/chunkRecovery.mjs'

// 重新部署后旧页面会拿到已删除的 chunk（404），这里整页刷新一次自愈
installChunkRecovery()

// 应用入口：注册 Pinia / Router / Element Plus
const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
