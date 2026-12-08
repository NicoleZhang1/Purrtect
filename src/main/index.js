import { app, shell, BrowserWindow, ipcMain, globalShortcut, screen, Menu } from 'electron'
import { join } from 'path'
import { spawn } from 'child_process'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { aiAdapter } from './ai.js'
import { startCapture, stopCapture } from './screenshot.js'
import { getFlags, deleteFlag, clearFlag, addFlag, getFlagContext } from './flags.js'
import { cleanTitle, tabKey } from './windowTitle.js'

// Window size constants.
// DOT_STRIP: transparent strip under the cat for the green dot.
// TEXTBOX_STRIP: strip for the AI textbox beneath the cat.
// Both must match the padding-bottom on .wrap in main.css.
const DOT_STRIP = 14
const TEXTBOX_STRIP = 34 // height for the AI textbox row
const BASE_W = 190
// The window is always tall enough for a speech bubble. Resizing a transparent window
// while it's on screen makes it flicker, so the bubble never resizes it.
const BUBBLE_SPACE = 96 // matches the bubble height the renderer asks for
const BASE_H = 180 + DOT_STRIP + TEXTBOX_STRIP + BUBBLE_SPACE

// ---------- Guardian tuning ----------
const ASK_AFTER_MS = 1200 // chat window must be in front this long before the cat asks
const ASK_TIMEOUT_MS = 0 // no timeout - wait for user answer
const COOLDOWN_MS = 30 * 60 * 1000 // after "not now" or a manual stop, no auto-prompts for this long
const PAUSE_AFTER_MS = 1000 // away from the chat this long = watching pauses
const ALERT_TTL_MS = 10 * 60 * 1000 // a saved alert only comes back if it's this fresh
const ASK_TEXT = 'Want me to keep an eye on this chat?'
const HINT_TEXT = 'Triple-click me to watch a chat, or open Discord and I will ask.'
const HINT_MS = 12000 // how long the how-to-start hint stays up after the cat leaves the box

let mainWin = null

// ---------- Guardian state ----------
// 'pet'      = normal desktop pet
// 'asking'   = the Yes / Not now question is showing
// 'watching' = watching the chat window (green dot on)
// 'paused'   = you said yes, but you're in another window right now
let guard = 'pet'
let guardianReady = false
let target = null // the window being watched: { proc, key }
let pendingTarget = null // the window we're asking about
let lastAlert = null // { text, mood, at } the most recent warning bubble
let transient = null // short status message ("Okay, I'll keep an eye out")
let cooldownUntil = 0
let chatSince = 0
let leftAt = 0
let lastExternal = null // last non-Purrtect front window
let lastLogged = ''
let askTimer = null
let sayTimer = null
let fgProc = null
// Small memory so the cat understands follow-up questions. Kept in memory only, never saved,
// and cleared when watching stops. No message text: just a short summary written by the AI.
let situation = null // { summary, at } what the last alert was about
let askHistory = [] // the last few { q, a } from the textbox
let userName = '' // set with /me in the textbox, so the AI can tell which messages are the child's
const HISTORY_TURNS = 3
let watchedRect = null // where the watched window is, in physical pixels: { x, y, width, height }
let slideTimer = null

// ---------- Thrown-in intro: parabolic flight, 3 bounces, squeak on each ----------
function playIntro(win, onDone) {
  const wa = screen.getPrimaryDisplay().workArea
  const [w, h] = win.getSize()
  const fromLeft = Math.random() < 0.5

  const startX = fromLeft ? wa.x - w : wa.x + wa.width
  const startY = wa.y + 20
  // The window has a transparent strip under the cat (dot + textbox). Land the window low by the
  // textbox strip so the cat's feet still touch the bottom of the screen, as they did before.
  const ground = wa.y + wa.height - h + TEXTBOX_STRIP
  const targetX = fromLeft ? wa.x + wa.width - w - 40 : wa.x + 40

  const G = 2200
  const VY0 = -700
  const DT = 1 / 120

  const build = (vx0) => {
    const pts = []
    let x = startX,
      y = startY,
      vx = vx0,
      vy = VY0,
      bounces = 0
    for (let n = 0; n < 120 * 15; n++) {
      vy += G * DT
      x += vx * DT
      y += vy * DT
      let hit = null
      if (y >= ground) {
        y = ground
        hit = vy
        if (bounces < 3 && vy > 150) {
          vy = -vy * 0.5
          vx *= 0.8
          bounces++
        } else {
          pts.push({ x, y, hit })
          break
        }
      }
      pts.push({ x, y, hit })
    }
    return pts
  }

  const unit = build(1)
  const k = (targetX - startX) / (unit[unit.length - 1].x - startX)
  const path = build(k)

  const SOUND_LEAD_MS = 60
  const lead = Math.round(SOUND_LEAD_MS / 1000 / DT)

  const t0 = Date.now()
  let j = 0
  const timer = setInterval(() => {
    if (win.isDestroyed()) return clearInterval(timer)
    const idx = Math.min(path.length - 1, Math.floor((Date.now() - t0) / 1000 / DT))

    const lookahead = Math.min(path.length - 1, idx + lead)
    for (; j <= lookahead; j++) {
      if (path[j].hit != null) {
        const strength = Math.min(1, Math.max(0.25, path[j].hit / 2000))
        win.webContents.send('cat-bounce', strength)
      }
    }

    const p = path[idx]
    win.setBounds({ x: Math.round(p.x), y: Math.round(p.y), width: w, height: h })
    if (idx >= path.length - 1) {
      clearInterval(timer)
      onDone()
    }
  }, 16)
}

// ---------- Wandering: only teleports when switching animations ----------
const NO_TELEPORT = new Set(['sleepy', 'sleep', 'box1', 'box2'])
let currentMood = 'idle'
let teleportDue = false

function startWandering(win) {
  const next = () => 30000 + Math.random() * 20000

  const teleport = () => {
    const { x, y, width, height } = screen.getPrimaryDisplay().workArea
    const [w, h] = win.getSize()

    const zone = width * 0.35 - w
    const px =
      Math.random() < 0.5 ? x + Math.random() * zone : x + width * 0.65 + Math.random() * zone
    const py = y + height - h - Math.random() * 120

    win.setBounds({ x: Math.round(px), y: Math.round(py), width: w, height: h })
  }

  const arm = () => setTimeout(() => (teleportDue = true), next())
  arm()

  ipcMain.on('cat-mood', (_e, mood) => {
    const prev = currentMood
    currentMood = mood
    if (!teleportDue || win.isDestroyed()) return
    if (guard === 'asking' || guard === 'watching') return // stay put near the chat
    if (NO_TELEPORT.has(prev) || NO_TELEPORT.has(mood)) return
    teleportDue = false
    teleport()
    arm()
  })
}

// ---------- Front-window watcher (Windows): a hidden PowerShell prints the front window every 0.4s ----------
const PS_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
public class FG {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
}
"@
[void][FG]::SetProcessDPIAware()
while ($true) {
  $h = [FG]::GetForegroundWindow()
  $r = New-Object RECT
  [void][FG]::GetWindowRect($h, [ref]$r)
  $sb = New-Object System.Text.StringBuilder 512
  [void][FG]::GetWindowText($h, $sb, 512)
  $wpid = 0
  [void][FG]::GetWindowThreadProcessId($h, [ref]$wpid)
  $name = ""
  try { $name = (Get-Process -Id $wpid -ErrorAction Stop).ProcessName } catch {}
  Write-Output ("{0}|{1}|{2}|{3},{4},{5},{6}|{7}" -f $wpid, $name, $h.ToInt64(), $r.L, $r.T, $r.R, $r.B, $sb.ToString())
  Start-Sleep -Milliseconds 400
}
`

function watchForeground(onChange) {
  if (process.platform !== 'win32') return null
  const ps = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-EncodedCommand',
      Buffer.from(PS_SCRIPT, 'utf16le').toString('base64')
    ],
    { windowsHide: true }
  )
  let buf = ''
  ps.stdout.setEncoding('utf8')
  ps.stdout.on('data', (d) => {
    buf += d
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      const [pid, proc, hwnd, box, ...rest] = line.split('|')
      if (pid) {
        const [l, t, r, b] = (box || '').split(',').map(Number)
        onChange({
          pid: Number(pid),
          proc: (proc || '').toLowerCase(),
          hwnd: Number(hwnd),
          rect: { x: l, y: t, width: r - l, height: b - t }, // physical pixels
          title: rest.join('|')
        })
      }
    }
  })
  ps.on('error', (e) => console.error('[guardian] window watcher failed:', e.message))
  return ps
}

// Guardian starts by itself only for Discord (it asks first). Triple-click works for any window.
const CHAT_PROCS = new Set(['discord'])
const BROWSERS = new Set(['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi'])

function isChatWindow({ proc }) {
  return CHAT_PROCS.has(proc)
}

// Auto-detected (Discord): the whole program
// hwnd = the window to screenshot (kept up to date in onForeground)
function autoTarget(info) {
  return { proc: info.proc, key: null, hwnd: info.hwnd }
}

// Triple-click: exactly what is in front right now.
//  - a browser: the current tab (its leading name, e.g. "discord"), so switching tabs pauses
//  - any other app: the whole program
function manualTarget(info) {
  if (BROWSERS.has(info.proc)) {
    return { proc: info.proc, key: tabKey(info.title) || null, hwnd: info.hwnd }
  }
  return { proc: info.proc, key: null, hwnd: info.hwnd }
}

function matchesTarget(t, info) {
  if (!t || info.proc !== t.proc) return false
  return !t.key || cleanTitle(info.title).includes(t.key)
}

// ---------- Guardian logic ----------
// One function decides what the renderer shows, from the current state.
function publish() {
  if (lastAlert && Date.now() - lastAlert.at > ALERT_TTL_MS) lastAlert = null

  let text = null
  let mood = null
  let buttons = false
  if (guard === 'asking') {
    text = ASK_TEXT
    buttons = true
  } else if (transient && guard !== 'paused') {
    text = transient
  } else if (guard === 'watching' && lastAlert) {
    text = lastAlert.text
    mood = lastAlert.mood
  }

  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('cat-guard', { state: guard, text, mood, buttons })
  }
}

// A short status message that clears itself
function say(text, ms) {
  clearTimeout(sayTimer)
  transient = text
  publish()
  sayTimer = setTimeout(() => {
    transient = null
    publish()
  }, ms)
}

// The AI step will call this when it spots something. For now, Ctrl+Alt+T fakes one in dev mode.
// mood: displeased | surprised | angry | sad
function showAlert(text, mood) {
  if (guard !== 'watching') return
  lastAlert = { text, mood, at: Date.now() }
  publish()
}

function ask(info) {
  clearTimeout(sayTimer)
  clearTimeout(askTimer)
  transient = null
  pendingTarget = autoTarget(info)
  guard = 'asking'
  publish()
  if (ASK_TIMEOUT_MS > 0) {
    askTimer = setTimeout(decline, ASK_TIMEOUT_MS)
  }
}

function decline() {
  clearTimeout(askTimer)
  pendingTarget = null
  guard = 'pet'
  cooldownUntil = Date.now() + COOLDOWN_MS
  publish()
}

// You alt-tabbed away while it was asking: just drop the question, no cooldown
function cancelAsk() {
  clearTimeout(askTimer)
  pendingTarget = null
  guard = 'pet'
  publish()
}

// The textbox and dot sit in the bottom strip of the window. If the window hangs below the
// screen's work area (the cat was landed low), move it up so they can be seen.
function liftIntoView() {
  if (!mainWin || mainWin.isDestroyed()) return
  const b = mainWin.getBounds()
  const wa = screen.getDisplayMatching(b).workArea
  const overflow = b.y + b.height - (wa.y + wa.height)
  if (overflow > 0) mainWin.setBounds({ ...b, y: b.y - overflow })
}

function startWatching() {
  clearTimeout(askTimer)
  target = pendingTarget || target
  pendingTarget = null
  guard = 'watching'
  leftAt = 0
  if (lastExternal && matchesTarget(target, lastExternal)) {
    target.hwnd = lastExternal.hwnd
    target.rect = lastExternal.rect // the capture crops the screen to this rectangle
    watchedRect = lastExternal.rect
  }
  // Start screenshot capture for chat analysis
  startCapture(target, onChatAnalysis)
  liftIntoView()
  say("Okay, I'll keep an eye out. Mrow!", 3000)
}

// Left the chat: pause capture, hide everything, remember target and last alert
function pause() {
  stopCapture()
  clearTimeout(sayTimer)
  transient = null
  guard = 'paused'
  publish()
}

// Back in the chat: resume capture, restore dot and last alert
function resume() {
  guard = 'watching'
  leftAt = 0
  startCapture(target, onChatAnalysis)
  liftIntoView()
  publish()
}

function stopWatching(message) {
  stopCapture()
  clearTimeout(askTimer)
  target = null
  pendingTarget = null
  lastAlert = null
  situation = null
  askHistory = []
  userName = ''
  watchedRect = null // don't point at an old window position next time
  guard = 'pet'
  cooldownUntil = Date.now() + COOLDOWN_MS
  say(message, 2500)
}

// Slide the window to (x, y) instead of jumping
function slideTo(x, y) {
  if (!mainWin || mainWin.isDestroyed()) return
  clearInterval(slideTimer)
  const from = mainWin.getBounds()
  const t0 = Date.now()
  const MS = 500
  slideTimer = setInterval(() => {
    if (!mainWin || mainWin.isDestroyed()) return clearInterval(slideTimer)
    const k = Math.min(1, (Date.now() - t0) / MS)
    const e = 1 - Math.pow(1 - k, 3) // ease out
    mainWin.setBounds({
      x: Math.round(from.x + (x - from.x) * e),
      y: Math.round(from.y + (y - from.y) * e),
      width: from.width,
      height: from.height
    })
    if (k >= 1) clearInterval(slideTimer)
  }, 16)
}

// Move the cat next to the message it is talking about, without covering it.
// spot = where the message is, as fractions of the watched window (found without the AI).
const CAT_GAP = 12 // space between the message and the cat
const CAT_SIDE = (BASE_W - 150) / 2 // empty space either side of the 150px cat inside the window
const CAT_BODY_H = 150
// Used when the message can't be located: chats scroll to the newest message, so it is almost
// always just above the input box, near the bottom of the window.
const FALLBACK_SPOT = { top: 0.78, bottom: 0.9, left: 0.3, right: 0.7 }
function pointCatAt(spot) {
  if (!mainWin || mainWin.isDestroyed()) return
  // The watched window's position. If we somehow don't have it yet, use the front window
  // only when it really is the watched one.
  const rect =
    watchedRect || (lastExternal && matchesTarget(target, lastExternal) ? lastExternal.rect : null)
  if (!rect) {
    if (is.dev) console.log('[guardian] cat not moved: watched window position unknown')
    return
  }
  if (!spot && is.dev) {
    console.log('[guardian] message position unknown, moving to the bottom of the chat')
  }
  const s = spot || FALLBACK_SPOT
  const r = screen.screenToDipRect(null, rect) // physical pixels -> screen units
  const msg = {
    left: r.x + s.left * r.width,
    right: r.x + s.right * r.width,
    top: r.y + s.top * r.height,
    bottom: r.y + s.bottom * r.height
  }
  const [w, h] = mainWin.getSize()
  const wa = screen.getDisplayMatching(r).workArea
  const bodyBottom = h - DOT_STRIP - TEXTBOX_STRIP // the cat's feet, measured from the window top
  const lowest = wa.y + wa.height - h // keep the textbox strip on screen

  let x
  let y = (msg.top + msg.bottom) / 2 - (bodyBottom - CAT_BODY_H / 2) // beside it, centred on it
  if (msg.right + CAT_GAP - CAT_SIDE + w <= wa.x + wa.width) {
    x = msg.right + CAT_GAP - CAT_SIDE // to the right of the message
  } else if (msg.left - CAT_GAP + CAT_SIDE - w >= wa.x) {
    x = msg.left - CAT_GAP + CAT_SIDE - w // to the left
  } else {
    x = (msg.left + msg.right) / 2 - w / 2 // no room at the sides: just above it
    y = msg.top - CAT_GAP - bodyBottom
  }
  x = Math.min(Math.max(x, wa.x), wa.x + wa.width - w)
  y = Math.min(Math.max(y, wa.y), lowest)
  slideTo(Math.round(x), Math.round(y))
}

// Called by screenshot.js when a settled change is detected.
// spot: where the newest message is (fractions of the window), or null if unknown.
async function onChatAnalysis(imageBase64, spot) {
  if (guard !== 'watching') return
  try {
    // Use window title as a proxy for the contact — imperfect but accepted for v1
    const contactKey = lastExternal?.title || ''
    const appName = target?.proc || ''
    const flagCtx = getFlagContext(appName, contactKey)

    const fresh = situation && Date.now() - situation.at < ALERT_TTL_MS
    const result = await aiAdapter.analyzeChatScreenshot(imageBase64, flagCtx, userName, {
      previous: fresh ? situation.summary : '',
      spot
    })
    if (is.dev) {
      const where = spot ? `${spot.top.toFixed(2)}-${spot.bottom.toFixed(2)}` : 'unknown'
      console.log(`[guardian] analysed: risk=${result.risk} emote=${result.mood} spot=${where}`)
    }
    if (guard !== 'watching') return // stopped or paused while the AI was thinking
    const reacts = result.risk !== 'none' || (result.mood && result.mood !== 'idle')
    if (reacts && result.message) {
      showAlert(result.message, result.mood || 'displeased')
      situation = { summary: result.summary || result.reason || result.message, at: Date.now() }
      pointCatAt(spot)
      // Record the flag so repeat offenders are escalated
      if (result.risk !== 'none' && result.speaker !== 'child' && contactKey) {
        addFlag({ app: appName, contact: contactKey, level: result.risk, reason: result.reason })
      }
    }
  } catch (err) {
    console.error('[guardian] analysis error:', err.message)
  }
}

function onForeground(info) {
  if (info.pid === process.pid) return // that's our own window, ignore it

  const label = `${info.proc} | ${info.title}`
  if (is.dev && label !== lastLogged) {
    console.log('[guardian] front window:', label)
    lastLogged = label
  }
  lastExternal = info

  // Is the window in front the one we care about?
  const activeTarget = guard === 'asking' ? pendingTarget : target
  const chat = activeTarget ? matchesTarget(activeTarget, info) : isChatWindow(info)

  const now = Date.now()
  if (chat) {
    // Keep the watched window's handle and position current (it can be moved or resized)
    if (target && matchesTarget(target, info)) {
      target.hwnd = info.hwnd
      target.rect = info.rect // keeps the capture area in step with the window
      watchedRect = info.rect
    }
    leftAt = 0
    if (!chatSince) chatSince = now
  } else {
    chatSince = 0
    if (!leftAt) leftAt = now
  }
  const away = !chat && leftAt && now - leftAt >= PAUSE_AFTER_MS

  if (guard === 'watching' && away) return pause()
  if (guard === 'asking' && away) return cancelAsk()
  if (guard === 'paused' && chat) return resume()
  if (guard === 'pet' && chat && now - chatSince >= ASK_AFTER_MS && now >= cooldownUntil) {
    ask(info)
  }
}

// Triple-click while not watching: watch the window that was in front before the click
function startManual() {
  const info = lastExternal
  if (!info) {
    return say('Switch to the window you want me to watch, then triple-click me.', 4000)
  }
  if (BROWSERS.has(info.proc) && !tabKey(info.title)) {
    return say("I can't tell which tab that is. Try again on the tab.", 4000)
  }
  if (is.dev) console.log('[guardian] triple-click watches:', info.proc, '|', info.title)
  clearTimeout(askTimer)
  pendingTarget = manualTarget(info)
  startWatching()
}

function startGuardian() {
  if (guardianReady) return
  guardianReady = true
  fgProc = watchForeground(onForeground)
}

// ---------- Window ----------
// The only right-click menu: Quit. Built from scratch, so Windows' default window items
// (Minimize, Maximize, ...) never appear.
let menuOpen = false // one right-click can fire both the native and the page handler
function showQuitMenu() {
  if (!mainWin || mainWin.isDestroyed() || menuOpen) return
  menuOpen = true
  const cur = screen.getCursorScreenPoint()
  const bounds = mainWin.getBounds()
  mainWin.focus()
  Menu.buildFromTemplate([{ label: 'Quit Purrtect', click: () => app.quit() }]).popup({
    window: mainWin,
    x: Math.round(cur.x - bounds.x),
    y: Math.round(cur.y - bounds.y),
    callback: () => (menuOpen = false)
  })
}

// Restart: open a fresh window first (so Windows doesn't see zero windows and quit), then close
// the old one. The new window plays the startup intro again, like a normal launch.
function restartCat() {
  const old = mainWin
  clearTimeout(askTimer)
  clearTimeout(sayTimer)
  clearInterval(slideTimer)
  stopCapture()
  situation = null
  askHistory = []
  userName = ''
  watchedRect = null
  guard = 'pet'
  target = null
  pendingTarget = null
  lastAlert = null
  transient = null
  createWindow()
  if (old && !old.isDestroyed()) old.destroy()
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    x: -3000,
    y: -3000,
    width: BASE_W,
    height: BASE_H,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })
  mainWin = mainWindow

  // Windows shows its system window menu (Restore, Move, Size, Minimize, Maximize, Close)
  // when you right-click the drag region. Replace it with our Quit-only menu.
  mainWindow.on('system-context-menu', (event) => {
    event.preventDefault()
    setTimeout(showQuitMenu, 0) // open after the native menu is cancelled, or Windows drops it
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.once('did-finish-load', () => {
    setTimeout(
      () =>
        playIntro(mainWindow, () => {
          mainWindow.webContents.send('cat-intro-done')
          startWandering(mainWindow)
        }),
      400
    )
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  ipcMain.on('ping', () => console.log('pong'))

  // The renderer says "I'm out of the box and in pet mode": now guardian can start.
  // Tell the user how to start it (one sentence, shown in the bubble for a while).
  ipcMain.on('cat-ready', () => {
    startGuardian()
    if (guard === 'pet') say(HINT_TEXT, HINT_MS)
  })

  // Dragging the cat: the page reports mouse movement, we move the window.
  // (A CSS drag region would swallow clicks, which breaks triple-click.)
  ipcMain.on('cat-drag', (_e, dx, dy) => {
    if (!mainWin || mainWin.isDestroyed()) return
    clearInterval(slideTimer) // grabbing the cat stops it sliding
    const b = mainWin.getBounds()
    mainWin.setBounds({
      x: b.x + Math.round(Number(dx) || 0),
      y: b.y + Math.round(Number(dy) || 0),
      width: b.width,
      height: b.height
    })
  })

  // Right-click on the cat: our one-item menu (a DOM menu would be clipped by the 190px window)
  ipcMain.on('cat-context-menu', () => showQuitMenu())

  // Yes / Not now buttons
  ipcMain.on('cat-answer', (_e, yes) => {
    if (guard !== 'asking') return
    if (yes) startWatching()
    else decline()
  })

  // Clicking an alert bubble dismisses it (and it won't come back)
  ipcMain.on('cat-dismiss', () => {
    lastAlert = null
    transient = null
    publish()
  })

  // Speech bubble: the window already has room for it (see BUBBLE_SPACE), so nothing moves
  ipcMain.handle('cat-bubble', () => true)

  // Triple-click on cat toggles Guardian Mode for the window in front of it
  ipcMain.on('cat-toggle-guardian', () => {
    if (!guardianReady) return
    if (guard === 'watching' || guard === 'paused') {
      stopWatching("Okay, I'll stop watching.")
    } else {
      startManual()
    }
  })

  // AI Textbox: user asks cat a question
  ipcMain.handle('cat-ask', async (_e, text) => {
    // Every answer goes into the speech bubble as the latest message, with an emote.
    // It stays until the next question, or a new alert about the chat, replaces it.
    const say = (reply, mood = 'idle') => {
      showAlert(reply, mood)
      return reply
    }
    if (!text || typeof text !== 'string') return say("Mrow? You didn't say anything.")
    if (text.length > 500) return say("That's a lot of words! Can you make it shorter?")
    const me = text.match(/^\/me\s+(.{1,30})$/i)
    if (me) {
      userName = me[1].trim()
      return say(`Okay, I'll remember you as ${userName} while I'm watching. Mrow!`)
    }
    try {
      const fresh = situation && Date.now() - situation.at < ALERT_TTL_MS
      const reply = await aiAdapter.answerUserPrompt(text, {
        situation: fresh ? situation.summary : '',
        history: askHistory
      })
      if (is.dev) console.log(`[AI] ask reply emote=${reply.mood}`)
      askHistory = [...askHistory, { q: text.slice(0, 200), a: reply.text.slice(0, 200) }].slice(
        -HISTORY_TURNS
      )
      return say(reply.text, reply.mood)
    } catch (err) {
      console.error('[AI] Error:', err.message)
      return say('Oh no, my brain froze! Try again later. Mrow...')
    }
  })

  // AI: analyze chat screenshot (for Guardian Mode)
  ipcMain.handle('cat-analyze-chat', async (_e, imageBase64) => {
    if (guard !== 'watching')
      return { risk: 'none', reason: 'Not watching', message: '', mood: 'idle' }
    try {
      return await aiAdapter.analyzeChatScreenshot(imageBase64)
    } catch (err) {
      console.error('[AI] Chat analysis error:', err.message)
      return {
        risk: 'none',
        reason: 'Analysis failed',
        message: "I couldn't check that. Mrow.",
        mood: 'idle'
      }
    }
  })

  // Contact flags panel
  ipcMain.handle('flags-get', () => getFlags())
  ipcMain.on('flags-delete', (_e, appName, contact) => deleteFlag(appName, contact))
  ipcMain.on('flags-clear', (_e, appName, contact) => clearFlag(appName, contact))

  // Restart hotkey: rebuilds the cat's window and state if it glitches or gets lost.
  // Always on (not dev-only). Ctrl+Alt+Shift+R.
  globalShortcut.register('CommandOrControl+Alt+Shift+R', restartCat)

  // Dev only: fake a warning so the bubble and the alt-tab behavior can be tested without the AI
  if (is.dev) {
    globalShortcut.register('CommandOrControl+Alt+T', () => {
      showAlert("Hmm, that's a bit odd. You don't have to answer.", 'displeased')
    })
  }

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  if (fgProc) fgProc.kill()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})