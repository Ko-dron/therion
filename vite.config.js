import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Exposes the list of recordings in public/sounds as `virtual:sound-manifest`,
 * so the audio engine only requests files that exist (no 404 probing).
 * Restart the dev server after adding or removing a recording.
 */
function soundManifest() {
  const id = 'virtual:sound-manifest'
  const resolved = '\0' + id
  return {
    name: 'therion-sound-manifest',
    resolveId(source) {
      if (source === id) return resolved
    },
    load(loaded) {
      if (loaded !== resolved) return
      const dir = resolve(import.meta.dirname, 'public/sounds')
      const files = existsSync(dir)
        ? readdirSync(dir).filter((file) => /\.(mp3|ogg|wav)$/i.test(file))
        : []
      return `export default ${JSON.stringify(files)}`
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), soundManifest()],
  // Loaded on demand by the hand-tracking worker; listed so dev does not reload the page to add it.
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
  worker: { format: 'es' },
  build: {
    chunkSizeWarningLimit: 1500,
  },
})
