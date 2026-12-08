// Purrtect screenshot change detector
// Captures ONLY the watched window (matched by its window handle, never the whole screen),
// diffs frames, and calls the AI adapter when the window settles after a change.
// A screenshot identical to the last one sent is never sent again.
// The position of the new message is found here by comparing frames, without the AI.
// Screenshots are NEVER saved to disk or logged.

import { app, desktopCapturer } from 'electron'
import { is } from '@electron-toolkit/utils'

// desktopCapturer.getSources() tries to capture EVERY window on the desktop, and Chromium prints
// an ERROR line for each window Windows won't let it capture (it happens on every poll, and it is
// harmless: our own window is picked out afterwards). This hides Chromium's own log lines.
// Errors from our code (console.error) still show.
app.commandLine.appendSwitch('log-level', '3')

// ---------- Tuning constants ----------
const POLL_MS = 800 // how often to grab a low-res thumbnail (local only, no AI cost)
const SETTLE_MS = 500 // the window must be still this long before we call AI
const MIN_CALL_MS = 4000 // minimum gap between AI calls (ai.js enforces the same gap)
const THUMB_W = 320 // thumbnail width for diffing (keep cheap)
const THUMB_H = 200 // thumbnail height for diffing
const DIFF_THRESHOLD = 0.006 // a change starts at this share of pixels
const BIG_DIFF = 0.03 // bigger than this = the window is still moving
const SAME_AS_LAST = 0.01 // closer than this to the last screenshot sent = the same screenshot
const MAX_WAIT_MS = 1000 // send at most this long after a change, even if it never goes calm
const CAPTURE_W = 1024 // full screenshot width sent to AI (smaller = faster upload)
const CAPTURE_H = 640 // full screenshot height sent to AI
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

// Provided by startCapture() / stopCapture()
let onAnalysis = null // callback(imageBase64, spot) => void
let watchTarget = null // { proc, key, hwnd } - hwnd is the window being watched

// ---------- Capture ----------
// Returns the thumbnail of the watched window, or null. There is no full-screen fallback:
// if the window can't be found (closed, minimised), nothing is captured.
async function grab(target, width, height) {
  if (!target?.hwnd) return null
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width, height }
    })
    const match = sources.find((s) => s.id.split(':')[1] === String(target.hwnd))
    return match && !match.thumbnail.isEmpty() ? match.thumbnail : null
  } catch (err) {
    console.error('[screenshot] getSources failed:', err.message)
    return null
  }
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
  const thumb = await grab(watchTarget, THUMB_W, THUMB_H)
  const now = Date.now()
  const grabMs = now - grabStart
  if (!thumb) {
    if (is.dev) console.log('[capture] watched window not found (minimised or closed?)')
    return
  }
  if (!onAnalysis) return

  const { width, height } = thumb.getSize()
  const pixels = thumb.toBitmap()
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
  const fullStart = Date.now()
  const full = await grab(watchTarget, CAPTURE_W, CAPTURE_H)
  if (!full || !onAnalysis) return
  const fullMs = Date.now() - fullStart
  // Converted to a base64 JPEG, never saved. Used only for the AI call
  const encStart = Date.now()
  const image = full.toJPEG(JPEG_QUALITY).toString('base64')
  const encMs = Date.now() - encStart
  lastSentPixels = pixels
  // Time of the actual call, so this gap is never shorter than the one ai.js enforces
  const sentAt = Date.now()
  lastCallAt = sentAt
  if (is.dev) {
    console.log(
      `[capture] sending a screenshot (${((sentAt - startedAt) / 1000).toFixed(1)}s after the change started; full capture ${fullMs}ms, encode ${encMs}ms)`
    )
  }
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
}

export function updateTarget(target) {
  watchTarget = target
}