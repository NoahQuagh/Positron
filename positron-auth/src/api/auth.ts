import axios from 'axios'
import {useLogger} from "@/composable/useLogger.ts";
import type LoginWaysDTO from "@shared/types/login.ts";

const logger = useLogger('AuthAPI')

const BACK_URL = import.meta.env.MODE === 'development' ? 'http://localhost:3000/api' : import.meta.env.VITE_ARKTIS_IDP_URL

if (import.meta.env.MODE === 'development') {
  logger.log('BACKEND URL:', BACK_URL)
}
export const api = axios.create({
  baseURL: BACK_URL,
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
}, (error) => Promise.reject(error))
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status

    // Session expirée ou non authentifiée
    if (status === 401) {
      // Évite une boucle infinie si l'utilisateur est déjà sur la page de connexion
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)

export const usersService = {
  async getLoginWays(): Promise<LoginWaysDTO> {
    return new Promise(async (resolve, reject) => {
      const response = await api.get('/auth/details')
      resolve(response.data)
    })
  },
}
