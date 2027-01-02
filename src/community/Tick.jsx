/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { useEffect, useRef, useState } from 'react'
import { BadgeCheck } from 'lucide-react'
import Link from './Link'

const ROLE_TITLES = {
  akshit: 'Co-founder & CTO',
  akshittiwari: 'Co-founder & CTO',
  akshittiwarii: 'Co-founder & CTO',
  rajan: 'Founder',
}

/** What each colour means. The API decides who has one; see backend/api/ticks.go. */
export const TICKS = {
  gold: 'Stackfolk team',
  blue: 'Verified builder',
  pink: 'Verified artist',
  green: 'Community star',
}

/** "org" for @stackfolk, "team" for its team. The API says so, because a username can change hands. */
export function officialTier(user) {
  if (!user) return ''
  if (user.official === 'org' || user.badge?.id === 'official') return 'org'
  return user.founder || user.official === 'team' ? 'team' : ''
}

function roleTitle(user) {
  return ROLE_TITLES[String(user.handle || '').toLowerCase()] || (user.founder ? 'Founder' : '')
}

function AffiliationMark({ roleTitle }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <span
      ref={wrap}
      className="cm-aff-wrap"
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="cm-aff-mark"
        aria-label="Affiliated with @stackfolk"
        aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v) }}
      >
        <img src="/apple-touch-icon.png" alt="Stackfolk" width="14" height="14" />
      </button>
      {open && (
        <span className="cm-aff-pop" role="tooltip">
          <img src="/apple-touch-icon.png" alt="" width="20" height="20" />
          <span className="cm-aff-pop__body">
            <b>
              Affiliated with{' '}
              <Link to="/u/stackfolk" className="cm-aff-pop__link" onClick={() => setOpen(false)}>@stackfolk</Link>
            </b>
            {roleTitle && <small>{roleTitle}</small>}
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * The tick after a name. Everyone has one at most: gold for the Stackfolk team, and blue, pink or green for
 * members who earned it. The team also gets the Stackfolk `S`; hover or click it for "Affiliated with @stackfolk".
 */
export default function Tick({ user, size = 15, affiliated = true }) {
  const tier = officialTier(user)
  const color = tier ? 'gold' : user?.tick
  if (!TICKS[color]) return null
  const title = tier === 'team' ? roleTitle(user) : ''
  const label = tier === 'org' ? 'Official Stackfolk account' : title || TICKS[color]
  return (
    <span className={`cm-tick cm-tick--${color}`} role="img" aria-label={label} title={label}>
      <BadgeCheck size={size} aria-hidden="true" />
      {tier === 'team' && affiliated && <AffiliationMark roleTitle={title} />}
    </span>
  )
}

/** Says in words, under the name on a profile or hover card, what the tick is for. */
export function OfficialPill({ user }) {
  const tier = officialTier(user)
  const color = tier ? 'gold' : user?.tick
  if (!TICKS[color]) return null
  const title = tier === 'org' ? 'Official organization' : (tier && roleTitle(user)) || TICKS[color]
  return (
    <p className={`cm-officialpill cm-officialpill--${color}`}>
      <span className={`cm-tick cm-tick--${color}`} aria-hidden="true">
        <BadgeCheck size={13} />
      </span>
      <span>{title}</span>
    </p>
  )
}
