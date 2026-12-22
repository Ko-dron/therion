const TIPS = [4.5, 3, 4.2, 6.5] // how high each stretched finger reaches, index to little finger
const ARROWS = {
  right: ['M26 16h5m-2-2.5 2.5 2.5-2.5 2.5'],
  left: ['M6 16H1m2-2.5L.5 16 3 18.5'],
  up: ['M16 6V1m-2.5 2L16 .5 18.5 3'],
  down: ['M16 26v5m-2.5-2 2.5 2.5 2.5-2.5'],
}
ARROWS.all = Object.values(ARROWS).flat()

/** A small line drawing of a hand sign, built from which fingers are out (see hands/gestures.js). */
export function HandGlyph({ gesture, size = 32 }) {
  const { fingers, pinch, turn = 0, arrow } = gesture
  const [thumb, ...rest] = fingers
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g transform={`rotate(${turn} 16 16) translate(16 16) scale(${arrow ? 0.72 : 1}) translate(-12.5 -13.5)`}>
        <rect x="7.5" y="12" width="11" height="10.5" rx="3.2" strokeWidth="1.5" />
        {pinch ? (
          <>
            <path d="M8.8 13.5 5.2 7.5" strokeWidth="2.4" />
            <path d="M8 18 2.8 13 4.4 8.2" strokeWidth="2.4" />
          </>
        ) : (
          <path d={thumb ? 'M8 17.5 2.2 14.5' : 'M8.5 17.5h5'} strokeWidth="2.4" />
        )}
        {rest.map((out, index) =>
          pinch && index === 0 ? null : (
            <path key={index} d={`M${9 + index * 2.7} 13.5V${out ? TIPS[index] : 10.6}`} strokeWidth="2.2" />
          ),
        )}
      </g>
      {arrow && ARROWS[arrow].map((path) => <path key={path} d={path} strokeWidth="1.4" className="text-accent" stroke="currentColor" />)}
    </svg>
  )
}
