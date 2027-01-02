import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { pageUrl } from '../data/seo'
import { api } from '../lib/api'
import Avatar from './Avatar'
import Link from './Link'
import { MarkIcon } from './Marks'
import ShareButton from './ShareButton'
import Tick from './Tick'

const STEPS = [1, 3, 10, 25, 50] // friends for each level of the Magnet badge; the API has the same

export default function InvitePage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api('/me/invites').then(setData, (err) => setError(err.message)) }, [])
  if (!data) return error ? <p className="cm-error" role="alert">{error}</p> : <p className="cm-empty">Loading…</p>

  const path = `/invite/${data.handle}`
  const next = STEPS.find((n) => n > data.done)
  const copy = () => navigator.clipboard.writeText(pageUrl(path)).then(() => toast.success('Link copied'), () => window.prompt('Copy this link', pageUrl(path)))
  const todo = (f) => [!f.profile && 'add a picture and a bio', f.days < data.needDays && `post on ${data.needDays - f.days} more ${data.needDays - f.days === 1 ? 'day' : 'days'}`].filter(Boolean).join(', ')

  return (
    <>
      <section className="cm-panel cm-tk cm-inv">
        <h2>Invite a friend, get {data.coins} coins</h2>
        <p className="cm-muted">Your friend gets {data.friendCoins} coins too. Coins come once they have a picture and a bio, and posted or replied on {data.needDays} different days.</p>
        <div className="cm-inv__link">
          <code>{pageUrl(path).replace(/^https?:\/\/(www\.)?/, '')}</code>
          <button type="button" className="btn btn--light btn--sm" onClick={copy}><Copy size={15} aria-hidden="true" /> Copy</button>
          <ShareButton path={path} title="Join me on Stackfolk" text="I am building on Stackfolk. Join me: share your work, keep a streak and earn badges." label="Send invite" accent />
        </div>
        <ul className="cm-inv__road" aria-label="Levels of the Magnet badge">
          {STEPS.map((n, i) => (
            <li key={n} className={data.done >= n ? 'is-done' : ''}>
              <MarkIcon id="magnet" level={i + 1} levels={5} size={54} off={data.done < n} />
              <span>{n} {n === 1 ? 'friend' : 'friends'}</span>
            </li>
          ))}
        </ul>
        <p className="cm-muted">{next ? `${next - data.done} more for the next level of your Magnet badge.` : 'You have the highest level of the Magnet badge.'} Coins are for up to {data.limit} friends in 30 days; the badge counts everyone.</p>
      </section>
      <section className="cm-panel cm-tk">
        <h2>Your friends</h2>
        <p className="cm-muted">{data.total ? `${data.total} joined, ${data.done} active, ${data.earned} coins earned.` : 'Nobody has joined with your link yet.'} {data.earned > 0 && <Link to="/shop" className="cm-textbtn">Spend them</Link>}</p>
        {data.friends.length > 0 && (
          <ul className="cm-inv__friends">
            {data.friends.map((f) => (
              <li key={f.person.handle}>
                <Link to={`/u/${f.person.handle}`} className="cm-person"><Avatar user={f.person} size={38} /><span><b>{f.person.name}<Tick user={f.person} /></b><span className="cm-meta">{f.done ? `@${f.person.handle}` : `Still to do: ${todo(f) || 'open their profile once'}`}</span></span></Link>
                {f.done ? <span className="cm-ghsync__ok"><Check size={15} aria-hidden="true" /> Active</span> : <span className="cm-meta">{f.days}/{data.needDays} days</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
