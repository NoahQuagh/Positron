import {defineStore} from 'pinia'
import type User from '@shared/types/user.ts'
import type LoginWaysDTO from "@shared/types/login.ts";


export const useAuthStore = defineStore('auth', {
  state: (): {
    user: User | null,
    isAuthenticated: boolean,
    availableWays: LoginWaysDTO | null,
  } => ({
    user: null,
    isAuthenticated: false,
    availableWays: null,
  }),
  actions: {
    setUser(user: User | null) {
      this.user = user
      this.isAuthenticated = !!user
    },
    setAvailableWays(availableWays: LoginWaysDTO) {
      this.availableWays = availableWays
    }
  },
  getters: {
    isAuthenticated: state => {
      return state.isAuthenticated
    },
    getUser: state => {
      return state.user
    },
    getAvailableWays: state => {
      return state.availableWays
    }
  }
})
