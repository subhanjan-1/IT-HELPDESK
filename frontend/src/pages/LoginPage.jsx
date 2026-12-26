import { Footer } from '../components/Footer'
import { LoginForm } from '../components/LoginForm'
import { Navbar } from '../components/Navbar'

export function LoginPage({ role = 'user' }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <LoginForm role={role} />
      </main>
      <Footer variant="dark" />
    </div>
  )
}
