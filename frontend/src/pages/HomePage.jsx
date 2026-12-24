import { ColorPalette } from '../components/ColorPalette'
import { FeatureCard } from '../components/FeatureCard'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'

const features = [
  {
    title: 'Knowledge Assistant',
    description: 'Ask IT questions and get concise answers grounded in approved helpdesk documents.',
  },
  {
    title: 'Support Tickets',
    description: 'Raise new requests and track ticket progress from open to resolved in one place.',
  },
  {
    title: 'Admin Workspace',
    description: 'Upload or remove knowledge documents and manage the team ticket queue.',
  },
]

export function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B1628]">
      <Navbar />

      <section id="get-started" className="border-b border-[#E2E7EE] bg-[#0B1628] px-6 py-16 text-center">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            IT Helpdesk Assistant
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#CBD5E1]">
            One place to find quick IT answers, submit support tickets, and manage your
            organization&apos;s knowledge base.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <section id="features" className="grid gap-5 sm:grid-cols-3">
          {features.map((feature) => (
            <FeatureCard
              key={feature.title}
              title={feature.title}
              description={feature.description}
            />
          ))}
        </section>

        <ColorPalette />
      </main>

      <Footer />
    </div>
  )
}
