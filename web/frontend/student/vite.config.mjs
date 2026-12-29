import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import AutoImport from 'unplugin-auto-import/vite'
import { elementPlusDeepImport, elementPlusEntries } from '../shared/vite-plugin-element-deep-import.mjs'

// Preserve the browser-facing Host on local proxies. Replacing it with the
// backend port makes Spring treat same-origin form submissions as cross-origin.
const backend = process.env.CAMPUS_BACKEND_URL || 'http://localhost:8080'
const changeOrigin = !['localhost', '127.0.0.1', '[::1]'].includes(new URL(backend).hostname)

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

const frontendDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  resolve: { dedupe: ['vue'] },
  plugins: [
    vue(),
    unloadPolicyPlugin(),
    // Element Plus 按需引入：模板组件与显式 API（ElMessage 等）都只打包用到的部分
    Components({ resolvers: [ElementPlusResolver()], dts: false }),
    AutoImport({ resolvers: [ElementPlusResolver()], dts: false }),
    elementPlusDeepImport(frontendDir)
  ],
  optimizeDeps: {
    include: [...elementPlusEntries(frontendDir), 'vue', 'vue-router', 'pinia', 'highlight.js', 'three/addons/loaders/KTX2Loader.js']
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep shared CJS interop out of the lazy Markdown chunk.
          if (id.includes('commonjsHelpers')) return 'vendor-runtime'
          if (!id.includes('node_modules')) return
          if (id.includes('element-plus') || id.includes('@element-plus')) return 'vendor-element'
          if (id.includes('markdown-it') || id.includes('highlight.js')) return 'vendor-markdown'
          if (id.includes('/three/')) return 'vendor-three'
          if (id.includes('/vue/') || id.includes('vue-router') || id.includes('pinia') || id.includes('@vue/')) return 'vendor-vue'
        }
      }
    }
  },
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL('../shared', import.meta.url))] },
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: backend,
        changeOrigin
      },
      '/ws': {
        target: backend,
        ws: true,
        changeOrigin
      }
    }
  }
})
