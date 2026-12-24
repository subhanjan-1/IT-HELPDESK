import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'

export function AdminDashboard() {
  const { user } = useAuth()

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B1628]">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <h1 className="text-2xl font-bold text-[#0B1628]">Admin Dashboard</h1>
        <p className="mt-2 text-sm text-[#475D7A]">
          Signed in as <span className="font-medium text-[#0B1628]">{user?.username}</span> (
          {user?.role}).
        </p>
      </main>
      <Footer />
    </div>
  )
}
