import { useState, useEffect, useCallback } from 'react'
import PropTypes from 'prop-types'

// FlagsPanel: shows the contact flag store. Toggle-able overlay inside the main window.
// Styled via .flags-* classes in main.css.

function relativeDate(ts) {
  const days = Math.floor((Date.now() - ts) / 86400000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days}d ago`
}

function FlagsPanel({ onClose }) {
  const [flags, setFlags] = useState([])

  // Loads flags from the main process. Used on mount and after each change.
  const refresh = useCallback(() => {
    return window.cat?.getFlags().then((data) => setFlags(data || []))
  }, [])

  // Initial load: fetch inside the effect and guard against setting state after unmount.
  useEffect(() => {
    let active = true
    window.cat?.getFlags().then((data) => {
      if (active) setFlags(data || [])
    })
    return () => {
      active = false
    }
  }, [])

  const handleDelete = async (appName, contact) => {
    window.cat?.deleteFlag(appName, contact)
    await refresh()
  }

  const handleClear = async (appName, contact) => {
    window.cat?.clearFlag(appName, contact)
    await refresh()
  }

  return (
    <div className="flags-panel">
      <div className="flags-header">
        <span>What I remember</span>
        <button className="flags-close" onClick={onClose}>
          ✕
        </button>
      </div>
      {flags.length === 0 ? (
        <div className="flags-empty">Nothing flagged yet. Mrow!</div>
      ) : (
        <ul className="flags-list">
          {flags.map((f, i) => (
            <li key={i} className="flags-item">
              <div className="flags-name">
                {f.contact || '(unknown)'} · {f.app}
              </div>
              <div className="flags-meta">
                {f.level} · {f.count}× · last {relativeDate(f.lastSeen)}
              </div>
              <div className="flags-reason">{f.reason}</div>
              <div className="flags-actions">
                <button onClick={() => handleClear(f.app, f.contact)}>This person is fine</button>
                <button onClick={() => handleDelete(f.app, f.contact)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

FlagsPanel.propTypes = {
  onClose: PropTypes.func.isRequired
}

export default FlagsPanel
