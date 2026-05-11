/**
 * 统一 API 调用封装，自动附带 Auth Token
 */
export const useApi = () => {
  const { authHeaders } = useAuth()

  async function get<T = any>(url: string, params?: Record<string, any>): Promise<T> {
    return $fetch<T>(url, {
      method: 'GET',
      params,
      headers: authHeaders(),
    })
  }

  async function post<T = any>(url: string, body?: any): Promise<T> {
    return $fetch<T>(url, {
      method: 'POST',
      body,
      headers: authHeaders(),
    })
  }

  async function put<T = any>(url: string, body?: any): Promise<T> {
    return $fetch<T>(url, {
      method: 'PUT',
      body,
      headers: authHeaders(),
    })
  }

  async function del<T = any>(url: string): Promise<T> {
    return $fetch<T>(url, {
      method: 'DELETE',
      headers: authHeaders(),
    })
  }

  /** 上传文件 */
  async function upload(files: File[]): Promise<{ ok: boolean; files: string[] }> {
    const formData = new FormData()
    for (const file of files) {
      formData.append('file', file)
    }
    return $fetch('/api/upload', {
      method: 'POST',
      body: formData,
      headers: authHeaders(),
    })
  }

  return { get, post, put, del, upload }
}
