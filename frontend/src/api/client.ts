import axios, { AxiosRequestConfig } from 'axios';

const BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:4000';

export const TOKEN_KEY = 'chatbot.token';

export interface ApiEnvelope<T = any> {
  type: 'SUCCESS' | 'FAILED';
  payload: T;
}

const http = axios.create({
  baseURL: BASE_URL,
  validateStatus: () => true, // we normalize everything into an envelope
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers = config.headers || {};
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

function handleUnauthorized(status: number, url?: string) {
  if (status === 401 && !url?.includes('/auth/')) {
    localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event('chatbot:unauthorized'));
  }
}

async function request<T>(config: AxiosRequestConfig): Promise<ApiEnvelope<T>> {
  try {
    const res = await http.request<ApiEnvelope<T>>(config);
    handleUnauthorized(res.status, config.url);
    if (res.data && typeof res.data === 'object' && 'type' in res.data) {
      return res.data as ApiEnvelope<T>;
    }
    return { type: 'FAILED', payload: 'BAD_RESPONSE' as any };
  } catch {
    return { type: 'FAILED', payload: 'NETWORK_ERROR' as any };
  }
}

export const apiGet = <T>(url: string) => request<T>({ method: 'GET', url });
export const apiPost = <T>(url: string, data?: any) =>
  request<T>({ method: 'POST', url, data });
export const apiPatch = <T>(url: string, data?: any) =>
  request<T>({ method: 'PATCH', url, data });
export const apiDelete = <T>(url: string) => request<T>({ method: 'DELETE', url });

export async function apiUpload<T>(url: string, file: File): Promise<ApiEnvelope<T>> {
  const form = new FormData();
  form.append('file', file);
  return request<T>({
    method: 'POST',
    url,
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/**
 * Streams a chat reply over SSE using fetch (EventSource can't send POST bodies
 * or auth headers). Calls `onToken` per delta; resolves with the full text.
 */
export async function streamChat(
  projectId: string,
  message: string,
  onToken: (token: string) => void,
): Promise<{ ok: boolean; content: string; error?: string }> {
  const token = localStorage.getItem(TOKEN_KEY);
  let content = '';
  try {
    const res = await fetch(`${BASE_URL}/projects/${projectId}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message }),
    });

    if (!res.ok || !res.body) {
      handleUnauthorized(res.status);
      let error = 'REQUEST_FAILED';
      try {
        const j = await res.json();
        error = j?.payload || error;
      } catch {
        /* ignore */
      }
      return { ok: false, content: '', error };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let streamError: string | undefined;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        const dataLine = frame
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!dataLine) continue;
        const raw = dataLine.slice('data:'.length).trim();
        if (!raw) continue;
        try {
          const evt = JSON.parse(raw);
          if (evt.type === 'token') {
            content += evt.token;
            onToken(evt.token);
          } else if (evt.type === 'error') {
            streamError = evt.error;
          } else if (evt.type === 'done' && evt.content) {
            content = evt.content;
          }
        } catch {
          /* ignore partial frame */
        }
      }
    }

    if (streamError) return { ok: false, content, error: streamError };
    return { ok: true, content };
  } catch {
    return { ok: false, content, error: 'NETWORK_ERROR' };
  }
}
