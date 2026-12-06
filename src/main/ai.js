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

const CHAT_PROMPT =
  'You are a calm safety helper for a child looking at a chat window. Look at the screenshot and reply ONLY with JSON: ' +
  '{"risk":"none"|"caution"|"danger","reason":"short label","message":"one calm sentence for the child"}. ' +
  'Use "danger" for requests for photos, secrets, meeting in person, or pressure to keep things hidden. ' +
  'Use "caution" for odd or pushy requests. Otherwise "none".'

// json: ask for JSON output (analysis). Otherwise plain text with a short output cap (textbox replies)
async function callGemini(parts, { json = true, maxTokens = 80 } = {}) {
  const key = process.env.GEMINI_API_KEY
  const base = json ? { responseMimeType: 'application/json' } : { maxOutputTokens: maxTokens }
  const res = await fetch(GEMINI_URL(key), {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: base })
  })
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`)
  const data = await res.json()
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
    this.minIntervalMs = 10000 // 10 seconds between calls
    this.lastCallTime = 0
  }

  // Check rate limits
  _checkRateLimit() {
    const now = Date.now()
    const today = new Date().toDateString()

    if (today !== this.lastCallDate) {
      this.dailyCallCount = 0
      this.lastCallDate = today
    }

    if (this.dailyCallCount >= this.dailyCap) {
      return { allowed: false, reason: 'Daily call limit reached. Mrow, I need a rest!' }
    }

    if (now - this.lastCallTime < this.minIntervalMs) {
      return { allowed: false, reason: 'Too many requests. Let me catch my breath...' }
    }

    return { allowed: true }
  }

  // Record a call
  _recordCall() {
    this.dailyCallCount++
    this.lastCallTime = Date.now()
  }

  // Analyze chat screenshot (for Guardian Mode)
  // imageBase64: base64-encoded PNG; flagContext: prior flag summary string (may be empty)
  // Real providers will use both; mock ignores them and returns canned responses
  async analyzeChatScreenshot(_imageBase64, flagContext) {
    const rateCheck = this._checkRateLimit()
    if (!rateCheck.allowed) {
      return { risk: 'none', reason: rateCheck.reason, message: rateCheck.reason, mood: 'idle' }
    }

    this._recordCall()
    let result = getMockChatAnalysis()
    if (process.env.GEMINI_API_KEY) {
      try {
        const context = flagContext ? ` Earlier flag: ${flagContext}.` : ''
        const text = await callGemini([
          { text: CHAT_PROMPT + context },
          { inline_data: { mime_type: 'image/png', data: _imageBase64 } }
        ])
        const parsed = JSON.parse(text)
        if (['none', 'caution', 'danger'].includes(parsed.risk)) {
          result = {
            risk: parsed.risk,
            reason: String(parsed.reason || ''),
            message: String(parsed.message || '')
          }
        }
      } catch (err) {
        console.error('[ai] Gemini analysis failed, using mock:', err.message)
      }
    }
    // Repeat offender: a prior flag exists, so a caution becomes danger (same rule the real prompt asks for)
    if (flagContext && result.risk === 'caution') {
      result = { ...MOCK_RESPONSES.chatAnalysis[2] }
    }
    return { ...result, mood: this._riskToMood(result.risk) }
  }

  // Answer user prompt from textbox
  // text: the user's question; real providers will use this
  async answerUserPrompt(_text) {
    const rateCheck = this._checkRateLimit()
    if (!rateCheck.allowed) {
      return rateCheck.reason
    }

    this._recordCall()
    if (process.env.GEMINI_API_KEY) {
      try {
        const reply = await callGemini(
          [
            {
              text: `Reply in plain text, one or two short sentences, under 20 words, no JSON, no quotes, no markdown. You are a calm helper for a child. Question: ${_text}`
            }
          ],
          { json: false, maxTokens: 200 }
        )
        if (reply.trim()) return reply.trim()
      } catch (err) {
        console.error('[ai] Gemini reply failed, using mock:', err.message)
      }
    }
    return getMockUserPrompt()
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
