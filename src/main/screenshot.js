// Purrtect screenshot change detector
// How it captures: desktopCapturer.getSources({ types: ['window'] }) was taking about 3.4 seconds
// per call, because it grabs a thumbnail of EVERY window. So instead one screen grab is taken
// and cropped to the watched window's rectangle (sent in by the main process as target.rect).
// Only the cropped window area is kept: the full screen grab is thrown away straight after
// the crop, and nothing is saved to disk or logged.
// While watching, Purrtect's own windows are hidden from screen captures, so the cat, its
// bubble and the textbox never appear in the picture (they would be read as chat messages).
// The position of the new message is found here by comparing frames, without the AI.
// A screenshot identical to the last one sent is never sent again.

import { desktopCapturer, screen, BrowserWindow } from 'electron'
import { is } from '@electron-toolkit/utils'

// ---------- Demo switch ----------
// true  = the cat is hidden from screen captures while watching (normal use). This also hides it
//         from YOUR screenshots and screen recordings.
// false = the cat shows up in screenshots and recordings. Use this while recording a demo. The
//         AI will then also see the cat and its speech bubble in the chat picture, so it may
//         react to the bubble's own text. Set it back to true afterwards.
const HIDE_CAT_FROM_CAPTURE = false

// ---------- Tuning constants ----------
const POLL_MS = 500 // how often to look at the chat (local only, no AI cost)
const SETTLE_MS = 400 // the window must be still this long before we call AI
const MIN_CALL_MS = 4000 // minimum gap between AI calls (ai.js enforces the same gap)
const THUMB_W = 320 // size of the small copy used for diffing (keep cheap)
const THUMB_H = 200
const DIFF_THRESHOLD = 0.006 // a change starts at this share of pixels
const BIG_DIFF = 0.03 // bigger than this = the window is still moving
const SAME_AS_LAST = 0.01 // closer than this to the last screenshot sent = the same screenshot
const MAX_WAIT_MS = 800 // send at most this long after a change, even if it never goes calm
const CAPTURE_W = 1024 // width of the screenshot sent to AI (smaller = faster upload)
const JPEG_QUALITY = 80 // JPEG is far smaller than PNG, so it uploads much faster

// Message finding
const BINS = 16 // each row is summarised in this many horizontal slices
const ROW_SAME = 6 // rows closer than this (0-255 scale) count as the same row
const INK_MIN = 8 // a row needs at least this much variation to count as "has text"
const MAX_BOX = 0.45 // a changed box taller than this share of the window is not one message
const TYPING_ZONE = 0.92 // a change that starts below this share of the window is the input box
const COL_CHANGED = 40 // brightness change that counts as a changed pixel when finding columns

// ---------- State ----------
let pollTimer = null
let prevPixels = null // thumbnail bytes from the last poll
let baseline = null // thumbnail bytes from just before the current change began
let lastSentPixels = null // thumbnail bytes of the last screenshot sent to the AI
let lastTargetId = '' // which chat lastSentPixels belongs to
let changedAt = 0 // when we first detected a change
let lastBigAt = 0 // when the window last changed a lot
let lastCallAt = 0 // when we last called the AI
let lastWhy = '' // the last "can't capture" reason printed, so it isn't repeated every poll

// Provided by startCapture() / stopCapture()
let onAnalysis = null // callback(imageBase64, spot) => void
let watchTarget = null // { proc, key, hwnd, rect } - rect is the window's position in physical pixels

// Prints a reason once, until something different happens (dev only)
function why(text) {
  if (!is.dev || text === lastWhy) return
  lastWhy = text
  console.log(`[capture] ${text}`)
}

// ---------- Hide our own windows from screen captures while watching ----------
function protectOwnWindows(on) {
  const protect = on && HIDE_CAT_FROM_CAPTURE
  for (const w of BrowserWindow.getAllWindows()) {
    try {
      if (!w.isDestroyed()) w.setContentProtection(protect)
    } catch {
      /* not supported on this system: the cat may show up in the picture */
    }
  }
}

// ---------- Capture ----------
function toDip(rect) {
  return typeof screen.screenToDipRect === 'function' ? screen.screenToDipRect(null, rect) : rect
}
function toPhysical(rect) {
  return typeof screen.dipToScreenRect === 'function' ? screen.dipToScreenRect(null, rect) : rect
}

// Which display holds the window, and which part of that display to keep (physical pixels).
// A maximised Windows window reports a rectangle a few pixels bigger than the screen, so the
// rectangle is trimmed to the display instead of being rejected.
function locate(target) {
  const r = target?.rect
  if (!r || !(r.width > 0) || !(r.height > 0)) return { why: 'no window position yet' }
  const display = screen.getDisplayMatching(toDip(r))
  const d = toPhysical(display.bounds)
  const x0 = Math.max(r.x, d.x)
  const y0 = Math.max(r.y, d.y)
  const x1 = Math.min(r.x + r.width, d.x + d.width)
  const y1 = Math.min(r.y + r.height, d.y + d.height)
  if (x1 - x0 < 80 || y1 - y0 < 80) {
    return {
      why: `window is off screen or minimised (window ${r.x},${r.y} ${r.width}x${r.height}; screen ${d.x},${d.y} ${d.width}x${d.height})`
    }
  }
  return { display, d, crop: { x: x0 - d.x, y: y0 - d.y, width: x1 - x0, height: y1 - y0 } }
}

// One frame of the watched window: { send, thumb }
//  send  = the picture for the AI (about CAPTURE_W wide)
//  thumb = a small copy for diffing
async function grabFrame(target) {
  const loc = locate(target)
  if (loc.why) {
    why(loc.why)
    return null
  }
  const { display, d, crop } = loc

  // Ask for the whole screen at a scale that makes the window about CAPTURE_W wide
  const scale = Math.min(1, CAPTURE_W / crop.width)
  let sources
  try {
    sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: Math.max(1, Math.round(d.width * scale)),
        height: Math.max(1, Math.round(d.height * scale))
      }
    })
  } catch (err) {
    console.error('[screenshot] getSources failed:', err.message)
    return null
  }
  const src = sources.find((s) => String(s.display_id) === String(display.id)) || sources[0]
  if (!src || src.thumbnail.isEmpty()) {
    why('the screen could not be captured')
    return null
  }

  // Keep only the window's area; the rest of the screen grab is dropped here
  const ts = src.thumbnail.getSize()
  const sx = ts.width / d.width
  const sy = ts.height / d.height
  const x = Math.min(ts.width - 1, Math.max(0, Math.round(crop.x * sx)))
  const y = Math.min(ts.height - 1, Math.max(0, Math.round(crop.y * sy)))
  const width = Math.max(1, Math.min(ts.width - x, Math.round(crop.width * sx)))
  const height = Math.max(1, Math.min(ts.height - y, Math.round(crop.height * sy)))
  const send = src.thumbnail.crop({ x, y, width, height })
  const thumb = send.resize({ width: THUMB_W, height: THUMB_H, quality: 'good' })
  lastWhy = ''
  return { send, thumb }
}

// ---------- Pixel diff ----------
function diffPixels(a, b) {
  if (!a || !b || a.length !== b.length) return 1
  let changed = 0
  // Sample every 4th pixel (RGBA = 4 bytes each) for speed
  for (let i = 0; i < a.length; i += 16) {
    const dr = Math.abs(a[i] - b[i])
    const dg = Math.abs(a[i + 1] - b[i + 1])
    const db = Math.abs(a[i + 2] - b[i + 2])
    if (dr + dg + db > 30) changed++
  }
  return changed / (a.length / 16)
}

// ---------- Finding the new message (no AI) ----------
function lum(px, i) {
  return 0.114 * px[i] + 0.587 * px[i + 1] + 0.299 * px[i + 2] // bytes are B, G, R, A
}

// One short vector per row: the average brightness of each horizontal slice
function rowSignatures(px, w, h) {
  const sig = new Float32Array(h * BINS)
  const binW = w / BINS
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      sig[y * BINS + Math.floor(x / binW)] += lum(px, (y * w + x) * 4)
    }
    for (let k = 0; k < BINS; k++) sig[y * BINS + k] /= binW
  }
  return sig
}

function rowDist(a, ia, b, ib) {
  let d = 0
  for (let k = 0; k < BINS; k++) d += Math.abs(a[ia * BINS + k] - b[ib * BINS + k])
  return d / BINS
}

function rowInk(sig, y) {
  let lo = 255
  let hi = 0
  for (let k = 0; k < BINS; k++) {
    const v = sig[y * BINS + k]
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return hi - lo
}

// Which columns changed between the two frames inside the rows [top, bottom]?
function changedColumns(oldPx, curPx, w, top, bottom) {
  let left = w
  let right = -1
  for (let x = 0; x < w; x++) {
    for (let y = top; y <= bottom; y++) {
      const i = (y * w + x) * 4
      if (Math.abs(lum(oldPx, i) - lum(curPx, i)) > COL_CHANGED) {
        if (x < left) left = x
        if (x > right) right = x
        break
      }
    }
  }
  return right < 0 ? null : { left, right }
}

// Returns where the new message is, as fractions of the window: { top, bottom, left, right },
// or null when it can't be told. Two cases:
//  - the chat had room: the new message is the box of rows that changed
//  - the chat scrolled up: old rows moved up by s rows, so the new message is the s rows
//    just below the old content
function findMessage(oldPx, curPx, w, h) {
  if (!oldPx || !curPx || oldPx.length !== curPx.length || oldPx.length !== w * h * 4) return null

  const oldSig = rowSignatures(oldPx, w, h)
  const curSig = rowSignatures(curPx, w, h)

  let top = -1
  let bottom = -1
  for (let y = 0; y < h; y++) {
    if (rowDist(curSig, y, oldSig, y) >= ROW_SAME) {
      if (top < 0) top = y
      bottom = y
    }
  }
  if (top < 0) return null

  if (bottom - top + 1 > MAX_BOX * h) {
    // Too much changed for one message: look for a scroll
    const textRows = []
    for (let y = 0; y < h; y++) if (rowInk(curSig, y) >= INK_MIN) textRows.push(y)
    let best = { s: 0, rows: [] }
    for (let s = 2; s <= h / 2; s++) {
      const rows = textRows.filter((y) => y + s < h && rowDist(curSig, y, oldSig, y + s) < ROW_SAME)
      if (rows.length > best.rows.length) best = { s, rows }
    }
    if (best.rows.length < Math.max(6, textRows.length * 0.15)) return null
    top = best.rows[best.rows.length - 1] + 1
    bottom = Math.min(h - 1, top + best.s - 1)
    if (top >= h) return null
    // Trim the blank rows at either end, so only the message itself is left
    while (top < bottom && rowInk(curSig, top) < INK_MIN) top++
    while (bottom > top && rowInk(curSig, bottom) < INK_MIN) bottom--
  }

  const cols = changedColumns(oldPx, curPx, w, top, bottom)
  return {
    top: top / h,
    bottom: (bottom + 1) / h,
    left: (cols ? cols.left : 0.2 * w) / w,
    right: (cols ? cols.right + 1 : 0.6 * w) / w
  }
}

// ---------- Poll loop ----------
async function poll() {
  if (!onAnalysis) return // stopped
  try {
    await pollOnce()
  } catch (err) {
    // One bad round must never end the loop
    console.error('[screenshot] poll failed:', err.message)
  }
  if (onAnalysis) pollTimer = setTimeout(poll, POLL_MS)
}

async function pollOnce() {
  const grabStart = Date.now()
  const frame = await grabFrame(watchTarget)
  const now = Date.now()
  const grabMs = now - grabStart
  if (!frame) return // the reason has been printed by grabFrame
  if (!onAnalysis) return

  const { width, height } = frame.thumb.getSize()
  const pixels = frame.thumb.toBitmap()
  const before = prevPixels
  const diff = diffPixels(before, pixels)
  prevPixels = pixels

  const big = diff >= BIG_DIFF
  // A change starts at the small threshold, and remembers what the window looked like before it
  if (diff >= DIFF_THRESHOLD && !changedAt) {
    changedAt = now
    baseline = before
    if (is.dev) console.log(`[capture] change started (${diff.toFixed(3)}, grab ${grabMs}ms)`)
  }
  if (big) lastBigAt = now
  if (!changedAt) return
  // Send once it has been calm for SETTLE_MS (small background movement does not count),
  // or after MAX_WAIT_MS at the latest, so constant movement can't hold it back forever
  const calm = !big && now - Math.max(changedAt, lastBigAt) >= SETTLE_MS
  const tooLong = now - changedAt >= MAX_WAIT_MS
  const sinceCall = now - lastCallAt
  if (!(calm || tooLong) || sinceCall < MIN_CALL_MS) {
    // Says why nothing was sent yet (dev only)
    if (is.dev) {
      const last = lastCallAt ? `${(sinceCall / 1000).toFixed(1)}s ago` : 'never'
      console.log(
        `[capture] waiting: diff=${diff.toFixed(3)} calm=${calm} tooLong=${tooLong} lastCall=${last} grab=${grabMs}ms`
      )
    }
    return
  }

  // Settled. Stay quiet if it looks the same as the last screenshot we sent
  const old = baseline
  const startedAt = changedAt
  changedAt = 0
  baseline = null
  if (lastSentPixels && diffPixels(lastSentPixels, pixels) < SAME_AS_LAST) {
    if (is.dev) console.log('[capture] same as the last screenshot, not sent')
    return
  }
  const spot = findMessage(old, pixels, width, height)
  if (spot && spot.top >= TYPING_ZONE) {
    // Only the strip at the very bottom changed: the child is typing, not a new message
    lastSentPixels = pixels
    if (is.dev) console.log('[capture] change at the input box, not sent')
    return
  }

  // This frame is already full size, so it is sent as it is: no second capture
  const encStart = Date.now()
  const image = frame.send.toJPEG(JPEG_QUALITY).toString('base64')
  const encMs = Date.now() - encStart
  lastSentPixels = pixels
  // Time of the actual call, so this gap is never shorter than the one ai.js enforces
  const sentAt = Date.now()
  lastCallAt = sentAt
  if (is.dev) {
    console.log(
      `[capture] sending a screenshot (${((sentAt - startedAt) / 1000).toFixed(1)}s after the change started; encode ${encMs}ms)`
    )
  }
  // Never saved. Used only for the AI call
  Promise.resolve(onAnalysis(image, spot))
    .then(() => {
      if (is.dev) console.log(`[capture] AI answered in ${((Date.now() - sentAt) / 1000).toFixed(1)}s`)
    })
    .catch(() => {})
}

// ---------- Public API ----------
export function startCapture(target, analysisCallback) {
  if (pollTimer) return // already running
  watchTarget = target
  onAnalysis = analysisCallback
  prevPixels = null
  baseline = null
  changedAt = 0
  lastWhy = ''
  protectOwnWindows(true) // keep the cat out of the picture
  // Pausing and resuming the same chat keeps "the last screenshot sent", so an unchanged
  // window is not sent again after a tab switch. A different target starts fresh.
  const id = `${target?.proc}|${target?.key || ''}`
  if (id !== lastTargetId) lastSentPixels = null
  lastTargetId = id
  pollTimer = setTimeout(poll, POLL_MS)
}

export function stopCapture() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
  onAnalysis = null
  watchTarget = null
  prevPixels = null
  baseline = null
  changedAt = 0
  protectOwnWindows(false) // the cat shows up in screen recordings again
}

export function updateTarget(target) {
  watchTarget = target
}