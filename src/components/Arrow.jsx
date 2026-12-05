/* eslint-disable react/prop-types */
export default function Arrow({ size = 14, diagonal = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true"
      style={diagonal ? { transform: 'rotate(-45deg)' } : undefined}>
      <path d="M1.5 7h11M8 2.5 12.5 7 8 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
