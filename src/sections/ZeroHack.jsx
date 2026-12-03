/* eslint-disable react/prop-types */
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import './ZeroHack.css'

const steps = [
  { num: '#1', label: 'Collaborate with Builders' },
  { num: '#2', label: 'Solve Real Problems' },
  { num: '#3', label: 'Build What Matters' },
]

const tracks = [
  { label: 'AI Agents', color: 'green' },
  { label: 'Web3', color: 'white' },
  { label: 'IoT', color: 'outline' },
  { label: 'Cybersecurity', color: 'green' },
  { label: 'Open Innovation', color: 'white' },
]

const vp = { once: false, amount: 0.15, margin: '0px 0px -40px 0px' }

export default function ZeroHack({ onOpenApply, eventStats }) {
  const [activeStep, setActiveStep] = useState(0)
  const trackCounts = Object.fromEntries(
    (eventStats?.tracks || []).map((t) => [t.name, t.count])
  )

  return (
    <section className="zerohack section" id="hackathons">
      <div className="zerohack__split">
        {/* Left — Large text */}
        <div className="zerohack__left">
          <motion.div
            className="zerohack__big-text"
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={vp}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          >
            <span>IDEAS</span>
            <span>CODE</span>
            <span className="zerohack__accent">IMPACT</span>
          </motion.div>

          <motion.div
            className="zerohack__left-geo"
            animate={{ rotate: 360 }}
            transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
          />

        </div>

        {/* Right — Content */}
        <div className="zerohack__right">
          <motion.div
            className="label"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={vp}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            ZERO-HACK #1 // 10 JAN
          </motion.div>

          <motion.h2
            className="zerohack__headline"
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={vp}
            transition={{ duration: 1.1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          >
            Where bold ideas turn into working solutions.
          </motion.h2>

          <motion.p
            className="zerohack__desc"
            initial={{ opacity: 0, y: 35 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={vp}
            transition={{ duration: 1.0, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            ZeroHack is a 12-hour hackathon by StackFolk, bringing together 120 aspiring developers, innovators, and problem-solvers to build, experiment, and collaborate on real-world challenges. Spanning five tracks—AI Agents, Web3, IoT, Cybersecurity, and Open Innovation—the event aims to create an environment where bold ideas turn into working solutions and talented builders connect beyond boundaries.
          </motion.p>

          {/* Tracks */}
          <motion.div
            className="zerohack__tracks"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={vp}
            transition={{ duration: 0.9, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            {tracks.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onOpenApply?.(t.label)}
                className={`zerohack__track zerohack__track--${t.color}`}
                title={`Apply for ${t.label}`}
              >
                {t.label}
                {trackCounts[t.label] > 0 ? ` (${trackCounts[t.label]})` : ''}
              </button>
            ))}
          </motion.div>

          {/* Steps */}
          <div className="zerohack__steps">
            {steps.map((s, i) => (
              <motion.button
                key={i}
                className={`zerohack__step ${activeStep === i ? 'zerohack__step--active' : ''}`}
                onClick={() => setActiveStep(i)}
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={vp}
                transition={{ duration: 0.8, delay: 0.35 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="zerohack__step-num">{s.num}</span>
                <span className="zerohack__step-label">{s.label}</span>
                <AnimatePresence>
                  {activeStep === i && (
                    <motion.span
                      className="zerohack__step-bar"
                      layoutId="step-bar"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      exit={{ scaleX: 0 }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                </AnimatePresence>
              </motion.button>
            ))}
          </div>

          <motion.button
            type="button"
            onClick={() => onOpenApply?.('AI Agents')}
            className="btn-primary"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={vp}
            transition={{ duration: 0.9, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <span>Apply for ZeroHack</span>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 7h12M7 1l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.button>
        </div>
      </div>
    </section>
  )
}
