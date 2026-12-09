import axios from 'axios';
import { tokenStorage } from './tokenStorage.js';

/** Every failed request rejects with this shape, whatever went wrong. */
export class ApiRequestError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details ?? [];
  }
}

let onUnauthorized = () => {};

/** AuthContext registers what happens when a logged-in request gets 401 (session ended). */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
  timeout: 15_000,
});

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  // Unwrap the { success, data, meta } envelope (architecture §5.2).
  (response) => ({ data: response.data?.data, meta: response.data?.meta }),
  (error) => {
    if (!error.response) {
      return Promise.reject(
        new ApiRequestError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Cannot reach the server. Check your connection and try again.',
        }),
      );
    }

    const { status, data } = error.response;
    const apiError = new ApiRequestError({
      status,
      code: data?.error?.code ?? 'UNKNOWN_ERROR',
      message: data?.error?.message ?? 'Something went wrong. Please try again.',
      details: data?.error?.details,
    });

    // Only a request that carried a token means "your session ended"; a failed login is just 401.
    if (status === 401 && error.config?.headers?.Authorization) onUnauthorized(apiError);
    return Promise.reject(apiError);
  },
);
