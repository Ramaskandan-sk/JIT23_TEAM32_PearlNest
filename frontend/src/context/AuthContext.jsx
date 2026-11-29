import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { safeParseJson } from '../utils/apiClient'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('perlnest_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('perlnest_token') || '')
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('perlnest_token')))

  const logout = useCallback(() => {
    setUser(null)
    setToken('')
    localStorage.removeItem('perlnest_user')
    localStorage.removeItem('perlnest_token')
  }, [])

  useEffect(() => {
    if (user && token) {
      localStorage.setItem('perlnest_user', JSON.stringify(user))
      localStorage.setItem('perlnest_token', token)
    } else if (!token) {
      localStorage.removeItem('perlnest_user')
      localStorage.removeItem('perlnest_token')
    }
  }, [user, token])

  // Verify stored token on mount before rendering protected routes
  useEffect(() => {
    let active = true
    const storedToken = localStorage.getItem('perlnest_token')
    if (!storedToken) {
      setLoading(false)
      return
    }

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${storedToken}` }
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Session invalid')
        return safeParseJson(res)
      })
      .then((data) => {
        if (active && data.user) {
          setUser(data.user)
        }
      })
      .catch(() => {
        if (active) {
          logout()
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [logout])

  // Listen for 401 unauthorized events emitted by apiFetch
  useEffect(() => {
    const handleUnauthorized = () => {
      logout()
    }
    window.addEventListener('perlnest:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('perlnest:unauthorized', handleUnauthorized)
  }, [logout])

  const login = async (email, password, role = null) => {
    setLoading(true)
    try {
      const payload = { email, password }
      if (role) payload.role = role

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || `Login failed (HTTP ${res.status})`)
      }
      setUser(data.user)
      setToken(data.token)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const register = async (userData) => {
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || `Registration failed (HTTP ${res.status})`)
      }
      setUser(data.user)
      setToken(data.token)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser)
    if (nextUser) {
      localStorage.setItem('perlnest_user', JSON.stringify(nextUser))
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, token, role: user?.role || null, login, register, logout, updateUser, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
