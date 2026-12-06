// Purrtect contact flag store
// Stores patterns, NOT conversations. One record per flagged contact.
// Saved to app.getPath('userData')/flags.json.
// No message text or screenshots are stored.

import { app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync } from 'fs'

const EXPIRY_MS = 60 * 24 * 60 * 60 * 1000 // 60 days

function getPath() {
  return join(app.getPath('userData'), 'flags.json')
}

function load() {
  try {
    if (existsSync(getPath())) {
      const raw = readFileSync(getPath(), 'utf8')
      return JSON.parse(raw)
    }
  } catch {
    /* corrupted — start fresh */
  }
  return []
}

function save(flags) {
  try {
    writeFileSync(getPath(), JSON.stringify(flags, null, 2), 'utf8')
  } catch (err) {
    console.error('[flags] save failed:', err.message)
  }
}

function purgeExpired(flags) {
  const cutoff = Date.now() - EXPIRY_MS
  return flags.filter((f) => f.lastSeen > cutoff)
}

// ---------- Public API ----------

// Add or update a flag for a contact.
// Fields: app (string), contact (string), level ('caution'|'danger'), reason (string)
export function addFlag({ app: appName, contact, level, reason }) {
  let flags = purgeExpired(load())
  const idx = flags.findIndex((f) => f.app === appName && f.contact === contact)
  const now = Date.now()

  if (idx >= 0) {
    flags[idx].count += 1
    flags[idx].lastSeen = now
    flags[idx].level = level // escalate if needed
    flags[idx].reason = reason
  } else {
    flags.push({ app: appName, contact, level, reason, count: 1, firstSeen: now, lastSeen: now })
  }

  save(flags)
  return flags[idx >= 0 ? idx : flags.length - 1]
}

// Get all current (non-expired) flags
export function getFlags() {
  return purgeExpired(load())
}

// Delete a specific flag by app+contact
export function deleteFlag(appName, contact) {
  const flags = purgeExpired(load()).filter((f) => !(f.app === appName && f.contact === contact))
  save(flags)
}

// Mark a contact as fine — removes the flag
export function clearFlag(appName, contact) {
  deleteFlag(appName, contact)
}

// Get context string to inject into AI prompt for a known target
// Returns empty string if no prior flag
export function getFlagContext(appName, contact) {
  if (!contact) return ''
  const flags = purgeExpired(load())
  const flag = flags.find((f) => f.app === appName && f.contact === contact)
  if (!flag) return ''
  return (
    `Note: this contact (${flag.contact} on ${flag.app}) was flagged ${flag.count} time(s) ` +
    `before as "${flag.level}" — ${flag.reason}. If risk continues, escalate.`
  )
}
