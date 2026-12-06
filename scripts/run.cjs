// Starts electron-vite with ELECTRON_RUN_AS_NODE removed.
// VS Code (and tools running inside it) can set that variable, which makes Electron
// behave like plain Node, so require('electron') returns a path string and the app crashes.
const { spawn } = require('child_process')

const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'ELECTRON_RUN_AS_NODE')
)

// npm adds node_modules/.bin to PATH, so electron-vite is found when run through npm scripts
const child = spawn('electron-vite', process.argv.slice(2), {
  stdio: 'inherit',
  shell: true,
  env
})

child.on('exit', (code, signal) => {
  process.exit(signal ? 1 : (code ?? 0))
})

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig))
}
