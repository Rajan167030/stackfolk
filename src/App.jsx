import { useCallback, useEffect, useState } from 'react'
import { useCursor } from './hooks/useCursor'

import ThreeDBackground from './components/ThreeDBackground'
import Navbar from './components/Navbar'
import Marquee from './components/Marquee'
import Footer from './components/Footer'
import ApplyModal from './components/ApplyModal'

import Hero from './sections/Hero'
import WhyStackfolk from './sections/WhyStackfolk'
import Program from './sections/Program'
import ZeroHack from './sections/ZeroHack'
import Sponsors from './sections/Sponsors'
import PastEvents from './sections/PastEvents'
import PastSponsors from './sections/PastSponsors'
import Community from './sections/Community'
import FAQ from './sections/FAQ'

export default function App() {
  const { cursorRef } = useCursor()
  const [applyOpen, setApplyOpen] = useState(false)
  const [selectedTrack, setSelectedTrack] = useState('AI Agents')
  const [eventStats, setEventStats] = useState(null)

  const refreshEventStats = useCallback(async () => {
    try {
      const res = await fetch('/api/event')
      if (res.ok) {
        const data = await res.json()
        setEventStats(data)
      }
    } catch {
      // Backend optional in static preview mode
    }
  }, [])

  useEffect(() => {
    refreshEventStats()
  }, [refreshEventStats])

  const openApplyModal = useCallback((track = 'AI Agents') => {
    setSelectedTrack(track)
    setApplyOpen(true)
  }, [])

  return (
    <>
      {/* Cool Sleek Green Circle Cursor */}
      <div ref={cursorRef} className="cursor-circle" aria-hidden="true" />

      {/* Whole-page 3D Background */}
      <ThreeDBackground />

      {/* Subtle Bauhaus Noise Texture Overlay */}
      <div className="noise-overlay" />

      {/* Navigation */}
      <Navbar onOpenApply={() => openApplyModal('AI Agents')} />

      {/* Page Sections */}
      <main>
        <Hero onOpenApply={() => openApplyModal('AI Agents')} eventStats={eventStats} />
        <Marquee />
        <WhyStackfolk />
        <Program />
        <ZeroHack onOpenApply={openApplyModal} eventStats={eventStats} />
        <Sponsors />
        <PastEvents />
        <PastSponsors />
        <Community />
        <FAQ />
      </main>

      <Footer />

      <ApplyModal
        isOpen={applyOpen}
        initialTrack={selectedTrack}
        eventStats={eventStats}
        onClose={() => setApplyOpen(false)}
        onSuccess={refreshEventStats}
      />
    </>
  )
}
