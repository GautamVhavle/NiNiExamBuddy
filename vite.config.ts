import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Only crawl the app entry for dependency pre-bundling; local scratch HTML
  // files in gitignored folders should never break the dev optimizer.
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    watch: {
      ignored: ['**/scratch/**', '**/tmp/**'],
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // The `/` chat route statically pulls ~30 tiny shared chunks after the
        // entry executes (a 40-request waterfall on slow connections). Inline
        // common chunks under 32 kB source size into their consumers so the
        // chat surface paints in ~14 requests; heavy lazy routes (Markdown,
        // mermaid, unpdf, mammoth, settings…) stay separate.
        codeSplitting: {
          experimentalInlineCommonChunks: { maxSize: 32 * 1024 },
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
})
