import { Footer } from '../components/Footer'
import { LoginForm } from '../components/LoginForm'
import { Navbar } from '../components/Navbar'

export function LoginPage({ role = 'user' }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B1628]">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <LoginForm role={role} />
      </main>
      <Footer />
    </div>
  )
}
