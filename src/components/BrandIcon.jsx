/* eslint-disable react/prop-types */
import { siDiscord, siX, siGithub, siInstagram } from 'simple-icons'

const ICONS = { discord: siDiscord, x: siX, github: siGithub, instagram: siInstagram }

/** Official brand marks from Simple Icons, rendered inline. */
export default function BrandIcon({ name, size = 20, color = 'currentColor', brandColor = false, title }) {
  const icon = ICONS[name]
  if (!icon) return null
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={brandColor ? `#${icon.hex}` : color}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <path d={icon.path} />
    </svg>
  )
}

export const brandHex = (name) => (ICONS[name] ? `#${ICONS[name].hex}` : null)
