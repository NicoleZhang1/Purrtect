import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {}

const cat = {
  onBounce: (cb) => ipcRenderer.on('cat-bounce', (_e, strength) => cb(strength)),
  onIntroDone: (cb) => ipcRenderer.once('cat-intro-done', () => cb()),
  setMood: (mood) => ipcRenderer.send('cat-mood', mood),

  // Guardian mode
  ready: () => ipcRenderer.send('cat-ready'),
  onGuard: (cb) => {
    const handler = (_e, payload) => cb(payload)
    ipcRenderer.on('cat-guard', handler)
    return () => ipcRenderer.removeListener('cat-guard', handler)
  },
  answer: (yes) => ipcRenderer.send('cat-answer', yes),
  dismiss: () => ipcRenderer.send('cat-dismiss'),
  setBubbleSize: (px) => ipcRenderer.invoke('cat-bubble', px),
  toggleGuardian: () => ipcRenderer.send('cat-toggle-guardian'),
  showMenu: () => ipcRenderer.send('cat-context-menu'),
  dragBy: (dx, dy) => ipcRenderer.send('cat-drag', dx, dy),

  // AI features
  ask: (text) => ipcRenderer.invoke('cat-ask', text),
  analyzeChat: (imageBase64, context) =>
    ipcRenderer.invoke('cat-analyze-chat', imageBase64, context),

  // Contact flags panel
  getFlags: () => ipcRenderer.invoke('flags-get'),
  deleteFlag: (appName, contact) => ipcRenderer.send('flags-delete', appName, contact),
  clearFlag: (appName, contact) => ipcRenderer.send('flags-clear', appName, contact)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
    contextBridge.exposeInMainWorld('cat', cat)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
  window.cat = cat
}
