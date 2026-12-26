import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'

const require = createRequire(import.meta.url)
const url = 'http://127.0.0.1:5174'
const vite = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5174', '--strictPort'],
  { stdio: 'inherit' },
)
let desktop
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  desktop?.kill()
  vite.kill()
  process.exitCode = code
}

vite.on('exit', (code) => {
  if (!stopping) {
    console.error('Vite stopped before the desktop session ended.')
    stop(code || 1)
  }
})
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())

for (let attempt = 0; attempt < 100 && !stopping; attempt++) {
  try {
    const response = await fetch(url)
    if (response.ok) break
  } catch {
    // Wait for Vite to start.
  }
  await delay(200)
  if (attempt === 99) stop(1)
}

if (!stopping) {
  try {
    desktop = spawn(require('electron'), ['electron/main.cjs'], {
      stdio: 'inherit',
      env: { ...process.env, CHAT_UI_DEV_URL: url },
    })
    desktop.on('error', (error) => {
      console.error(error.message)
      stop(1)
    })
    desktop.on('exit', (code) => stop(code ?? 0))
  } catch (error) {
    console.error(error.message)
    stop(1)
  }
}
