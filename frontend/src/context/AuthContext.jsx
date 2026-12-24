import { createContext, useContext, useEffect, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)
const TOKEN_KEY = 'it_helpdesk_token'

const AuthContext = createContext(null)

const getErrorMessage = (payload, fallback) =>
  payload?.message || payload?.detail || fallback

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }

    let cancelled = false
    fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Session expired')
        const body = await res.json()
        return body?.data || body
      })
      .then((profile) => {
        if (!cancelled) setUser(profile)
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const login = async (username, password, role = 'user') => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, role }),
    })

    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(getErrorMessage(body, 'Invalid username or password.'))
    }

    const authData = body?.data || body
    localStorage.setItem(TOKEN_KEY, authData.access_token)
    setToken(authData.access_token)
    setUser(authData.user)
    return authData.user
  }

  const register = async (username, password) => {
    const res = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })

    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(getErrorMessage(body, 'Registration failed.'))
    }

    const authData = body?.data || body
    localStorage.setItem(TOKEN_KEY, authData.access_token)
    setToken(authData.access_token)
    setUser(authData.user)
    return authData.user
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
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
