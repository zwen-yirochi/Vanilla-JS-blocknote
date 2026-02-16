import { defineConfig } from 'vite'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src')
    }
  },
  esbuild: {
    jsxFactory: 'createElement',   // <div> → createElement('div', ...)
    jsxFragment: 'Fragment',       // <>  → Fragment
    jsxInject: `import { createElement, Fragment } from '@/core/vdom/VNode.js'`
  }
})
