// Purrtect AI Adapter - Provider-agnostic interface with MOCK mode
// Keys live in .env (MAIN_VITE_ prefix), only used in main process

const AI_MODE = process.env.MAIN_VITE_AI_MODE || 'mock' // 'mock' | 'gemini'

// Mock responses for development/testing
const MOCK_RESPONSES = {
  chatAnalysis: [
    { risk: 'none', reason: 'Normal conversation', message: 'All good here. Mrow!' },
    {
      risk: 'caution',
      reason: 'Slightly odd request detected',
      message: "Hmm, that's a bit odd. You don't have to answer that."
    },
    {
      risk: 'danger',
      reason: 'Request for personal photos',
      message:
        'Whoa, asking for photos is really weird. You should stop talking to them and tell a trusted adult.'
    }
  ],
  userPrompt: [
    "Mrow! That's a good question. Remember to stay safe online!",
    'Purr... always trust your instincts. If something feels wrong, it probably is.',
    "Meow! You're doing great by asking. Keep being careful out there."
  ]
}

let mockCallCount = 0

// Gemini: the key is read from GEMINI_API_KEY, either in the environment or in the project's
// git-ignored .env file (dev only). It never comes from code or the renderer.
const fs = require('fs')
const path = require('path')
function loadDotEnv() {
  try {
    const text = fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch {
    // no .env file: the mock is used
  }
}
loadDotEnv()

// Lite model: answers in about a second. gemini-3.8-flash was overloaded and hit a 20-per-day free quota.
const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_URL = (key) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`

// The cat's emotes the AI may pick from (must match the sprite names in the renderer)
const EMOTES = ['idle', 'dance', 'sad', 'angry', 'displeased', 'surprised']

const CHAT_PROMPT =
  "You are a kind cat friend who sits next to a child's chat window. You cheer for good things and calmly warn about unsafe ones. " +
  'Look at the screenshot, mainly at the newest messages, and reply ONLY with JSON: ' +
  '{"risk":"none"|"caution"|"danger","emote":"<one of: ' +
  EMOTES.join(', ') +
  '>","reason":"short label","message":"one calm sentence of at most 15 words for the child",' +
  '"speaker":"child"|"other"|"none",' +
  '"summary":"one short sentence saying what just happened and whether the child or someone else said it, with no names and no quotes"}. ' +
  'Use "danger" for requests for photos, secrets, meeting in person, or pressure to keep things hidden. ' +
  'Use "caution" for odd or pushy requests. Otherwise "none". ' +
  'The emote is how a cat friend reacts to the newest message. Notice good things as much as bad things. ' +
  '"dance" if the newest message is clearly kind, happy, thankful, encouraging, friendly or good news, whoever wrote it. ' +
  'For "dance" use risk "none" and a very short warm message of at most 8 words, such as "That was so kind!" or "Yay, great news!". ' +
  '"angry" if someone is rude, mean or insulting to the child; ' +
  '"sad" if something hurtful, lonely or sorrowful is said; ' +
  '"displeased" if something is uncomfortable, inappropriate or pushy; ' +
  '"surprised" if something is shocking or unexpected; ' +
  '"idle" for ordinary everyday chat where nothing stands out. With "idle" and risk "none", message must be empty. ' +
  'Never make a bigger fuss about unkind or unsafe messages than about kind ones: for those, keep the message calm, short and plain, ' +
  'with no jokes or drama, so there is nothing fun or rewarding about getting a warning. The happiest reaction is for kind messages. ' +
  'Work out WHO wrote the concerning message. The child is the person using this computer: their own messages usually ' +
  'appear on the right, in a different colour, labelled "You", or under their own username. ' +
  '"speaker" is "child" if the child wrote it, "other" if someone else did, "none" if nothing is concerning. ' +
  'If you cannot tell who wrote it, use "other". ' +
  'If the CHILD wrote something rude, unkind, or unsafe (insults, sharing private details or photos, arranging to meet a stranger), ' +
  'do not blame them: make the message a gentle suggestion to stop or think before sending, ' +
  'such as "That might hurt them. Maybe take a breath before sending?", and use "displeased" or "sad", never "angry".'

// json: ask for JSON output (analysis). Otherwise plain text with a short output cap (textbox replies)
async function callGemini(parts, { json = true, maxTokens = 80 } = {}) {
  const key = process.env.GEMINI_API_KEY
  const base = json ? { responseMimeType: 'application/json' } : { maxOutputTokens: maxTokens }
  const t0 = Date.now()
  const res = await fetch(GEMINI_URL(key), {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: base })
  })
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`)
  const data = await res.json()
  // Timing line: how long Gemini itself took, and how big the uploaded image was
  const imageKb = Math.round(
    parts.reduce((n, p) => n + (p.inline_data ? p.inline_data.data.length * 0.75 : 0), 0) / 1024
  )
  console.log(
    `[ai] Gemini replied in ${((Date.now() - t0) / 1000).toFixed(1)}s` +
      (imageKb ? ` (image ${imageKb} KB)` : '')
  )
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}

function getMockChatAnalysis() {
  const idx = mockCallCount % MOCK_RESPONSES.chatAnalysis.length
  mockCallCount++
  return MOCK_RESPONSES.chatAnalysis[idx]
}

function getMockUserPrompt() {
  const idx = mockCallCount % MOCK_RESPONSES.userPrompt.length
  mockCallCount++
  return MOCK_RESPONSES.userPrompt[idx]
}

// Provider-agnostic AI interface
class AIAdapter {
  constructor() {
    this.mode = AI_MODE
    this.dailyCallCount = 0
    this.lastCallDate = new Date().toDateString()
    this.dailyCap = 100 // free tier daily limit
    // Minimum gap between calls, kept separately so a question never blocks an analysis (or the reverse)
    // The chat gap must not be longer than MIN_CALL_MS in screenshot.js
    this.minIntervalMs = { chat: 4000, ask: 2000 }
    this.lastCallTime = { chat: 0, ask: 0 }
  }

  // Check rate limits (kind: 'chat' for screenshot analysis, 'ask' for textbox questions)
  _checkRateLimit(kind) {
    const now = Date.now()
    const today = new Date().toDateString()

    if (today !== this.lastCallDate) {
      this.dailyCallCount = 0
      this.lastCallDate = today
    }

    if (this.dailyCallCount >= this.dailyCap) {
      return { allowed: false, reason: 'Daily call limit reached. Mrow, I need a rest!' }
    }

    if (now - this.lastCallTime[kind] < this.minIntervalMs[kind]) {
      return { allowed: false, reason: 'Too many requests. Let me catch my breath...' }
    }

    return { allowed: true }
  }

  // Record a call
  _recordCall(kind) {
    this.dailyCallCount++
    this.lastCallTime[kind] = Date.now()
  }

  // Analyze chat screenshot (for Guardian Mode)
  // imageBase64: base64-encoded JPEG; flagContext: prior flag summary string (may be empty)
  // Real providers will use both; mock ignores them and returns canned responses
  // hint: { previous, spot } - what the cat already reacted to, and where the new content appeared
  async analyzeChatScreenshot(_imageBase64, flagContext, userName = '', hint = {}) {
    const rateCheck = this._checkRateLimit('chat')
    if (!rateCheck.allowed) {
      return { risk: 'none', reason: rateCheck.reason, message: rateCheck.reason, mood: 'idle' }
    }

    this._recordCall('chat')

    if (process.env.GEMINI_API_KEY) {
      try {
        const who = userName ? ` The child's own name in this chat is "${userName}".` : ''
        // Keep the cat from reacting to the same old message again and again
        const pct = (f) => Math.round(f * 100)
        const where = hint.spot
          ? ` The newest content appeared about ${pct(hint.spot.top)}% to ${pct(hint.spot.bottom)}% of the way down the window.`
          : ''
        const seen = hint.previous
          ? ` You already reacted to this earlier: "${hint.previous}". Do NOT react to that again. Only react to a NEW message that came after it; if there is none, reply risk "none", emote "idle", speaker "none" and an empty message.`
          : ''
        const context =
          (flagContext ? ` Earlier flag: ${flagContext}.` : '') +
          who +
          ' Judge the newest messages only; older messages are background.' +
          where +
          seen
        const text = await callGemini([
          { text: CHAT_PROMPT + context },
          { inline_data: { mime_type: 'image/jpeg', data: _imageBase64 } }
        ])
        const parsed = JSON.parse(text)
        if (!['none', 'caution', 'danger'].includes(parsed.risk)) throw new Error('bad risk')
        // Repeat offender: a prior flag exists, so a caution becomes danger
        const risk = flagContext && parsed.risk === 'caution' ? 'danger' : parsed.risk
        const emote = EMOTES.includes(parsed.emote) ? parsed.emote : this._riskToMood(risk)
        return {
          risk,
          reason: String(parsed.reason || ''),
          message: String(parsed.message || ''),
          summary: String(parsed.summary || '').slice(0, 200),
          speaker: parsed.speaker === 'child' ? 'child' : 'other',
          mood: emote
        }
      } catch (err) {
        // A failed call must not look like a real alert, so say nothing
        console.error('[ai] Gemini analysis failed:', err.message)
        return { risk: 'none', reason: '', message: '', mood: 'idle' }
      }
    }

    let result = getMockChatAnalysis()
    // Repeat offender: a prior flag exists, so a caution becomes danger (same rule the real prompt asks for)
    if (flagContext && result.risk === 'caution') {
      result = { ...MOCK_RESPONSES.chatAnalysis[2] }
    }
    return { ...result, mood: this._riskToMood(result.risk) }
  }

  // Answer user prompt from textbox
  // text: the user's question; context: { situation, history } from the cat's memory (may be empty)
  async answerUserPrompt(_text, context = {}) {
    const rateCheck = this._checkRateLimit('ask')
    if (!rateCheck.allowed) {
      return { text: rateCheck.reason, mood: 'idle' }
    }

    this._recordCall('ask')
    if (process.env.GEMINI_API_KEY) {
      try {
        // A little memory so "what do I do?" is understood as being about what just happened
        let memory = ''
        if (context.situation) {
          memory += `What just happened in the child's chat: ${context.situation} `
        }
        if (context.history?.length) {
          memory +=
            'Recent talk with the child: ' +
            context.history.map((t) => `Child: ${t.q} You: ${t.a}`).join(' | ') +
            '. '
        }
        const reply = await callGemini(
          [
            {
              text:
                'You are a calm cat friend helping a child stay safe online. Reply ONLY with JSON: {"reply":"one or two short sentences, under 25 words, plain text","emote":"<one of: ' +
                EMOTES.join(', ') +
                '>"}. The emote is how the cat feels as it answers: "sad" if the child is upset or hurt, "angry" only if someone treated the child badly, "displeased" if something is unsafe or not okay, "surprised" if it is shocking, "dance" for happy or good news, otherwise "idle". ' +
                (memory
                  ? `${memory}Treat the question as being about that situation unless it clearly is not. `
                  : '') +
                `Question: ${_text}`
            }
          ],
          { json: true }
        )
        let parsed = null
        try {
          parsed = JSON.parse(reply)
        } catch {
          // not JSON: use the raw text below
        }
        const text = String(parsed?.reply ?? reply).trim()
        if (text) return { text, mood: EMOTES.includes(parsed?.emote) ? parsed.emote : 'idle' }
      } catch (err) {
        console.error('[ai] Gemini reply failed, using mock:', err.message)
      }
    }
    return { text: getMockUserPrompt(), mood: 'idle' }
  }

  // Map risk level to cat mood
  _riskToMood(risk) {
    switch (risk) {
      case 'caution':
        return 'surprised'
      case 'danger':
        return 'angry'
      default:
        return 'idle'
    }
  }

  // Get current mode
  getMode() {
    return this.mode
  }

  // Get usage stats
  getStats() {
    return {
      mode: this.mode,
      dailyCalls: this.dailyCallCount,
      dailyCap: this.dailyCap,
      lastCallDate: this.lastCallDate
    }
  }
}

// Singleton instance
const aiAdapter = new AIAdapter()

module.exports = { aiAdapter, AIAdapter }