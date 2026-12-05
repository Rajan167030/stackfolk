import { Bot, Blocks, Cpu, ShieldCheck, Lightbulb } from 'lucide-react'

/** The five Zero-Hack tracks. `mesh` points at a gradient token in index.css. */
export const tracks = [
  {
    label: 'AI Agents',
    short: 'AI',
    Icon: Bot,
    mesh: 'var(--g-ai)',
    blurb: 'Agents that actually finish the job: autonomous workflows, swarms and assistants that do real work.',
  },
  {
    label: 'Web3',
    short: 'W3',
    Icon: Blocks,
    mesh: 'var(--g-web3)',
    blurb: 'Smart contracts, DeFi and decentralised apps that normal people would want to use.',
  },
  {
    label: 'IoT',
    short: 'IoT',
    Icon: Cpu,
    mesh: 'var(--g-iot)',
    blurb: 'Connected hardware and sensors. Things that notice the world and do something about it.',
  },
  {
    label: 'Cybersecurity',
    short: 'SEC',
    Icon: ShieldCheck,
    mesh: 'var(--g-sec)',
    blurb: 'Threat defence and verifiable systems. Protect what matters, or find the holes before anyone else.',
  },
  {
    label: 'Open Innovation',
    short: 'OPEN',
    Icon: Lightbulb,
    mesh: 'var(--g-open)',
    blurb: 'Your idea does not fit a box? Good. Bring it here and build it anyway.',
  },
]
