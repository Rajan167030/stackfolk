/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { BadgeCheck, Check } from 'lucide-react'
import { toast } from 'sonner'
import { setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Link from './Link'
import { MarkIcon } from './Marks'
import { TICKS } from './Tick'
import { forgetAll } from './store'

const FOR = {
  gold: 'Only for people who work on Stackfolk. It cannot be earned.',
  blue: 'For developers who build in public.',
  pink: 'For artists and designers.',
  green: 'For people who keep the community going.',
}
const WHERE = { profile: '/me/profile', github: '/me/streak', artstation: '/me/streak', artworks: '/me/streak', shipped: '/feed', pictures: '/feed', helped: '/feed', events: '/events' }

const Sign = ({ color, size }) => <span className={`cm-tick cm-tick--${color}`}><BadgeCheck size={size} aria-hidden="true" /></span>

export default function TicksPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const show = (res) => {
    setData(res)
    setSession({ user: res.user })
  }
  useEffect(() => { api('/me/ticks').then(show, (err) => setError(err.message)) }, [])

  const choose = async (tick) => {
    setBusy(true)
    setError('')
    try {
      show(await api('/me/tick', { method: 'PUT', body: { tick } }))
      forgetAll() // posts show the tick too
      toast.success(`Your tick is ${tick} now`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!data) return error ? <p className="cm-error" role="alert">{error}</p> : <p className="cm-empty">Loading…</p>
  const marks = data.marks.filter((m) => m.id !== 'team' || m.level) // only the team sees its own badge
  const won = marks.filter((m) => m.level).length
  return (
    <>
      <section className="cm-panel cm-tk">
        {data.tick ? (
          <div className="cm-tk__now"><Sign color={data.tick} size={42} /><div><h2>{TICKS[data.tick]}</h2><p className="cm-muted">This {data.tick} tick shows next to your name everywhere.</p></div></div>
        ) : (
          <><h2>Earn your tick</h2><p className="cm-muted">Finish every step of one colour and the tick is yours at once. Nobody can buy one.</p></>
        )}
        {error && <p className="cm-error" role="alert">{error}</p>}
        <ul className="cm-tk__list">
          {data.tick === 'gold' ? <li className="cm-tk__card cm-tk__card--gold is-mine"><h3><Sign color="gold" size={22} />{TICKS.gold}</h3><p className="cm-muted">{FOR.gold}</p></li> : data.ticks.map(({ color, steps, ready }) => {
            const mine = data.tick === color
            return (
              <li key={color} className={`cm-tk__card cm-tk__card--${color} ${mine ? 'is-mine' : ''}`}>
                <h3><Sign color={color} size={22} />{TICKS[color]}<small>{mine ? 'Yours' : `${steps.filter((s) => s.have >= s.need).length} of ${steps.length}`}</small></h3>
                <p className="cm-muted">{FOR[color]}</p>
                <ul className="cm-tk__steps">
                  {steps.map((s) => {
                    const done = s.have >= s.need
                    return (
                      <li key={s.id} className={done ? 'is-done' : ''}>
                        <i aria-hidden="true">{done && <Check size={13} strokeWidth={3} />}</i>
                        <span>{!done && WHERE[s.id] ? <Link to={WHERE[s.id]}>{s.text}</Link> : s.text}{done && <span className="sr-only"> (done)</span>}</span>
                        {!done && s.need > 1 && <em>{s.have}/{s.need}</em>}
                      </li>
                    )
                  })}
                </ul>
                {ready && !mine && <button type="button" className="btn btn--accent btn--sm" disabled={busy} onClick={() => choose(color)}>Use this tick</button>}
              </li>
            )
          })}
        </ul>
        {data.tick !== 'gold' && <p className="cm-muted">You can have one tick. If you earn more, choose the colour you like. You keep it, unless you disconnect the GitHub or ArtStation account it belongs to. Gold is only for the Stackfolk team.</p>}
      </section>
      <section className="cm-panel cm-tk">
        <h2>Badges ({won} of {marks.length})</h2>
        <p className="cm-muted">You can collect all of them. They show on your profile, one of them is a secret, and some get a new metal rim with every level: bronze, silver, gold, ice and aurora.</p>
        <ul className="cm-tk__marks">
          {marks.map((m) => {
            const full = m.level === m.levels
            return (
              <li key={m.id}>
                <MarkIcon id={m.id} level={m.level} levels={m.levels} size={52} off={!m.level} />
                <div>
                  <b>{m.name}{m.levels > 1 && m.level > 0 && ` · Level ${m.level}`}</b>
                  <span>{full ? m.text : m.level ? `Next: ${m.next}` : m.next}</span>
                  {!full && m.need > 1 && <span className="cm-bar" role="img" aria-label={`${m.have} of ${m.need}`}><span style={{ width: `${(m.have / m.need) * 100}%` }} /></span>}
                  {!m.level && <span className="sr-only">Not earned yet</span>}
                  {m.id === 'magnet' && !full && <Link to="/me/invite" className="cm-textbtn">Get your invite link</Link>}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="cm-muted">For ticks and badges, days and artworks from GitHub and ArtStation count after you <Link to="/me/streak">confirm the account is yours</Link>.</p>
      </section>
    </>
  )
}
