import Lenis from 'lenis'

/**
 * One scroll source for the whole page.
 * Lenis gives smooth wheel scrolling on desktop; touch devices keep their
 * native scroll (no syncTouch), and reduced-motion users get plain scrolling.
 * Everything that reacts to scroll subscribes here instead of adding its own listener.
 */

const NAV_OFFSET = -88
const subs = new Set()
let lenis = null
let state = { scroll: 0, velocity: 0, direction: 0, vh: 0 }

const emit = () => subs.forEach((fn) => fn(state))

export function initScroll() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const update = (scroll, velocity = 0, direction = 0) => {
    state = { scroll, velocity, direction, vh: window.innerHeight }
    emit()
  }

  let cleanupNative = () => {}

  if (!reduce) {
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.11,
      wheelMultiplier: 1,
      anchors: { offset: NAV_OFFSET },
      stopInertiaOnNavigate: true,
    })
    lenis.on('scroll', (l) => update(l.scroll, l.velocity, l.direction))
  } else {
    let ticking = false
    const onNative = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        update(window.scrollY)
      })
    }
    window.addEventListener('scroll', onNative, { passive: true })
    cleanupNative = () => window.removeEventListener('scroll', onNative)
  }

  const onResize = () => update(lenis ? lenis.scroll : window.scrollY)
  window.addEventListener('resize', onResize)
  update(window.scrollY)

  return () => {
    window.removeEventListener('resize', onResize)
    cleanupNative()
    lenis?.destroy()
    lenis = null
  }
}

/** Subscribe to scroll updates. Called once immediately. Returns an unsubscribe fn. */
export function onScroll(fn) {
  subs.add(fn)
  fn(state)
  return () => subs.delete(fn)
}

export const getScroll = () => state

/** Pause / resume page scrolling (used by the modal). */
export function lockScroll(locked) {
  if (!lenis) return
  if (locked) lenis.stop()
  else lenis.start()
}

export function scrollToTarget(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: NAV_OFFSET })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + NAV_OFFSET })
}
