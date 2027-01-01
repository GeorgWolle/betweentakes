import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createCopilotHandler } from './server/copilot.js'

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'local-copilot-assignment',
      configureServer(server) {
        server.middlewares.use(createCopilotHandler())
      },
      configurePreviewServer(server) {
        server.middlewares.use(createCopilotHandler())
      },
    },
  ],
})
