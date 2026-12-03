import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const apiProc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.js')], {
  cwd: rootDir,
  stdio: 'inherit',
})

const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js')
const viteProc = spawn(process.execPath, [viteBin], {
  cwd: rootDir,
  stdio: 'inherit',
})

function shutdown(signal = 'SIGTERM') {
  if (!apiProc.killed) apiProc.kill(signal)
  if (!viteProc.killed) viteProc.kill(signal)
}

process.on('SIGINT', () => {
  shutdown('SIGINT')
  process.exit(0)
})

process.on('SIGTERM', () => {
  shutdown('SIGTERM')
  process.exit(0)
})

apiProc.on('exit', (code) => {
  if (code && code !== 0) {
    shutdown()
    process.exit(code)
  }
})

viteProc.on('exit', (code) => {
  shutdown()
  process.exit(code ?? 0)
})
