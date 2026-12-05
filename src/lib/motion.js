import { onScroll } from './scroll'

/**
 * Scroll-linked motion, driven by the shared scroll source.
 *
 *  [data-speed="0.1"]  parallax: moves against the scroll by that factor
 *  [data-progress]     gets a --p CSS variable, 0 when the element's top enters
 *                      the bottom of the viewport, 1 when its bottom leaves the top.
 *                      data-progress="pin" measures across the element's own scroll
 *                      length instead (for sticky sections); data-progress="exit" goes
 *                      0 to 1 as the element scrolls off the top (for the hero).
 *
 * Positions are measured on resize only (offsetTop ignores transforms), so a
 * scroll frame is pure arithmetic plus style writes, no layout reads.
 */

function absTop(el) {
  let t = 0
  for (let n = el; n; n = n.offsetParent) t += n.offsetTop
  return t
}

export function initMotion() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let items = []
  let last = { scroll: window.scrollY, vh: window.innerHeight }

  const measure = () => {
    const small = window.innerWidth < 768
    items = [...document.querySelectorAll('[data-speed], [data-progress]')].map((el) => ({
      el,
      top: absTop(el),
      h: el.offsetHeight,
      speed: reduce ? 0 : Number(el.dataset.speed || 0) * (small ? 0.5 : 1),
      progress: el.hasAttribute('data-progress'),
      mode: el.dataset.progress || 'view',
    }))
    apply(last)
  }

  const apply = ({ scroll, vh }) => {
    last = { scroll, vh: vh || window.innerHeight }
    const v = last.vh
    for (const it of items) {
      const { el, top, h } = it
      const inView = scroll + v > top - 200 && scroll < top + h + 200
      if (it.speed && inView) {
        const offset = top + h / 2 - (scroll + v / 2)
        el.style.transform = `translate3d(0, ${(offset * it.speed).toFixed(1)}px, 0)`
      }
      if (it.progress) {
        const p =
          it.mode === 'pin' ? (scroll - top + v * 0.2) / Math.max(1, h - v * 0.6)
          : it.mode === 'exit' ? (scroll - top) / Math.max(1, h)
          : (scroll + v - top) / (v + h)
        const val = Math.min(1, Math.max(0, p)).toFixed(3)
        if (val !== it.last) {
          it.last = val
          el.style.setProperty('--p', val)
        }
      }
    }
  }

  const off = onScroll(apply)
  const ro = new ResizeObserver(() => measure())
  ro.observe(document.body)
  window.addEventListener('load', measure)
  measure()

  return () => {
    off()
    ro.disconnect()
    window.removeEventListener('load', measure)
  }
}

/** Eased pointer position over an element, in [-1, 1], passed to onMove. Fine pointers only. */
export function trackPointer(el, onMove) {
  if (!el || !window.matchMedia('(pointer: fine)').matches) return () => {}
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  let raf = 0
  let tx = 0, ty = 0, x = 0, y = 0
  const loop = () => {
    x += (tx - x) * 0.08
    y += (ty - y) * 0.08
    onMove(x, y)
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(loop) : 0
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop) }
  const move = (e) => {
    const r = el.getBoundingClientRect()
    tx = ((e.clientX - r.left) / r.width) * 2 - 1
    ty = ((e.clientY - r.top) / r.height) * 2 - 1
    kick()
  }
  const leave = () => { tx = 0; ty = 0; kick() }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => {
    cancelAnimationFrame(raf)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
  }
}
