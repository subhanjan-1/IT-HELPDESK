import { createContext, useContext, useState } from 'react'

const TOKEN_KEY = 'it_helpdesk_token'
const USER_KEY = 'it_helpdesk_user'

const ENV_USER_ID = import.meta.env.VITE_USER_ID || ''
const ENV_USER_PASS = import.meta.env.VITE_USER_PASS || ''

const AuthContext = createContext(null)

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(() => readStoredUser())
  const loading = false

  const login = async (userId, password, expectedRole = 'user') => {
    if (expectedRole === 'admin') {
      throw new Error('Admin login is not configured yet.')
    }

    if (userId !== ENV_USER_ID || password !== ENV_USER_PASS) {
      throw new Error('Invalid User ID or password.')
    }

    const sessionUser = {
      id: userId,
      email: userId,
      full_name: userId,
      role: 'user',
    }
    const sessionToken = `local-${userId}`

    localStorage.setItem(TOKEN_KEY, sessionToken)
    localStorage.setItem(USER_KEY, JSON.stringify(sessionUser))
    setToken(sessionToken)
    setUser(sessionUser)
    return sessionUser
  }

  const register = async () => {
    throw new Error('Registration is disabled while using .env login.')
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
