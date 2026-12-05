import { InstantCamera } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import './PastEvents.css'

const eventGlimpses = [
  { id: 'group', tag: 'Summit 2026 · 60+ founders and VCs', image: '/events/event-group.jpg', span: 'large' },
  { id: 'audience', tag: 'Live audience · Create Hall', image: '/events/event-audience.jpg', span: 'tall' },
  { id: 'masters-union', tag: 'Masters’ Union · Fireside session', image: '/events/event-masters-union.jpg', span: 'medium' },
  { id: 'panel', tag: 'Panel · From startup to scale-up', image: '/events/event-panel.jpg', span: 'wide' },
]

export default function PastEvents() {
  return (
    <section className="past-events section section--ruled" id="past-events">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div className="past-events__title-wrap">
            <Eyebrow num="04" data-reveal>Past events</Eyebrow>
            <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              We have done
              <br />
              this <span className="mark">before.</span>
            </h2>
            <InstantCamera className="sticker past-events__camera" size={96} rotate={10} aria-hidden="true" />
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            Summits, fireside chats and rooms packed past capacity. A few moments from the events that got us here.
          </p>
        </div>

        <div className="past-events__grid">
          {eventGlimpses.map((item, i) => (
            <figure
              key={item.id}
              className={`past-events__card past-events__card--${item.span}`}
              data-reveal
              style={{ '--d': `${80 + i * 70}ms` }}
            >
              <div className="past-events__img" data-speed="-0.06">
                <img src={item.image} alt={item.tag} loading="lazy" decoding="async" />
              </div>
              <figcaption className="past-events__tag">{item.tag}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
