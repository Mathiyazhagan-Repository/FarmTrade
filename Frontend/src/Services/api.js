import axios from 'axios';
import { clearSession } from './authSession'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || ''
    const isSessionRequest = requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register') ||
      requestUrl.includes('/api/auth/logout')

    if (error.response?.data?.code === 'SESSION_INVALID' && !isSessionRequest) {
      clearSession()
      window.location.replace('/login?session=expired')
    }

    return Promise.reject(error)
  }
)

export default api;