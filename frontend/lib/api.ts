import axios from 'axios'
import { getAccessToken, updateTokens, clearAuth } from './auth'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const tokens = JSON.parse(localStorage.getItem('mpp_tokens') ?? '{}')
        const { data } = await axios.post(`${BASE_URL}/api/token/refresh/`, {
          refresh: tokens.refresh,
        })
        updateTokens(data)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        clearAuth()
        if (typeof window !== 'undefined') window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

/* ─── Auth ────────────────────────────────────────────────────────────────*/

export const authApi = {
  login:               (email: string, password: string) =>
    api.post('/api/auth/login/', { email, password }),
  logout:              () =>
    api.post('/api/auth/logout/'),
  me:                  () =>
    api.get('/api/auth/me/'),
  updateMe:            (data: Record<string, unknown>) =>
    api.patch('/api/auth/me/', data),
  verifyEmail:         (token: string) =>
    api.get('/api/auth/verify-email/', { params: { token } }),
  resendVerification:  (email: string) =>
    api.post('/api/auth/resend-verification/', { email }),
}

/* ─── Templates ───────────────────────────────────────────────────────────*/

export const templatesApi = {
  list:    (params?: Record<string, string>) =>
    api.get('/api/templates/', { params }),
  showcase: () =>
    api.get('/api/templates/showcase/'),
  get:     (id: number) =>
    api.get(`/api/templates/${id}/`),
  create:  (data: FormData | Record<string, unknown>) =>
    api.post('/api/templates/', data),
  update:  (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/templates/${id}/`, data),
  remove:  (id: number) =>
    api.delete(`/api/templates/${id}/`),
  note:    (id: number, review_note: string) =>
    api.patch(`/api/templates/${id}/`, { review_note }),
  use:     (id: number) =>
    api.post(`/api/templates/${id}/use/`),
  publish: (id: number, editableLayers: Record<string, Record<string, boolean>>) =>
    api.post(`/api/templates/${id}/publish/`, { editable_layers: editableLayers }),
  approve: (id: number) =>
    api.post(`/api/templates/${id}/approve/`),
  reject:  (id: number) =>
    api.post(`/api/templates/${id}/reject/`),
}

/* ─── Media ───────────────────────────────────────────────────────────────*/

export const mediaApi = {
  list:   () => api.get('/api/media/'),
  upload: (formData: FormData) =>
    api.post('/api/media/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
}

/* ─── Projects ────────────────────────────────────────────────────────────*/

export const projectsApi = {
  list:   () => api.get('/api/projects/'),
  get:    (id: number) => api.get(`/api/projects/${id}/`),
  create: (data: Record<string, unknown>) => api.post('/api/projects/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/projects/${id}/`, data),
}

/* ─── Transcription ───────────────────────────────────────────────────────*/

export const transcriptionApi = {
  list:   (params?: Record<string, string>) => api.get('/api/transcription/', { params }),
  get:    (id: number) => api.get(`/api/transcription/${id}/`),
  create: (data: Record<string, unknown>) => api.post('/api/transcription/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/transcription/${id}/`, data),
}

/* ─── Translation ─────────────────────────────────────────────────────────*/

export const translationApi = {
  list:   () => api.get('/api/translation/'),
  get:    (id: number) => api.get(`/api/translation/${id}/`),
  create: (data: Record<string, unknown>) => api.post('/api/translation/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/translation/${id}/`, data),
}

/* ─── Video ───────────────────────────────────────────────────────────────*/

export const videoApi = {
  list:   () => api.get('/api/video/'),
  get:    (id: number) => api.get(`/api/video/${id}/`),
  create: (data: FormData) =>
    api.post('/api/video/', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/video/${id}/`, data),
}

/* ─── Dubbing ─────────────────────────────────────────────────────────────*/

export const dubbingApi = {
  list:   (params?: Record<string, string>) => api.get('/api/dubbing/', { params }),
  get:    (id: number) => api.get(`/api/dubbing/${id}/`),
  voices: () => api.get('/api/dubbing/voices/'),
  create: (data: Record<string, unknown>) => api.post('/api/dubbing/', data),
  remove: (id: number) => api.delete(`/api/dubbing/${id}/`),
}

/* ─── Voice cloning ───────────────────────────────────────────────────────*/

export const voiceCloneApi = {
  list:      (params?: Record<string, string>) => api.get('/api/voice-clone/', { params }),
  get:       (id: number) => api.get(`/api/voice-clone/${id}/`),
  providers: () => api.get('/api/voice-clone/providers/'),
  create:    (data: Record<string, unknown>) => api.post('/api/voice-clone/', data),
  remove:    (id: number) => api.delete(`/api/voice-clone/${id}/`),
}

/* ─── Live translation ────────────────────────────────────────────────────*/

export const liveTranslateApi = {
  chunk: (data: FormData) =>
    api.post('/api/live-translate/chunk/', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
}

/* ─── AI Shorts generator ─────────────────────────────────────────────────*/

export const shortsApi = {
  list:   (params?: Record<string, string>) => api.get('/api/shorts/', { params }),
  get:    (id: number) => api.get(`/api/shorts/${id}/`),
  create: (data: Record<string, unknown>) => api.post('/api/shorts/', data),
  remove: (id: number) => api.delete(`/api/shorts/${id}/`),
}

/* ─── Editorial Assistant ─────────────────────────────────────────────────*/

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface EditorialModel {
  id: string
  label: string
  family: string
}

export const editorialApi = {
  models:  () =>
    api.get('/api/editorial/models/'),
  suggest: (data: { article_draft: string; model_id?: string }) =>
    api.post('/api/editorial/suggest/', data),
  chat:    (data: { messages: ChatMessage[]; mode?: 'chat' | 'analyze' | 'fact_check'; model_id?: string; think?: boolean }) =>
    api.post('/api/editorial/chat/', data),
  compare: (data: { messages: ChatMessage[]; mode?: 'chat' | 'analyze' | 'fact_check'; model_ids: string[]; think?: boolean }) =>
    api.post('/api/editorial/compare/', data),
}

/* ─── Admin ───────────────────────────────────────────────────────────────*/

export const adminApi = {
  stats:        () => api.get('/api/admin/stats/'),
  activity:     (page = 1, params?: Record<string, string>) =>
    api.get('/api/admin/activity/', { params: { page, ...params } }),
  users:        () => api.get('/api/users/'),
  createUser:   (data: Record<string, unknown>) => api.post('/api/users/', data),
  updateUser:   (id: number, data: Record<string, unknown>) =>
    api.patch(`/api/users/${id}/`, data),
  deleteUser:   (id: number) => api.delete(`/api/users/${id}/`),
  userActivity: (userId: number, days = 30) =>
    api.get(`/api/admin/user-activity/${userId}/`, { params: { days } }),
  aiUsage:      (days = 30) =>
    api.get('/api/admin/ai-usage/', { params: { days } }),

  // Bulk user actions
  bulkUserAction: (data: { action: string; user_ids: number[]; role?: string }) =>
    api.post('/api/users/bulk/', data),

  // Job queue
  jobs:      (params?: { status?: string; type?: string }) =>
    api.get('/api/admin/jobs/', { params }),
  retryJob:  (jobType: string, id: number) =>
    api.post(`/api/admin/jobs/${jobType}/${id}/retry/`),

  // Review inbox
  pendingReview: () => api.get('/api/admin/pending-review/'),

  // Storage
  storage: () => api.get('/api/admin/storage/'),

  // System health
  systemHealth: () => api.get('/api/admin/system-health/'),

  // AI quotas
  aiQuotas:      () => api.get('/api/admin/ai-usage/quotas/'),
  updateAiQuota: (data: { role: string; transcription_daily_limit?: number; translation_daily_limit?: number; editorial_daily_limit?: number }) =>
    api.patch('/api/admin/ai-usage/quotas/', data),

  // Activity export
  activityExportUrl: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString()
    return `${api.defaults.baseURL}/api/admin/activity/export/${qs ? `?${qs}` : ''}`
  },

  // Permissions
  templatePermissions: () => api.get('/api/admin/templates/permissions/'),
  roles:               () => api.get('/api/admin/roles/'),

  // Projects kanban
  projectsKanban:    () => api.get('/api/admin/projects/kanban/'),
  updateProjectStatus: (id: number, statusValue: string) =>
    api.patch(`/api/admin/projects/${id}/status/`, { status: statusValue }),

  // Global search
  search: (q: string) => api.get('/api/admin/search/', { params: { q } }),

  // Notifications
  notifications:     (unreadOnly = false) =>
    api.get('/api/admin/notifications/', { params: unreadOnly ? { unread: 'true' } : {} }),
  markNotificationRead: (id: number) =>
    api.post(`/api/admin/notifications/${id}/read/`),

  // Reports
  weeklyReport:    () => api.get('/api/admin/reports/weekly/'),
  reportConfig:    () => api.get('/api/admin/reports/config/'),
  updateReportConfig: (data: { recipient_emails?: string; frequency?: string }) =>
    api.patch('/api/admin/reports/config/', data),

  // Alerts
  alerts:    (acknowledged?: boolean) =>
    api.get('/api/admin/alerts/', { params: acknowledged === undefined ? {} : { acknowledged: String(acknowledged) } }),
  ackAlert:  (id: number) => api.post(`/api/admin/alerts/${id}/ack/`),
}

export default api
