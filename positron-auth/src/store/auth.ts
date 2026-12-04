import {defineStore} from 'pinia'
import type User from '@shared/types/user.ts'
import type LoginWaysDTO from "@shared/types/login.ts";
import type { AvailableAuthWays } from "@shared/types/login.ts";
import {authService} from "@/api/auth.ts";

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    isAuthenticated: false,
    availableWays: null as AvailableAuthWays | null,
    oidcVendorName: null as string | null,
    waysLoading: false,
    waysError: null as string | null,
  }),

  actions: {
    setUser(user: User | null) {
      this.user = user
      this.isAuthenticated = !!user
    },

    async fetchAvailableWays(force = false) {
      if (this.availableWays && !force) return this.availableWays

      this.waysLoading = true
      this.waysError = null

      try {
        const {availableWays} = await authService.getLoginWays()
        this.availableWays = availableWays

        if (availableWays.oidc) {
          const {oidcDetails} = await authService.getOidcDetails()
          this.oidcVendorName = oidcDetails.vendorName
        }

        return availableWays
      } catch {
        this.waysError = "Impossible de récupérer les méthodes de connexion."
        return null
      } finally {
        this.waysLoading = false
      }
    },
  },
})
