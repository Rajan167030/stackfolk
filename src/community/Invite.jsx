/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import Avatar from './Avatar'
import Tick from './Tick'

/* Who sent the invite link, from opening it until the account is made. */

const KEY = 'stackfolk-invite'
const MONTH = 30 * 86_400_000

function saved() {
  try {
    const { handle, at } = JSON.parse(localStorage.getItem(KEY))
    return Date.now() - at < MONTH && /^\w{3,20}$/.test(handle) ? handle : ''
  } catch {
    return ''
  }
}

/** The username from the link, also when the visitor looked around first and signs up later. */
export function useInvite(handle) {
  useEffect(() => {
    if (!handle) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ handle, at: Date.now() }))
    } catch { /* then it only works on this page */ }
  }, [handle])
  return handle || saved()
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY)
  } catch { /* nothing was saved either */ }
}

export function InviteNote({ handle }) {
  const [person, setPerson] = useState(null)
  useEffect(() => {
    if (handle) api(`/members/${handle}/card`).then((res) => setPerson(res.card), () => {}) // signing up works without it
  }, [handle])
  if (!person) return null
  return (
    <div className="cm-invited">
      <Avatar user={person} size={44} />
      <p><b>{person.name}<Tick user={person} size={15} affiliated={false} /></b> invited you. Add a picture and a bio, post on 3 days, and you both get coins.</p>
    </div>
  )
}
