// Purrtect screenshot change detector
// Captures the Discord window (or full screen if not found), diffs frames,
// and calls the AI adapter when the screen settles after a change.
// Screenshots are NEVER saved to disk or logged.

import { desktopCapturer } from 'electron'
import { cleanTitle } from './windowTitle.js'

// ---------- Tuning constants ----------
const POLL_MS = 2000 // how often to grab a low-res thumbnail
const SETTLE_MS = 1500 // screen must be still this long before we call AI
const MIN_CALL_MS = 10000 // minimum gap between AI calls (also enforced in ai.js)
const THUMB_W = 320 // thumbnail width for diffing (keep cheap)
const THUMB_H = 200 // thumbnail height for diffing
const DIFF_THRESHOLD = 0.015 // fraction of pixels that must change to count as "changed"
const CAPTURE_W = 1280 // full screenshot width sent to AI
const CAPTURE_H = 800 // full screenshot height sent to AI

// ---------- State ----------
let pollTimer = null
let prevPixels = null // Uint8ClampedArray from last thumbnail
let changedAt = 0 // when we first detected a change
let lastCallAt = 0 // when we last called the AI

// Provided by startWatching() / stopWatching()
let onAnalysis = null // callback(imageBase64) => void
let watchTarget = null // { proc, key } — what we're watching

// ---------- Capture ----------
// Returns the best matching source for the current watch target,
// or falls back to the primary display.
async function getSource(target) {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: CAPTURE_W, height: CAPTURE_H }
    })

    if (target) {
      // Try to find a window whose name matches the target
      const keyword = target.key || target.proc
      if (keyword) {
        const match = sources.find(
          (s) => s.name && cleanTitle(s.name).includes(cleanTitle(keyword))
        )
        if (match) return match
      }
    }

    // Fall back to the primary display
    const displaySource = sources.find((s) => s.id.startsWith('screen:'))
    return displaySource || sources[0] || null
  } catch (err) {
    console.error('[screenshot] getSources failed:', err.message)
    return null
  }
}

// Returns a low-res thumbnail as a NativeImage, or null on failure.
async function getThumbnail(target) {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: THUMB_W, height: THUMB_H }
    })

    if (target) {
      const keyword = target.key || target.proc
      if (keyword) {
        const match = sources.find(
          (s) => s.name && cleanTitle(s.name).includes(cleanTitle(keyword))
        )
        if (match) return match.thumbnail
      }
    }

    const displaySource = sources.find((s) => s.id.startsWith('screen:'))
    return (displaySource || sources[0])?.thumbnail || null
  } catch {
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

// ---------- Poll loop ----------
async function poll() {
  if (!onAnalysis) return // stopped

  const thumb = await getThumbnail(watchTarget)
  const now = Date.now()

  if (thumb) {
    const pixels = thumb.getBitmap()
    const diff = diffPixels(prevPixels, pixels)
    prevPixels = pixels

    if (diff >= DIFF_THRESHOLD) {
      // Screen changed
      if (!changedAt) changedAt = now
    } else if (changedAt) {
      // Screen has settled — check if settled long enough
      const settledMs = now - changedAt
      const coolOk = now - lastCallAt >= MIN_CALL_MS

      if (settledMs >= SETTLE_MS && coolOk) {
        changedAt = 0
        lastCallAt = now

        // Grab a full-resolution screenshot and hand it to the callback
        try {
          const src = await getSource(watchTarget)
          if (src) {
            const img = src.thumbnail
            // Convert to base64 PNG — never saved, used only for the AI call
            const b64 = img.toPNG().toString('base64')
            onAnalysis(b64)
          }
        } catch (err) {
          console.error('[screenshot] capture failed:', err.message)
        }
      } else if (settledMs >= SETTLE_MS) {
        // Settled but still cooling down — reset so we try again next change
        changedAt = 0
      }
    }
  }

  pollTimer = setTimeout(poll, POLL_MS)
}

// ---------- Public API ----------
export function startCapture(target, analysisCallback) {
  if (pollTimer) return // already running
  watchTarget = target
  onAnalysis = analysisCallback
  prevPixels = null
  changedAt = 0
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
  changedAt = 0
}

export function updateTarget(target) {
  watchTarget = target
}
