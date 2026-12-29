// Element Plus 2.14 的 `element-plus/es` 入口会顶层执行 makeInstaller([...全部组件])，
// 只要按需解析器从该入口导入任意一个组件，整包都会被 Rollup 保留（约 900KB）。
// 该插件把按需解析器生成的 `import { ElXxx } from 'element-plus/es'` 改写为组件级深层导入，
// 让未使用的组件真正被摇树掉。导出名到组件目录的映射在构建时扫描组件包生成，
// 以覆盖 ElFormItem、ElTableColumn 这类寄宿在父组件目录里的导出。
import fs from 'node:fs'
import path from 'node:path'

const componentRoot = base => path.resolve(base, 'node_modules/element-plus/es/components')

function loadExportDirMap(base) {
  const exportDirMap = new Map()
  const root = componentRoot(base)
  for (const dir of fs.readdirSync(root)) {
    const file = path.join(root, dir, 'index.mjs')
    if (!fs.existsSync(file)) continue
    const src = fs.readFileSync(file, 'utf8')
    const re = /export\s*\{([^}]*)\}/g
    let m
    while ((m = re.exec(src))) {
      for (const raw of m[1].split(',')) {
        const name = raw.trim().split(/\s+as\s+/).pop()?.trim()
        if (name && !exportDirMap.has(name)) exportDirMap.set(name, dir)
      }
    }
  }
  return exportDirMap
}

function kebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
}

function componentDir(name, map) {
  if (map.has(name)) return map.get(name)
  return kebab(name.replace(/^El/, ''))
}

// The resolver inserts deep imports after Vite's initial dependency scan.
// Prebundle them together so lazy routes cannot load a second Vue runtime.
export function elementPlusEntries(base) {
  const root = componentRoot(base)
  return fs.readdirSync(root).flatMap(dir => {
    const prefix = 'element-plus/es/components/' + dir
    const entries = []
    if (fs.existsSync(path.join(root,dir,'index.mjs'))) entries.push(prefix + '/index.mjs')
    if (fs.existsSync(path.join(root,dir,'style/css.mjs'))) entries.push(prefix + '/style/css')
    return entries
  })
}

export function elementPlusDeepImport(base) {
  let exportDirMap
  const importRe = /import\s*\{([^}]*)\}\s*from\s*['"]element-plus\/es['"]\s*;?/g
  return {
    name: 'element-plus-deep-import',
    enforce: 'post',
    transform(code) {
      if (!code.includes('element-plus/es')) return null
      let changed = false
      const next = code.replace(importRe, (_, specifiers) => {
        const items = specifiers.split(',').map((s) => s.trim()).filter(Boolean)
        if (!items.length) return ''
        changed = true
        return items.map((item) => {
          const m = item.match(/^([\w$]+)(?:\s+as\s+([\w$]+))?$/)
          if (!m) return `import { ${item} } from 'element-plus/es';`
          const [, name, alias] = m
          exportDirMap ??= loadExportDirMap(base)
          const dir = componentDir(name, exportDirMap)
          const binding = alias && alias !== name ? `${name} as ${alias}` : name
          return `import { ${binding} } from 'element-plus/es/components/${dir}/index.mjs';`
        }).join('\n')
      })
      return changed ? { code: next, map: null } : null
    }
  }
}
