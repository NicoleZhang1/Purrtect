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

    // Real provider implementation would go here; for now both modes use the mock.
    this._recordCall()
    let result = getMockChatAnalysis()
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

    if (this.mode === 'mock') {
      this._recordCall()
      return getMockUserPrompt()
    }

    // Real provider implementation would go here
    this._recordCall()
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
