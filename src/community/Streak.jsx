/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronUp, Copy, Flame, GitBranch, RefreshCw, Sparkles, Unlink } from 'lucide-react'
import BrandIcon from '../components/BrandIcon'
import { setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Link from './Link'
import RollingNumber from './RollingNumber'

const MORPH_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.15 }

const DAY = 86_400_000
const key = (time) => new Date(time).toISOString().slice(0, 10)
const nice = (day, options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(day))
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
const level = (n) => (n > 4 ? 4 : n > 2 ? 3 : n)

/** Streak numbers and active days (posts, replies, GitHub pushes/PRs and ArtStation artworks). */
export function useActivity(handle) {
  const [data, setData] = useState(null)
  const reload = useCallback(() => {
    if (handle) api(`/members/${handle}/activity`).then(setData, () => {}) // the page works without it
  }, [handle])
  useEffect(() => reload(), [reload])
  return [data, reload]
}

/** Compact streak widget for the right sidebar. Auto-collapses into a slim bar once today counts. */
export function StreakCard({ data, onDraftCommit }) {
  const [expanded, setExpanded] = useState(false)
  if (!data) return null
  const active = new Set(data.days.map((d) => d.day))
  const done = active.has(data.today)
  const today = Date.parse(data.today)
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY

  if (done && !expanded) {
    return (
      <motion.section layout transition={MORPH_SPRING} className="cm-panel cm-streakbar" aria-label="Your streak">
        <button type="button" className="cm-streakbar__btn" onClick={() => setExpanded(true)} aria-expanded={false} aria-label="Expand streak">
          <Flame size={15} aria-hidden="true" className="is-lit" />
          <strong><RollingNumber value={data.current} />d{data.github ? ` · @${data.github.username}` : ' streak'}</strong>
          <ChevronDown size={14} aria-hidden="true" className="cm-streakbar__chev" />
        </button>
        {data.github?.latestCommit && onDraftCommit && (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            className="cm-commitdraft"
            onClick={() => onDraftCommit(data.github.latestCommit)}
            title="Turn your latest commit into a Shipped post"
          >
            <GitBranch size={12} aria-hidden="true" /> Draft from commit
          </motion.button>
        )}
      </motion.section>
    )
  }

  return (
    <motion.section layout transition={MORPH_SPRING} className="cm-panel cm-week cm-week--side" aria-label="Your streak">
      <div className={`cm-week__now ${done ? 'is-lit' : ''}`}>
        <Flame size={22} aria-hidden="true" />
        <p>
          <strong><RollingNumber value={data.current} />-day streak</strong>
          {done ? 'Today counts. Keep shipping.' : data.current ? 'Post, reply, or push code today.' : 'Start one with a post or commit.'}
        </p>
        {done && (
          <button type="button" className="cm-act cm-collapsebtn" onClick={() => setExpanded(false)} aria-label="Collapse streak" title="Collapse">
            <ChevronUp size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      <ol>
        {Array.from({ length: 7 }, (_, i) => key(monday + i * DAY)).map((day) => {
          const on = active.has(day)
          return (
            <li key={day} className={`${on ? 'is-on' : ''} ${day === data.today ? 'is-today' : ''}`}>
              <span aria-hidden="true">{on ? <Check size={12} strokeWidth={3} /> : ''}</span>
              <small aria-hidden="true">{nice(day, { weekday: 'narrow' })}</small>
              <span className="sr-only">{nice(day, { weekday: 'long' })}: {on ? 'active' : 'not active'}</span>
            </li>
          )
        })}
      </ol>
      <div className="cm-week__foot">
        <Link to="/me/streak" className="cm-week__more">
          {data.github ? `@${data.github.username} synced` : 'Sync GitHub'}
        </Link>
        {data.github?.latestCommit && onDraftCommit && (
          <motion.button whileTap={{ scale: 0.97 }} type="button" className="cm-commitdraft" onClick={() => onDraftCommit(data.github.latestCommit)}>
            <Sparkles size={12} aria-hidden="true" /> Draft update
          </motion.button>
        )}
      </div>
    </motion.section>
  )
}

const plural = (n, one) => `${n.toLocaleString('en-IN')} ${one}${n === 1 ? '' : 's'}`

const SITES = {
  github: {
    name: 'GitHub', icon: 'github', title: 'GitHub-synced streaks', placeholder: 'GitHub username (e.g. torvalds)',
    about: 'Pushing commits or opening/merging PRs automatically counts toward your streak—no filler posts needed.',
    where: 'your GitHub bio, website or profile README', settings: 'https://github.com/settings/profile',
    sum: (x) => x.totalContributions ? plural(x.totalContributions, 'contribution') : plural(x.commitDays, 'active day'),
  },
  artstation: {
    name: 'ArtStation', icon: 'artstation', title: 'ArtStation-synced streaks', placeholder: 'ArtStation username (e.g. wlop)',
    about: 'Every day you publish an artwork counts toward your streak, and your newest works show on your profile once you confirm the account.',
    where: 'your ArtStation headline', settings: 'https://www.artstation.com/settings',
    sum: (x) => `${x.total}${x.more ? '+' : ''} ${x.total === 1 ? 'artwork' : 'artworks'}`,
  },
}

/** Connects a GitHub or ArtStation account, and then asks for proof that it is theirs. */
function SyncBox({ site, account, handle, onSynced }) {
  const s = SITES[site]
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const proof = `stackfolk.org/u/${handle}`

  const send = async (path, options, done) => {
    setBusy(true)
    setError('')
    try {
      const res = await api(`/me/${site}${path}`, options)
      if (res.user) setSession({ user: res.user })
      toast.success(done(res))
      onSynced?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const synced = (res) => `Synced ${s.sum(res[site])} from ${s.name}`
  const connect = (e) => {
    e.preventDefault()
    send('', { method: 'PUT', body: { username } }, synced)
  }
  const copy = () => navigator.clipboard.writeText(proof).then(() => toast.success('Copied'), () => setError('Could not copy. Please select the text yourself.'))

  return (
    <section className="cm-panel cm-ghsync">
      <div className="cm-ghsync__head">
        <h3><BrandIcon name={s.icon} size={17} /> {s.title}</h3>
        {account && (
          <div className="cm-ghsync__acts">
            <button type="button" className="btn btn--light btn--sm" onClick={() => send('/sync', { method: 'POST' }, synced)} disabled={busy}>
              <RefreshCw size={14} aria-hidden="true" /> Sync
            </button>
            <button type="button" className="cm-act" onClick={() => send('', { method: 'PUT', body: { username: '' } }, () => `${s.name} disconnected`)} disabled={busy} aria-label={`Disconnect ${s.name}`} title={`Disconnect ${s.name}`}>
              <Unlink size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <p className="cm-muted">{s.about}</p>
      {!account ? (
        <form onSubmit={connect} className="cm-ghsync__form">
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={s.placeholder} aria-label={`${s.name} username`} autoCapitalize="none" autoCorrect="off" spellCheck="false" required />
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? 'Syncing…' : 'Connect'}</button>
        </form>
      ) : (
        <div className="cm-ghsync__status">
          <span>Connected as <b>@{account.username}</b> · {s.sum(account)}</span>
          {account.latestCommit && (
            <p className="cm-meta">Latest: <a href={account.latestCommit.url} target="_blank" rel="noopener noreferrer">{account.latestCommit.repo}</a> — {account.latestCommit.message}</p>
          )}
          {account.works?.[0] && <p className="cm-meta">Latest: <a href={account.works[0].url} target="_blank" rel="noopener noreferrer">{account.works[0].title}</a></p>}
          {account.proven ? <span className="cm-ghsync__ok"><Check size={15} aria-hidden="true" /> Confirmed as yours</span> : (
            <div className="cm-owner">
              <span><b>Is this your account?</b> Put this text in <a href={s.settings} target="_blank" rel="noopener noreferrer">{s.where}</a>, save it, and confirm. You can remove it afterwards.</span>
              <span className="cm-owner__row">
                <code>{proof}</code>
                <button type="button" className="btn btn--light btn--sm" onClick={copy}><Copy size={14} aria-hidden="true" /> Copy</button>
                <button type="button" className="btn btn--accent btn--sm" disabled={busy} onClick={() => send('/confirm', { method: 'POST' }, () => `${s.name} confirmed`)}>{busy ? 'Checking…' : 'Confirm'}</button>
              </span>
              <span className="cm-muted">You need this for the {site === 'github' ? 'blue' : 'pink'} tick and the {site === 'github' ? 'Coder' : 'Artist'} badge.</span>
            </div>
          )}
        </div>
      )}
      {error && <p className="cm-error" role="alert">{error}</p>}
    </section>
  )
}

function Calendar({ data }) {
  const [picked, setPicked] = useState(null)
  const counts = new Map(data.days.map((d) => [d.day, d.posts]))
  const end = Date.parse(data.today)
  const start = end - (52 * 7 + new Date(end).getUTCDay()) * DAY // a Sunday, so every column is a week
  const cells = Array.from({ length: Math.round((end - start) / DAY) + 1 }, (_, i) => key(start + i * DAY))
  const months = []
  cells.filter((_, i) => i % 7 === 0).forEach((day, week, weeks) => {
    if (day.slice(0, 7) !== weeks[week - 1]?.slice(0, 7) && week < 51 && (week === 0 ? weeks[3].slice(0, 7) === day.slice(0, 7) : true)) months.push([week, nice(day, { month: 'short' })])
  })
  const active = cells.filter((d) => counts.has(d)).length
  const pick = (e) => setPicked(e.target.dataset.day || null)
  const posts = counts.get(picked) || 0
  const toEnd = useCallback((el) => { if (el) el.scrollLeft = el.scrollWidth }, [])

  return (
    <div className="cm-cal">
      <div className="cm-cal__scroll" ref={toEnd}>
        <div className="cm-cal__months" aria-hidden="true">{months.map(([week, name]) => <span key={week} style={{ gridColumnStart: week + 1 }}>{name}</span>)}</div>
        <div className="cm-cal__grid" role="img" aria-label={`Active on ${days(active)} in the last year`} onPointerOver={pick} onPointerLeave={() => setPicked(null)} onClick={pick}>
          {cells.map((day) => <i key={day} data-day={day} data-level={level(counts.get(day) || 0)} className={day === picked ? 'is-picked' : undefined} />)}
        </div>
      </div>
      <div className="cm-cal__foot">
        <span>{picked ? `${nice(picked, { dateStyle: 'medium' })}: ${posts || 'no'} ${posts === 1 ? 'contribution' : 'contributions'}` : `${days(active)} active in the last year`}</span>
        <span className="cm-cal__key" aria-hidden="true">Less{[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)}More</span>
      </div>
    </div>
  )
}

/** `own` adds the accounts to connect, for the dashboard. `handle` is whose streak it is. */
export default function Streak({ data, own = false, handle, onReload }) {
  const [live, setLive] = useState(data)
  useEffect(() => { setLive(data) }, [data])
  if (!live) return null
  return (
    <>
      <dl className="cm-numbers">
        <div><dt>Current streak</dt><dd><Flame size={22} aria-hidden="true" className={live.current ? 'is-lit' : ''} />{days(live.current)}</dd></div>
        <div><dt>Longest streak</dt><dd>{days(live.longest)}</dd></div>
        <div><dt>Active days</dt><dd>{live.total}</dd></div>
      </dl>
      <Calendar data={live} />
      {own && <p className="cm-muted">Every day with a post, reply, GitHub push/PR or ArtStation artwork counts (IST). A long streak also earns <Link to="/me/ticks" className="cm-textbtn">ticks and badges</Link></p>}
      {own && <SyncBox key={`g${live.github?.username}`} site="github" account={live.github} handle={handle} onSynced={onReload} />}
      {own && <SyncBox key={`a${live.artstation?.username}`} site="artstation" account={live.artstation} handle={handle} onSynced={onReload} />}
    </>
  )
}
