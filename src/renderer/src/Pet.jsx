import { moods } from './moods'
import PropTypes from 'prop-types'

const FRAME = 32
const SCALE = 5 // 32px * 5 = 160px on screen

function Pet({ mood = 'neutral' }) {
  const m = moods[mood] ?? moods.neutral
  const size = FRAME * SCALE
  const total = size * m.frames

  return (
    <div
      key={mood}
      className="pet-sprite"
      style={{
        '--size': `${size}px`,
        '--total': `${total}px`,
        '--frames': m.frames,
        '--dur': `${m.frames / m.fps}s`,
        backgroundImage: `url(${m.sheet})`
      }}
    />
  )
}

Pet.propTypes = {
  mood: PropTypes.string
}

export default Pet
