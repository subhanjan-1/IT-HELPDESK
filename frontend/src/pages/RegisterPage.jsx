import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { RegisterForm } from '../components/RegisterForm'

export function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B1628]">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <RegisterForm />
      </main>
      <Footer />
    </div>
  )
}
