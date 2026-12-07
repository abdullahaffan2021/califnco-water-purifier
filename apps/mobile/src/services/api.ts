import { Platform } from 'react-native';
import { auth } from './firebase';

const DEFAULT_TIMEOUT_MS = 15000;

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  const webHost = (globalThis as { location?: { hostname?: string } }).location?.hostname;
  if (
    Platform.OS === 'web' &&
    (webHost === 'localhost' || webHost === '127.0.0.1') &&
    (!configured || configured.startsWith('http://'))
  ) {
    return 'http://localhost:4000';
  }
  if (configured) {
    if (Platform.OS === 'android' && (configured.includes('localhost') || configured.includes('127.0.0.1'))) {
      return configured.replace('localhost', '10.0.2.2').replace('127.0.0.1', '10.0.2.2');
    }
    return configured;
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Network timeout reaching Califnco API server (${baseUrl}).`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
