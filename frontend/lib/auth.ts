export interface AuthUser {
  id: number
  email: string
  full_name: string
  role: 'admin' | 'editor' | 'designer'
  avatar: string | null
}

export interface AuthTokens {
  access: string
  refresh: string
}

const TOKENS_KEY = 'mpp_tokens'
const USER_KEY   = 'mpp_user'
const ROLE_COOKIE = 'mpp_role'

function setCookie(name: string, value: string, days = 7) {
  if (typeof document === 'undefined') return
  const expires = new Date(Date.now() + days * 864e5).toUTCString()
  document.cookie = `${name}=${value}; expires=${expires}; path=/; SameSite=Lax`
}

function deleteCookie(name: string) {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
}

export function saveAuth(tokens: AuthTokens, user: AuthUser) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
  localStorage.setItem(USER_KEY, JSON.stringify(user))
  setCookie(ROLE_COOKIE, user.role)
}

export function clearAuth() {
  localStorage.removeItem(TOKENS_KEY)
  localStorage.removeItem(USER_KEY)
  deleteCookie(ROLE_COOKIE)
}

export function getTokens(): AuthTokens | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(TOKENS_KEY)
  return raw ? JSON.parse(raw) : null
}

export function getUser(): AuthUser | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(USER_KEY)
  return raw ? JSON.parse(raw) : null
}

export function getAccessToken(): string | null {
  return getTokens()?.access ?? null
}

export function updateTokens(tokens: AuthTokens) {
  const existing = getTokens()
  if (!existing) return
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
}

export function isAuthenticated(): boolean {
  return !!getAccessToken()
}
