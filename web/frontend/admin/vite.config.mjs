import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import AutoImport from 'unplugin-auto-import/vite'
import { elementPlusDeepImport, elementPlusEntries } from '../shared/vite-plugin-element-deep-import.mjs'

// 允许文档使用 unload/pagehide 事件，避免新版 Chrome 控制台输出
// "[Violation] Permissions policy violation: unload is not allowed in this document."
// （vue-router 的滚动位置保存会注册 pagehide 监听器）
function unloadPolicyPlugin() {
  return {
    name: 'permissions-policy-unload',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        res.setHeader('Permissions-Policy', 'unload=(self)')
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        res.setHeader('Permissions-Policy', 'unload=(self)')
        next()
      })
    }
  }
}

// 管理端 base 为 /admin/：把不带 /admin 前缀的访问（如 /login、/dashboard、/）
// 自动 302 重定向到 /admin + 原路径，避免 Vite 展示"基础路径为 /admin/"的英文提示页。
function adminBaseRedirectPlugin() {
  const redirect = (server) => {
    server.middlewares.use((req, res, next) => {
      const path = (req.url || '').split('?')[0]
      // 放行：已是 /admin 前缀、/api 代理接口、vite 内部资源、模块请求、带扩展名的静态资源
      if (
        path.startsWith('/admin') ||
        path.startsWith('/api') ||
        path.startsWith('/@') ||
        path.startsWith('/src') ||
        path.startsWith('/node_modules') ||
        /\.[a-zA-Z0-9]+$/.test(path)
      ) {
        next()
        return
      }
      const target = '/admin' + (path === '/' || path === '' ? '/' : path)
      res.statusCode = 302
      res.setHeader('Location', target)
      res.end()
    })
  }
  return {
    name: 'admin-base-redirect',
    configureServer: redirect,
    configurePreviewServer: redirect
  }
}

// Match the student development proxy to keep local form submissions same-origin.
const backend = process.env.CAMPUS_BACKEND_URL || 'http://localhost:8080'
const changeOrigin = !['localhost', '127.0.0.1', '[::1]'].includes(new URL(backend).hostname)

const frontendDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  resolve: { dedupe: ['vue'] },
  base: '/admin/',
  plugins: [
    vue(),
    unloadPolicyPlugin(),
    adminBaseRedirectPlugin(),
    // Element Plus 按需引入：模板组件与显式 API（ElMessage 等）都只打包用到的部分
    Components({ resolvers: [ElementPlusResolver()], dts: false }),
    AutoImport({ resolvers: [ElementPlusResolver()], dts: false }),
    elementPlusDeepImport(frontendDir)
  ],
  optimizeDeps: {
    include: [...elementPlusEntries(frontendDir), 'vue', 'vue-router', 'pinia']
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('element-plus') || id.includes('@element-plus')) return 'vendor-element'
          if (id.includes('echarts') || id.includes('zrender')) return 'vendor-chart'
          if (id.includes('/vue/') || id.includes('vue-router') || id.includes('pinia') || id.includes('@vue/')) return 'vendor-vue'
        }
      }
    }
  },
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL('../shared', import.meta.url))] },
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: backend,
        changeOrigin
      }
    }
  }
})
