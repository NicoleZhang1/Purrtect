import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import '@fontsource/pixelify-sans/400.css'
import '@fontsource/pixelify-sans/600.css'
import { moods } from './moods'
import AiTextbox from './components/AiTextbox'
import FlagsPanel from './components/FlagsPanel'

const FRAME_W = 32 // width of one frame in your sprite sheets
const CAT_W = 150

// ---------- Intro: box ----------
const BOX_HOLD_MS = 3000 // how long it sits in the box after landing

// Hand-timed animations: [frameIndex, milliseconds to hold it].
const TIMELINES = {
  sleep: [
    [0, 1700],
    [1, 200],
    [2, 2000],
    [3, 200]
  ],
  sleepy: [
    [5, 900],
    [6, 600],
    [7, 700],
    [4, 450],
    [0, 500],
    [1, 500],
    [2, 800],
    [3, 500],
    [4, 450],
    [5, 500],
    [6, 600],
    [7, 900]
  ]
}

// Pet mode rotation. Box animations are NOT in here, so they only play at startup.
// sad / angry / displeased / surprised are reserved for texting mode.
const PET_ACTIVITIES = [
  [['dance', 4000]],
  [['eating', 6000]],
  [['laydown', 6000]],
  [
    ['sleepy', 7600],
    ['sleep', 24000]
  ]
]

// While watching a chat: same idea, but no falling asleep
const WATCHING_ACTIVITIES = [[['dance', 4000]], [['eating', 6000]], [['laydown', 6000]]]

const SLEEPY_MOODS = new Set(['sleepy', 'sleep'])

// Frames per second for each animation. Anything not listed runs at 8.
const FPS = {
  idle: 4,
  box1: 3,
  box2: 12
}
const PERKY_FPS = 12 // idle at this speed = "perked up" while asking

// Animations that play once and stop on their last frame
const ONCE = new Set(['box2'])

// Speech bubble: max width
const BUBBLE_MAX_W = 220

// ---------- Horizontal centre of each animation ----------
const IDLE_NOSE_X = 10 // column of the nose in frame 0 of Idle.png

// The sprite is shifted so the cat sits in the middle of the cat box (where the textbox,
// speech bubble and dot are centred). One shift is used for a whole animation so the body
// does not move while a tail wags. The centre is the span of the columns that are opaque in
// (almost) every frame, which are the body, not the tail. Fallback is 0.5 (no shift).
function measureCentre(img, count) {
  try {
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)

    const hits = new Array(FRAME_W).fill(0) // how many frames have something in each column
    for (let f = 0; f < count; f++) {
      const { data } = ctx.getImageData(f * FRAME_W, 0, FRAME_W, c.height)
      for (let x = 0; x < FRAME_W; x++) {
        for (let y = 0; y < c.height; y++) {
          if (data[(y * FRAME_W + x) * 4 + 3] > 0) {
            hits[x]++
            break
          }
        }
      }
    }
    const body = []
    for (let x = 0; x < FRAME_W; x++) if (hits[x] >= count * 0.9) body.push(x)
    if (!body.length) return 0.5
    return (body[0] + body[body.length - 1] + 1) / 2 / FRAME_W
  } catch {
    /* canvas blocked: keep the 0.5 fallback */
    return 0.5
  }
}

// ---------- Load and decode every sheet up front so switching never flashes ----------
const sheetInfo = {}
function loadSheets() {
  return Promise.all(
    Object.values(moods).map(async (src) => {
      const img = new Image()
      img.src = src
      try {
        await img.decode()
      } catch {
        /* still use whatever size we got */
      }
      const count = Math.max(1, Math.round(img.naturalWidth / FRAME_W))
      sheetInfo[src] = {
        count,
        ratio: FRAME_W / (img.naturalHeight || FRAME_W),
        // idle is centred on its nose (black pixel, column 10 of frame 0 in Idle.png) so it sits over the dot
        centre: src === moods.idle ? (IDLE_NOSE_X + 0.5) / FRAME_W : measureCentre(img, count)
      }
    })
  )
}

// ---------- Squeaky toy sound ----------
let audioCtx
function getCtx() {
  if (!audioCtx) audioCtx = new AudioContext({ latencyHint: 'interactive' })
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

function warmUpAudio() {
  const ctx = getCtx()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  gain.gain.value = 0
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + 0.05)
}

function squeak(strength = 1) {
  const ctx = getCtx()
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const base = 750 + Math.random() * 200

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(base, t)
  osc.frequency.exponentialRampToValueAtTime(base * 2.4, t + 0.04)
  osc.frequency.exponentialRampToValueAtTime(base * 1.5, t + 0.14)

  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.3 * strength, t + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)

  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.18)
}

function Sprite({ src, timeline, fps = 8, loop = true }) {
  const { count, ratio, centre } = sheetInfo[src]
  const [frame, setFrame] = useState(timeline ? timeline[0][0] : 0)
  // shift the whole animation so the cat is centred in the cat box (percent of sprite width)
  const shift = (0.5 - centre) * 100

  useEffect(() => {
    if (timeline) {
      let i = 0
      let t
      const step = () => {
        setFrame(timeline[i][0])
        t = setTimeout(() => {
          i = (i + 1) % timeline.length
          step()
        }, timeline[i][1])
      }
      step()
      return () => clearTimeout(t)
    }
    const id = setInterval(
      () =>
        setFrame((f) => {
          if (!loop && f >= count - 1) return f
          return (f + 1) % count
        }),
      1000 / fps
    )
    return () => clearInterval(id)
  }, [timeline, count, fps, loop])

  return (
    <div
      className="sprite"
      style={{
        backgroundImage: `url(${src})`,
        backgroundSize: `${count * 100}% 100%`,
        backgroundPosition: `${count > 1 ? (frame / (count - 1)) * 100 : 0}% 0`,
        aspectRatio: ratio,
        transform: `translateX(${shift}%)`
      }}
    />
  )
}

Sprite.propTypes = {
  src: PropTypes.string.isRequired,
  timeline: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)),
  fps: PropTypes.number,
  loop: PropTypes.bool
}

export default function App() {
  const [mood, setMood] = useState('box1')
  const [ready, setReady] = useState(false)
  // guard comes from the main process:
  // { state: 'pet' | 'asking' | 'watching' | 'paused', text, mood, buttons }
  const [guard, setGuard] = useState({ state: 'pet', text: null, mood: null, buttons: false })
  const guardRef = useRef(guard) // lets the pet loop see the latest state
  const [bubbleShown, setBubbleShown] = useState(false)
  const [wrapW, setWrapW] = useState(190)
  const wrapRef = useRef(null)
  // AI textbox state
  const [aiReply, setAiReply] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  // Flags panel state
  const [showFlags, setShowFlags] = useState(false)
  const dragRef = useRef(null) // last screen position while dragging the cat

  const handleAsk = async (text) => {
    // "/flags" opens the "What I remember" panel instead of asking the AI
    if (text.toLowerCase() === '/flags') {
      setShowFlags(true)
      return
    }
    setAiLoading(true)
    try {
      const reply = await window.cat?.ask(text)
      setAiReply(reply)
      // Show reply in speech bubble
      setTimeout(() => setAiReply(null), 8000)
    } catch (err) {
      console.error('[AI] Ask error:', err)
      setAiReply('Oh no, something went wrong! Mrow...')
      setTimeout(() => setAiReply(null), 5000)
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    warmUpAudio()
    if (!window.__bounceHooked) {
      window.__bounceHooked = true
      window.cat?.onBounce(squeak)
    }
  }, [])

  // Guardian updates from the main process
  useEffect(
    () =>
      window.cat?.onGuard((g) => {
        guardRef.current = g
        setGuard(g)
        // Not watching (off, or paused on another tab): close the contact panel and drop any reply
        if (g.state !== 'watching') {
          setShowFlags(false)
          setAiReply(null)
        }
      }),
    []
  )

  // Tell the main process every time the animation changes
  useEffect(() => {
    window.cat?.setMood(mood)
  }, [mood])

  useLayoutEffect(() => {
    if (wrapRef.current) setWrapW(wrapRef.current.clientWidth)
  }, [])

  // Centre of the window: the cat, textbox, bubble and dot all centre on this
  const centrePx = wrapW / 2

  // Grow/shrink the window upward for the speech bubble (guard messages OR ai replies).
  const bubbleActive = !!guard.text || !!aiReply
  useLayoutEffect(() => {
    let cancelled = false
    if (!bubbleActive) {
      window.cat?.setBubbleSize(0)
      setTimeout(() => {
        if (!cancelled) setBubbleShown(false)
      }, 0)
      return
    }
    window.cat?.setBubbleSize(96)?.then(() => {
      if (!cancelled) setBubbleShown(true)
    })
    return () => {
      cancelled = true
    }
  }, [bubbleActive])

  // Startup sequence, then the pet mode loop
  useEffect(() => {
    let cancelled = false
    let timer
    const wait = (ms) => new Promise((r) => (timer = setTimeout(r, ms)))

    const landed = new Promise((resolve) => {
      if (window.cat?.onIntroDone) window.cat.onIntroDone(resolve)
      setTimeout(resolve, 7000)
    })

    ;(async () => {
      await loadSheets()
      if (cancelled) return
      setReady(true)

      // The box intro plays once per page load. Later effect reruns (dev hot reload) skip it.
      if (!window.__boxDone) {
        setMood('box1')
        await landed
        if (cancelled) return
        await wait(BOX_HOLD_MS)
        if (cancelled) return

        setMood('box2')
        const box2Ms = (sheetInfo[moods.box2].count / (FPS.box2 ?? 8)) * 1000
        await wait(box2Ms)
        if (cancelled) return
        window.__boxDone = true
      }

      window.cat?.ready() // out of the box: guardian mode can start now

      while (!cancelled) {
        setMood('idle')
        await wait(5000 + Math.random() * 5000)
        if (cancelled) return
        const pool = guardRef.current.state === 'watching' ? WATCHING_ACTIVITIES : PET_ACTIVITIES
        const act = pool[Math.floor(Math.random() * pool.length)]
        for (const [m, ms] of act) {
          if (cancelled) return
          setMood(m)
          await wait(ms)
        }
      }
    })()

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  // What the cat shows:
  //  - an alert bubble is up: the matching texting mood (displeased, surprised, ...)
  //  - asking: sits attentively, perked up
  //  - watching: normal pet moods, but no sleeping
  const asking = guard.state === 'asking'
  const alertMood =
    guard.state === 'watching' && !guard.buttons && guard.mood && moods[guard.mood]
      ? guard.mood
      : null
  const calm = asking || (guard.state === 'watching' && SLEEPY_MOODS.has(mood))
  const shownMood = alertMood ?? (calm ? 'idle' : mood)

  const dismissable = guard.text && !guard.buttons && guard.mood

  // The textbox and the contact panel exist only while watching. Switching to another tab pauses it, which hides them.
  const guardianOn = guard.state === 'watching'

  return (
    <div className="wrap" ref={wrapRef}>
      <div className="cat" style={{ width: CAT_W }}>
        {/* Transparent overlay for triple-click detection (no-drag so clicks work) */}
        <div
          className="click-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            WebkitAppRegion: 'no-drag'
          }}
          onMouseDown={(e) => {
            // the browser counts presses: detail 3 = third press of a triple-click
            if (e.button === 0 && e.detail === 3) window.cat?.toggleGuardian?.()
          }}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId) // keep getting events outside the window
            dragRef.current = { x: e.screenX, y: e.screenY }
          }}
          onPointerMove={(e) => {
            const d = dragRef.current
            if (!d) return
            if (!(e.buttons & 1)) {
              dragRef.current = null // button was released somewhere we missed
              return
            }
            window.cat?.dragBy(e.screenX - d.x, e.screenY - d.y)
            dragRef.current = { x: e.screenX, y: e.screenY }
          }}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
          onLostPointerCapture={() => (dragRef.current = null)}
          onContextMenu={(e) => {
            e.preventDefault()
            window.cat?.showMenu()
          }}
        />
        {ready && (
          <Sprite
            key={shownMood}
            src={moods[shownMood]}
            timeline={TIMELINES[shownMood]}
            fps={asking ? PERKY_FPS : FPS[shownMood]}
            loop={!ONCE.has(shownMood)}
          />
        )}
        {guard.text && (
          <div
            className={dismissable ? 'bubble tap' : 'bubble'}
            onClick={dismissable ? () => window.cat?.dismiss() : undefined}
            style={{
              opacity: bubbleShown ? 1 : 0,
              '--bubble-left': `${centrePx - (wrapW - CAT_W) / 2}px`,
              '--bubble-max-w': `${BUBBLE_MAX_W}px`
            }}
          >
            {guard.text}
            {guard.buttons && (
              <div className="row">
                <button onClick={() => window.cat?.answer(true)}>Yes</button>
                <button className="no" onClick={() => window.cat?.answer(false)}>
                  Not now
                </button>
              </div>
            )}
          </div>
        )}
        {/* AI reply bubble (temporary, from textbox) */}
        {aiReply && !guard.text && (
          <div
            className="bubble"
            style={{
              opacity: bubbleShown ? 1 : 0,
              '--bubble-left': `${centrePx - (wrapW - CAT_W) / 2}px`,
              '--bubble-max-w': `${BUBBLE_MAX_W}px`
            }}
          >
            {aiReply}
          </div>
        )}
      </div>

      {/* AI Textbox area - sits between cat and dot strip. Only while guardian mode is on. */}
      {guardianOn && (
        <div className="ai-textbox-area">
          <AiTextbox
            onSend={handleAsk}
            disabled={aiLoading}
            placeholder={aiLoading ? 'Thinking...' : 'Ask the cat...'}
          />
        </div>
      )}

      {guard.state === 'watching' && <div className="dot" style={{ left: centrePx }} />}

      {showFlags && <FlagsPanel onClose={() => setShowFlags(false)} />}
    </div>
  )
}
