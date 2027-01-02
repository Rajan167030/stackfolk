/* eslint-disable react/prop-types */
import { useId } from 'react'
import './Marks.css'

/* Earned badges, in a row like on Discord. They look like enamel pins: a dark plate, a drawing in the badge's own
   colours, and a metal rim that says the level. The API decides who has which; see backend/api/ticks.go. */

const HI = 'rgba(255,255,255,.5)'
const LO = 'rgba(0,0,0,.28)'
const INK = '#14151b'

// Each drawing is [light colour, dark colour, drawing], where c is the paint made of the two
const PINS = {
  team: ['#ffe9a8', '#b57a0c', () => <image href="/apple-touch-icon.png" x="6" y="6" width="36" height="36" />],
  streak: ['#ffc24d', '#f0361a', (c) => (
    <><path d="M25 9c1 6 10 10 10 19a11 11 0 0 1-22 0c0-4 2-8 5-10 0 3 1 5 3 6 0-6 0-11 4-15Z" fill={c} /><path d="M24 25c2 3 4.5 4.5 4.5 8a4.5 4.5 0 0 1-9 0c0-3.5 3.5-5 4.5-8Z" fill="#fff3c4" /></>
  )],
  early: ['#ffd98a', '#ef6c5a', (c) => (
    <><path d="M14 29a10 10 0 0 1 20 0Z" fill={c} /><g stroke={c} strokeWidth="2.8" strokeLinecap="round"><path d="M24 10.5v4M12.5 15.5l2.8 2.8M35.5 15.5l-2.8 2.8" stroke="#ffd98a" /></g><path d="M11 32h26v2.8H11ZM16 37h16v2.6H16Z" fill="#ef6c5a" /></>
  )],
  profile: ['#8ff3ff', '#2487d8', (c) => (
    <g fill="none" stroke={c} strokeWidth="2.7" strokeLinecap="round"><path d="M14.5 32c-1.8-4-2-8-1-11.5a11 11 0 0 1 21.5 3c.2 3.5-.1 6.5-.9 9.5" /><path d="M19.5 35.5c-1.8-4.5-2.3-8.5-1.5-12a6.2 6.2 0 0 1 12.1 1.5c.2 4-.3 7.5-1.3 11" /><path d="M24 25c.2 4.5-.1 8-.6 12" /></g>
  )],
  github: ['#a9b6ff', '#5a55ee', (c) => (
    <g fill="none" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 15.5 22.5 24 14 32.5" stroke={c} /><path d="M25.5 33.5H35" stroke="#dfe4ff" /></g>
  )],
  artstation: ['#ffb3dd', '#d62f8e', (c) => (
    <><path d="M24 9.5 33 25l-4.5 9h-9L15 25Z" fill={c} /><path d="M24 9.5 33 25l-4.5 9H24Z" fill={LO} /><path d="M24 10v13" stroke={INK} strokeWidth="1.8" /><circle cx="24" cy="25" r="2.7" fill={INK} /><path d="M18.5 36h11v3h-11Z" fill="#ffd3ea" /></>
  )],
  shipper: ['#9ad8ff', '#1f6fe5', (c) => (
    <><path d="M25.5 9.5V29H37C36 20 31 13 25.5 9.5Z" fill={c} /><path d="M22.5 14v15h-10c1-6 5-12 10-15Z" fill="#e3f4ff" /><path d="M10 32h28l-4.5 7h-19Z" fill={c} /></>
  )],
  helper: ['#ff9a6b', '#e23f2e', (c) => (
    <><circle cx="24" cy="24" r="10.5" fill="none" stroke={c} strokeWidth="7" /><circle cx="24" cy="24" r="10.5" fill="none" stroke="#fff4ea" strokeWidth="7" strokeDasharray="6 10.49" strokeDashoffset="3" /></>
  )],
  solver: ['#d5f77a', '#4fa51d', (c) => (
    <g fill="none" stroke={c} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="18.5" cy="18.5" r="6" /><path d="M23 23l12 12M33.5 33.5l3-3M28.5 28.5l3-3" /></g>
  )],
  loved: ['#ff9db0', '#d3184e', (c) => (
    <><path d="M24 38 11 24v-6l5.5-5.5H21l3 3 3-3h4.5L37 18v6Z" fill={c} /><path d="m11 18 5.5-5.5H21l3 3-5.5 6.5Z" fill={HI} /><path d="M37 18v6L24 38l5.5-16Z" fill={LO} /></>
  )],
  events: ['#d9bcff', '#7a3fe0', (c) => (
    <g transform="rotate(-16 24 24)"><path d="M10 15.5h28V21a3 3 0 0 0 0 6v5.5H10V27a3 3 0 0 0 0-6Z" fill={c} /><path d="M30 17v14" stroke={INK} strokeWidth="1.8" strokeDasharray="2.4 2" /><path d="M15 21.5h10M15 26.5h6" stroke="#f4ebff" strokeWidth="2.6" strokeLinecap="round" /></g>
  )],
  host: ['#8ff5dd', '#128a7c', (c) => (
    <><path d="M24 11 39 36H9Z" fill={c} /><path d="M24 11 39 36H24Z" fill={LO} /><path d="m24 22 7 14H17Z" fill="#ffe3a1" /><path d="M24 11V7" stroke="#8ff5dd" strokeWidth="2.2" strokeLinecap="round" /></>
  )],
  magnet: ['#ff8a8a', '#d41f4f', (c) => (
    <><path d="M14 13v12a10 10 0 0 0 20 0V13" fill="none" stroke={c} strokeWidth="7.5" /><path d="M14 11.5v6M34 11.5v6" stroke="#eef1f6" strokeWidth="7.5" /><path d="m25.5 10-4.5 7h6l-4.5 7" fill="none" stroke="#ffe27a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></>
  )],
  gravity: ['#c8a8ff', '#4b2bd6', (c) => (
    <g transform="rotate(-22 24 24)"><ellipse cx="24" cy="24" rx="17" ry="5.5" fill="none" stroke="#ffb36b" strokeWidth="3" /><circle cx="24" cy="24" r="9.5" fill={c} /><path d="M7 24c0 3 7.6 5.5 17 5.5S41 27 41 24" fill="none" stroke="#ffd9a0" strokeWidth="3" strokeLinecap="round" /></g>
  )],
  comet: ['#fff1b0', '#ff8a1f', (c) => (
    <><g strokeLinecap="round" strokeWidth="3.4"><path d="M10.5 10.5 26 26" stroke="#ff5f6d" /><path d="M20 9.5 30 21" stroke="#ff9a4d" /><path d="M9.5 20 21 30" stroke="#c46bff" /></g><circle cx="31" cy="31" r="7.5" fill={c} /><circle cx="28.8" cy="28.8" r="2.2" fill="#fff" /></>
  )],
  owl: ['#9fb0ff', '#3a3f9e', (c) => (
    <><path d="M10 10c3 3 5 4 8 4h12c3 0 5-1 8-4v17c0 7-6 12-14 12S10 34 10 27Z" fill={c} /><circle cx="18" cy="23.5" r="5.6" fill="#fff6d6" /><circle cx="30" cy="23.5" r="5.6" fill="#fff6d6" /><circle cx="18.8" cy="23.5" r="2.6" fill={INK} /><circle cx="29.2" cy="23.5" r="2.6" fill={INK} /><path d="m24 27 2.4 3L24 33.5 21.6 30Z" fill="#ffb13d" /></>
  )],
  phoenix: ['#ffe07a', '#f0413a', (c) => (
    <><path d="M24 9c2.5 3.5 2.5 6.5 1.5 9 5-1.5 9-5 12-10 1.5 11-3 18-9 20 1 4 3.5 7.5 7 11-5.5 0-9-2-11.5-6-2.5 4-6 6-11.5 6 3.5-3.5 6-7 7-11-6-2-10.5-9-9-20 3 5 7 8.5 12 10-1-2.5-1-5.5 1.5-9Z" fill={c} /><path d="M24 20c1.8 3 1.8 6 0 9-1.8-3-1.8-6 0-9Z" fill="#fff8dc" /></>
  )],
  time: ['#ffe3b0', '#b9752a', (c) => (
    <><path d="M15 13h18c0 6-5 8-6.5 11 1.5 3 6.5 5 6.5 11H15c0-6 5-8 6.5-11C20 21 15 19 15 13Z" fill="#cfefff" fillOpacity=".3" /><path d="M18.5 17.5h11c-1.5 2.5-3.8 4-5.5 6.5-1.7-2.5-4-4-5.5-6.5ZM17 35c.5-4 4-5 7-7.5 3 2.5 6.5 3.5 7 7.5Z" fill={c} /><path d="M13 9.5h22v4H13ZM13 34.5h22v4H13Z" fill={c} /></>
  )],
  notfound: ['#9dffc8', '#0aa37f', (c) => (
    <><path d="M7.5 24C12 16.5 17.5 13 24 13s12 3.5 16.5 11C36 31.5 30.5 35 24 35S12 31.5 7.5 24Z" fill={c} /><circle cx="24" cy="24" r="8" fill={INK} /><path d="M24 17.5c2.2 4.3 2.2 8.7 0 13-2.2-4.3-2.2-8.7 0-13Z" fill="#9dffc8" /></>
  )],
  legend: ['#fff0a3', '#d98a06', (c) => (
    <><path d="M11.5 33 9 15.5l8.5 6L24 10l6.5 11.5 8.5-6L36.5 33Z" fill={c} /><path d="M24 10l6.5 11.5 8.5-6L36.5 33H24Z" fill={LO} /><path d="M11.5 35.5h25v3.5h-25Z" fill={c} /><path d="m24 22.5 3.5 4-3.5 4-3.5-4Z" fill="#ff5fa2" /><circle cx="15.5" cy="28.5" r="1.8" fill="#7fe3ff" /><circle cx="32.5" cy="28.5" r="1.8" fill="#7fe3ff" /></>
  )],
}

// Bronze, silver, gold, ice and aurora
const METALS = [['#eeb48c', '#7b4020'], ['#ffffff', '#76808f'], ['#ffe78f', '#b06f05'], ['#d2fffa', '#2a9dc0'], ['#ff8be0', '#5b6bff']]
const PLATE = 'M24 2.5C39.5 2.5 45.5 8.5 45.5 24S39.5 45.5 24 45.5 2.5 39.5 2.5 24 8.5 2.5 24 2.5Z'

/** `levels` is how many the badge has. One without levels has a rim in its own colours. */
export function MarkIcon({ id, level = 1, levels = 1, size = 24, off }) {
  const key = useId()
  const [light, dark, draw] = PINS[id] || PINS.early
  const live = !off && (id === 'legend' || id === 'notfound' || level > 3) // the rare ones have a light running around the rim
  const rim = levels > 1 ? METALS[Math.min(Math.max(level, 1), METALS.length) - 1] : [light, dark]
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`cm-mark${off ? ' is-off' : ''}`} aria-hidden="true">
      <linearGradient id={`${key}p`} x1="0" y1="0" x2=".4" y2="1"><stop stopColor={light} /><stop offset="1" stopColor={dark} /></linearGradient>
      <linearGradient id={`${key}r`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={rim[0]} /><stop offset=".5" stopColor={rim[1]} /><stop offset="1" stopColor={rim[0]} /></linearGradient>
      <path d={PLATE} fill={id === 'team' ? '#111113' : INK} stroke={`url(#${key}r)`} strokeWidth="3" />
      {live && <path className="cm-mark__light" d={PLATE} pathLength="100" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
      {draw(`url(#${key}p)`)}
    </svg>
  )
}

const day = (at) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(at))

/** The row on a profile. Hover, tap or focus a badge to see what it is for. */
export default function Marks({ list, size = 28 }) {
  if (!list?.length) return null
  return (
    <ul className="cm-marks" aria-label="Earned badges">
      {list.map((m) => (
        <li key={m.id}>
          <button type="button" aria-label={`${m.name}: ${m.text}`}><MarkIcon id={m.id} level={m.level} levels={m.levels} size={size} /></button>
          <span className="cm-marks__tip" aria-hidden="true">
            <MarkIcon id={m.id} level={m.level} levels={m.levels} size={46} />
            <span><b>{m.name}{m.levels > 1 && ` · Level ${m.level}`}</b>{m.text}<small>Since {day(m.at)}</small></span>
          </span>
        </li>
      ))}
    </ul>
  )
}
