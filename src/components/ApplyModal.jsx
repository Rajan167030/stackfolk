/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, CheckCircle2, AlertCircle } from 'lucide-react'
import './ApplyModal.css'

const TRACK_OPTIONS = [
  'AI Agents',
  'Web3',
  'IoT',
  'Cybersecurity',
  'Open Innovation',
]

const ROLE_OPTIONS = [
  'Full-Stack Developer',
  'AI / ML Engineer',
  'Smart Contract / Web3',
  'Security Researcher',
  'Hardware / IoT',
  'Product Designer',
]

export default function ApplyModal({
  isOpen,
  initialTrack = 'AI Agents',
  eventStats,
  onClose,
  onSuccess,
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    track: initialTrack,
    role: ROLE_OPTIONS[0],
    githubUrl: '',
    teamName: '',
    ideaPitch: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        track: TRACK_OPTIONS.includes(initialTrack) ? initialTrack : 'AI Agents',
      }))
      setError('')
    }
  }, [isOpen, initialTrack])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || 'Could not submit application. Please try again.')
        return
      }

      setConfirmation(data.application)
      if (onSuccess) onSuccess(data.application)
    } catch {
      setError('Backend server unreachable. Run "npm run dev" to start both client & API.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetAndClose = () => {
    setConfirmation(null)
    setError('')
    setForm({
      name: '',
      email: '',
      track: 'AI Agents',
      role: ROLE_OPTIONS[0],
      githubUrl: '',
      teamName: '',
      ideaPitch: '',
    })
    onClose()
  }

  const seatsRemaining = eventStats?.seatsRemaining ?? 120

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="apply-modal__backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleResetAndClose}
        >
          <motion.div
            className="apply-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-modal-title"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="apply-modal__header">
              <div>
                <div className="label">ZERO-HACK #1 // 10 JAN</div>
                <h3 id="apply-modal-title" className="apply-modal__title">
                  {confirmation ? 'Seat Confirmed' : 'Apply as a Builder'}
                </h3>
              </div>
              <div className="apply-modal__header-right">
                <span className="apply-modal__seats">
                  {seatsRemaining} / 120 SEATS LEFT
                </span>
                <button
                  type="button"
                  className="apply-modal__close"
                  onClick={handleResetAndClose}
                  aria-label="Close application modal"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {confirmation ? (
              <div className="apply-modal__success">
                <div className="apply-modal__success-icon">
                  <CheckCircle2 size={32} />
                </div>
                <p className="apply-modal__success-text">
                  You&apos;re locked in for <strong>ZeroHack #1</strong>. Keep your Builder Pass ID handy for check-in at 09:00.
                </p>
                <div className="apply-modal__ticket">
                  <div>
                    <span className="apply-modal__ticket-label">BUILDER PASS</span>
                    <span className="apply-modal__ticket-id">{confirmation.id}</span>
                  </div>
                  <div>
                    <span className="apply-modal__ticket-label">TRACK</span>
                    <span className="apply-modal__ticket-val">{confirmation.track}</span>
                  </div>
                  <div>
                    <span className="apply-modal__ticket-label">BUILDER</span>
                    <span className="apply-modal__ticket-val">{confirmation.name}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary apply-modal__submit"
                  onClick={handleResetAndClose}
                >
                  <span>Back to ZeroHack</span>
                </button>
              </div>
            ) : (
              <form className="apply-modal__form" onSubmit={handleSubmit}>
                <div className="apply-modal__row">
                  <label className="apply-modal__field">
                    <span>Full Name *</span>
                    <input
                      type="text"
                      required
                      placeholder="Ada Lovelace"
                      value={form.name}
                      onChange={handleChange('name')}
                    />
                  </label>
                  <label className="apply-modal__field">
                    <span>Email *</span>
                    <input
                      type="email"
                      required
                      placeholder="ada@stackfolk.com"
                      value={form.email}
                      onChange={handleChange('email')}
                    />
                  </label>
                </div>

                <div className="apply-modal__row">
                  <label className="apply-modal__field">
                    <span>Track *</span>
                    <select value={form.track} onChange={handleChange('track')}>
                      {TRACK_OPTIONS.map((track) => (
                        <option key={track} value={track}>
                          {track}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="apply-modal__field">
                    <span>Primary Role</span>
                    <select value={form.role} onChange={handleChange('role')}>
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="apply-modal__row">
                  <label className="apply-modal__field">
                    <span>GitHub / Portfolio URL</span>
                    <input
                      type="url"
                      placeholder="https://github.com/username"
                      value={form.githubUrl}
                      onChange={handleChange('githubUrl')}
                    />
                  </label>
                  <label className="apply-modal__field">
                    <span>Team Name (optional)</span>
                    <input
                      type="text"
                      placeholder="Solo or team name"
                      value={form.teamName}
                      onChange={handleChange('teamName')}
                    />
                  </label>
                </div>

                <label className="apply-modal__field">
                  <span>What do you want to build in 12 hours? (optional)</span>
                  <textarea
                    rows={3}
                    placeholder="Briefly describe your idea, stack, or problem space..."
                    value={form.ideaPitch}
                    onChange={handleChange('ideaPitch')}
                  />
                </label>

                {error && (
                  <div className="apply-modal__error" role="alert">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <div className="apply-modal__actions">
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={handleResetAndClose}
                  >
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting}
                  >
                    <span>{submitting ? 'Submitting...' : 'Confirm Application'}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
