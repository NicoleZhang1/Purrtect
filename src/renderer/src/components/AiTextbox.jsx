import { useRef } from 'react'
import PropTypes from 'prop-types'

// AiTextbox: small textarea that sends text on Enter (Shift+Enter = newline).
// Styled via .ai-textbox-wrap and .ai-textbox in main.css.
function AiTextbox({ onSend, disabled, placeholder }) {
  const inputRef = useRef(null)

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      const trimmed = inputRef.current?.value.trim()
      if (trimmed && !disabled) {
        onSend(trimmed)
        inputRef.current.value = ''
      }
    }
  }

  return (
    <div className="ai-textbox-wrap">
      <textarea
        ref={inputRef}
        className="ai-textbox"
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        spellCheck={false}
        rows={1}
      />
    </div>
  )
}

AiTextbox.propTypes = {
  onSend: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  placeholder: PropTypes.string
}

AiTextbox.defaultProps = {
  disabled: false,
  placeholder: 'Ask the cat...'
}

export default AiTextbox
