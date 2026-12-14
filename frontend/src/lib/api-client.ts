import { supabase } from './supabase'
import type { ApiResponse } from '@/types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

class ApiClient {
  private async getAuthHeader(): Promise<HeadersInit> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`
      } else {
        const savedDemo = localStorage.getItem('nexora_demo_user')
        if (savedDemo) {
          headers['Authorization'] = 'Bearer demo-token'
        }
      }
    } catch (e) {
      console.warn('Could not fetch Supabase session token:', e)
    }

    return headers
  }

  private async parseResponse<T>(response: Response): Promise<ApiResponse<T>> {
    let data: any = {}
    try {
      data = await response.json()
    } catch {
      data = {}
    }

    if (!response.ok) {
      const errorMsg =
        data.error?.message ||
        (typeof data.detail === 'string' ? data.detail : null) ||
        (Array.isArray(data.detail) ? `${data.detail[0]?.loc?.slice(-1)[0]}: ${data.detail[0]?.msg}` : null) ||
        `Request failed with status ${response.status}`

      return {
        success: false,
        error: {
          code: data.error?.code || `HTTP_${response.status}`,
          message: errorMsg,
        },
      }
    }

    return data
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    const headers = await this.getAuthHeader()
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'GET',
        headers,
      })
      return await this.parseResponse<T>(response)
    } catch (error) {
      console.error(`GET ${endpoint} failed:`, error)
      return {
        success: false,
        error: { code: 'NETWORK_ERROR', message: 'Unable to connect to the backend server. Please verify the backend is running.' },
      }
    }
  }

  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const headers = await this.getAuthHeader()
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
      return await this.parseResponse<T>(response)
    } catch (error) {
      console.error(`POST ${endpoint} failed:`, error)
      return {
        success: false,
        error: { code: 'NETWORK_ERROR', message: 'Unable to connect to the backend server. Please verify the backend is running.' },
      }
    }
  }

  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const headers = await this.getAuthHeader()
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'PUT',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
      return await this.parseResponse<T>(response)
    } catch (error) {
      console.error(`PUT ${endpoint} failed:`, error)
      return {
        success: false,
        error: { code: 'NETWORK_ERROR', message: 'Unable to connect to the backend server. Please verify the backend is running.' },
      }
    }
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    const headers = await this.getAuthHeader()
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'DELETE',
        headers,
      })
      return await this.parseResponse<T>(response)
    } catch (error) {
      console.error(`DELETE ${endpoint} failed:`, error)
      return {
        success: false,
        error: { code: 'NETWORK_ERROR', message: 'Unable to connect to the backend server. Please verify the backend is running.' },
      }
    }
  }

  async uploadFile<T>(endpoint: string, file: File, title?: string): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {}
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`
      }
    } catch (e) {
      console.warn('Could not fetch Supabase session token:', e)
    }

    const formData = new FormData()
    formData.append('file', file)
    if (title) formData.append('title', title)

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers,
        body: formData,
      })
      return await this.parseResponse<T>(response)
    } catch (error) {
      console.error(`Upload ${endpoint} failed:`, error)
      return {
        success: false,
        error: { code: 'UPLOAD_ERROR', message: 'File upload failed' },
      }
    }
  }
}

export const api = new ApiClient()
