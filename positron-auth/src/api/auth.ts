import axios from 'axios'
import { useLogger } from '@/composable/useLogger.ts'
import {
  API_BASE_URL,
  clearAuthSession,
  getStoredToken,
} from '@shared/auth'
import type LoginWaysDTO from '@shared/types/login.ts'
import type { OidcDetailsDTO } from '@shared/types/login.ts'
import type { UserAuthDTO } from '@shared/types/user.ts'

const logger = useLogger('AuthAPI')

if (import.meta.env.MODE === 'development') {
  logger.log('API BASE URL:', API_BASE_URL)
}

export const api = axios.create({
  baseURL: API_BASE_URL,
})

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken()
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status

    if (status === 401) {
      clearAuthSession()
    }

    return Promise.reject(error)
  },
)

export interface AuthApiResponse<T> {
  success: boolean
  message?: string
  data: T
}

export interface RegisterPayload {
  firstName: string
  lastName: string
  email: string
  password: string
  password_confirmation: string
  acceptTerms: boolean
}

export const authService = {
  async getLoginWays(): Promise<LoginWaysDTO> {
    const { data } = await api.get<LoginWaysDTO>('/auth/details')
    return data
  },

  async getOidcDetails(): Promise<OidcDetailsDTO> {
    const { data } = await api.get<OidcDetailsDTO>('/auth/oidc')
    return data
  },

  async processCallback(code: string, state: string): Promise<AuthApiResponse<UserAuthDTO>> {
    const { data } = await api.post<AuthApiResponse<UserAuthDTO>>('/auth/oidc/callback', {
      code,
      state,
    })
    return data
  },

  async login(email: string, password: string): Promise<AuthApiResponse<UserAuthDTO>> {
    const { data } = await api.post<AuthApiResponse<UserAuthDTO>>('/auth/login', {
      email,
      password,
    })
    return data
  },

  async register(payload: RegisterPayload): Promise<AuthApiResponse<UserAuthDTO>> {
    const { data } = await api.post<AuthApiResponse<UserAuthDTO>>('/auth/register', payload)
    return data
  },
}
