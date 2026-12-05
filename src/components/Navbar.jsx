/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import Arrow from './Arrow'
import { onScroll } from '../lib/scroll'
import './Navbar.css'

const navLinks = [
  { label: 'The event', href: '#event' },
  { label: 'Why us', href: '#community' },
  { label: 'The day', href: '#program' },
  { label: 'Tracks', href: '#hackathons' },
  { label: 'Past events', href: '#past-events' },
  { label: 'FAQ', href: '#faq' },
]

export default function Navbar({ onOpenApply }) {
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const barRef = useRef(null)

  // Scroll state: shadow once scrolled, tuck away while scrolling down, progress line.
  useEffect(() => {
    let lastY = 0
    return onScroll(({ scroll, vh }) => {
      setScrolled(scroll > 24)
      if (Math.abs(scroll - lastY) > 6) {
        setHidden(scroll > lastY && scroll > vh * 0.9)
        lastY = scroll
      }
      const max = document.documentElement.scrollHeight - vh
      barRef.current?.style.setProperty('--progress', max > 0 ? (scroll / max).toFixed(4) : 0)
    })
  }, [])

  // Which section sits under the middle of the screen right now (none over the hero)
  useEffect(() => {
    let spans = []
    const measure = () => {
      spans = navLinks
        .map((l) => document.querySelector(l.href))
        .filter(Boolean)
        .map((el) => {
          const r = el.getBoundingClientRect()
          return { id: `#${el.id}`, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }
        })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    const off = onScroll(({ scroll, vh }) => {
      const line = scroll + (vh || window.innerHeight) * 0.45
      const hit = spans.find((s) => line >= s.top && line < s.bottom)
      setCurrent(hit ? hit.id : '')
    })
    return () => {
      off()
      ro.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''} ${open ? 'nav--open' : ''} ${hidden && !open ? 'nav--hidden' : ''}`}>
      <nav className="nav__bar" aria-label="Main">
        <a href="#hero" className="nav__logo" aria-label="Stackfolk home">
          <img src="/logo-dark.png" alt="Stackfolk" width="1225" height="250" />
        </a>

        <ul className="nav__links">
          {navLinks.map((link) => (
            <li key={link.label}>
              <a href={link.href} className="nav__link" aria-current={current === link.href ? 'true' : undefined}>{link.label}</a>
            </li>
          ))}
        </ul>

        <div className="nav__end">
          <button type="button" onClick={onOpenApply} className="btn btn--dark btn--sm nav__cta">
            Apply now
            <Arrow />
          </button>
          <button
            type="button"
            className="nav__toggle"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="nav-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <span /><span />
          </button>
        </div>
        <span className="nav__progress" ref={barRef} aria-hidden="true" />
      </nav>

      <div id="nav-menu" className="nav__menu" hidden={!open}>
        {navLinks.map((link, i) => (
          <a key={link.label} href={link.href} className="nav__menu-link" onClick={() => setOpen(false)}>
            <span className="nav__menu-num">0{i + 1}</span>
            {link.label}
          </a>
        ))}
        <button
          type="button"
          className="btn btn--dark nav__menu-cta"
          onClick={() => {
            setOpen(false)
            onOpenApply?.()
          }}
        >
          Apply for Zero-Hack
          <Arrow />
        </button>
      </div>
    </header>
  )
}
