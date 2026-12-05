import { defineStore } from 'pinia'
import { authService, type RegisterPayload } from '@/api/auth.ts'
import {
  extractToken,
  extractUser,
  getAuthState,
  getCurrentUser as fetchCurrentUser,
  getRememberedEmail,
  logoutUser,
  refreshUser,
  setAuthSession,
  setRememberedEmail,
  subscribeAuth,
  updateStoredUser,
} from '@shared/auth'
import type LoginWaysDTO from '@shared/types/login.ts'
import type User from '@shared/types/user.ts'

const POST_LOGIN_REDIRECT_KEY = 'positron_post_login_redirect'

let unsubscribeCrossTabSync: (() => void) | null = null

export const useAuthStore = defineStore('auth', {
  state: () => {
    const initial = getAuthState()
    return {
      user: initial.user as User | null,
      token: initial.token as string | null,
      isAuthenticated: initial.isAuthenticated,
      availableWays: null as LoginWaysDTO | null,
      oidcVendorName: null as string | null,
      waysLoading: false,
      waysError: null as string | null,
    }
  },

  actions: {
    initSync() {
      if (unsubscribeCrossTabSync) return
      unsubscribeCrossTabSync = subscribeAuth((snapshot) => {
        this.user = snapshot.user
        this.token = snapshot.token
        this.isAuthenticated = snapshot.isAuthenticated
      })
    },

    setSession(userData: unknown, token?: string | null, persistent = true): User | null {
      this.initSync()
      const persistedUser = setAuthSession(userData, token, { persistent })
      const current = getAuthState()
      this.user = current.user
      this.token = current.token
      this.isAuthenticated = current.isAuthenticated
      return persistedUser
    },

    setUser(user: User | null) {
      this.initSync()
      updateStoredUser(user)
      const current = getAuthState()
      this.user = current.user
      this.token = current.token
      this.isAuthenticated = current.isAuthenticated
    },

    async getCurrentUser(forceRefresh = false): Promise<User | null> {
      this.initSync()
      const currentUser = await fetchCurrentUser({ forceRefresh })
      const current = getAuthState()
      this.user = current.user
      this.token = current.token
      this.isAuthenticated = current.isAuthenticated
      return currentUser
    },

    async refresh(rotateToken = false): Promise<User | null> {
      this.initSync()
      const refreshed = await refreshUser({ rotateToken })
      const current = getAuthState()
      this.user = current.user
      this.token = current.token
      this.isAuthenticated = current.isAuthenticated
      return refreshed
    },

    async logout(redirectTo?: string | false): Promise<void> {
      this.initSync()
      await logoutUser({ redirectTo })
      this.user = null
      this.token = null
      this.isAuthenticated = false
    },

    savePostLoginRedirect(redirectUrl?: string | null) {
      if (typeof window === 'undefined') return
      if (redirectUrl && redirectUrl.startsWith('/')) {
        window.sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, redirectUrl)
      }
    },

    consumePostLoginRedirect(): string | null {
      if (typeof window === 'undefined') return null
      const saved = window.sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)
      window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
      return saved && saved.startsWith('/') ? saved : null
    },

    getRememberedEmail(): string {
      return getRememberedEmail()
    },

    async loginClassic(email: string, password: string, rememberMe = true): Promise<User> {
      const response = await authService.login(email, password)
      const token = extractToken(response)
      const user = extractUser(response)

      if (!token || !user) {
        throw new Error(response.message || 'Réponse de connexion invalide.')
      }

      setRememberedEmail(rememberMe ? email : null)
      this.setSession(user, token, rememberMe)
      return user
    },

    async registerClassic(payload: RegisterPayload): Promise<User> {
      const response = await authService.register(payload)
      const token = extractToken(response)
      const user = extractUser(response)

      if (!token || !user) {
        throw new Error(response.message || "Réponse d'inscription invalide.")
      }

      setRememberedEmail(payload.email)
      this.setSession(user, token, true)
      return user
    },

    async processOauth2Auth(redirectUrl?: string | null): Promise<void> {
      this.savePostLoginRedirect(redirectUrl)
      try {
        const oidcDetails = await authService.getOidcDetails()
        location.href = oidcDetails.oidcDetails.redirectUrl || '/auth/?error=noredirect'
      } catch (error) {
        console.error('Erreur lors de la récupération des détails OIDC:', error)
        throw error
      }
    },

    async processOidcCallback(code: string, state: string): Promise<User> {
      try {
        const response = await authService.processCallback(code, state)
        const token = extractToken(response)
        const user = extractUser(response)

        if (!token || !user) {
          throw new Error(response.message || 'Réponse OIDC invalide.')
        }

        this.setSession(user, token)
        return user
      } catch (error) {
        console.error('Erreur lors du traitement du callback OIDC:', error)
        throw error
      }
    },

    async fetchAvailableWays(force = false) {
      if (this.availableWays && !force) return this.availableWays

      this.waysLoading = true
      this.waysError = null

      try {
        const availableWays = await authService.getLoginWays()
        this.availableWays = availableWays

        if (availableWays.availableWays.oidc) {
          const { oidcDetails } = await authService.getOidcDetails()
          this.oidcVendorName = oidcDetails.vendorName
        }

        return availableWays
      } catch {
        this.waysError = 'Impossible de récupérer les méthodes de connexion.'
        return null
      } finally {
        this.waysLoading = false
      }
    },
  },
})
