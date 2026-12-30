import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-[#475D7A]">
        Checking session...
      </div>
    )
  }

  if (!isAuthenticated) {
    const loginPath = allowedRoles?.includes('admin') && allowedRoles.length === 1
      ? '/admin/login'
      : '/login'
    return <Navigate to={loginPath} state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === 'admin' ? '/admin' : '/dashboard'
    return <Navigate to={fallbackPath} replace />
  }

  return children
}

export function GuestRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-[#475D7A]">
        Checking session...
      </div>
    )
  }

  if (isAuthenticated) {
    const targetPath = user?.role === 'admin' ? '/admin' : '/home'
    return <Navigate to={targetPath} replace />
  }

  return children
}
