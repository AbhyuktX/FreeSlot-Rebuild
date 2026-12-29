import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthSession, OtpChallengeResult, UserRole } from '../domain/types'
import { backend } from '../services/backend'

interface AuthContextValue {
  session: AuthSession | null
  isLoading: boolean
  requestOtp: (phone: string) => Promise<OtpChallengeResult>
  verifyOtp: (challengeId: string, otpCode: string) => Promise<AuthSession>
  signInAdmin: (email: string, password: string) => Promise<AuthSession>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case 'resident':
      return '/resident'
    case 'helper':
      return '/helper'
    case 'admin':
      return '/admin'
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    backend
      .getCurrentSession()
      .then((existing) => {
        if (active) setSession(existing)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const requestOtp = useCallback((phone: string) => backend.requestPhoneOtp(phone), [])

  const verifyOtp = useCallback(async (challengeId: string, otpCode: string) => {
    const nextSession = await backend.verifyPhoneOtpAndAuthorize(challengeId, otpCode)
    setSession(nextSession)
    return nextSession
  }, [])

  const signInAdmin = useCallback(async (email: string, password: string) => {
    const nextSession = await backend.signInAdmin(email, password)
    setSession(nextSession)
    return nextSession
  }, [])

  const signOut = useCallback(async () => {
    await backend.signOut()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({ session, isLoading, requestOtp, verifyOtp, signInAdmin, signOut }),
    [session, isLoading, requestOtp, verifyOtp, signInAdmin, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
