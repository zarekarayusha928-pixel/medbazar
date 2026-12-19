import { ApiErrorData } from '@/types';

/**
 * Standard API error class encapsulating HTTP status, error codes, and field-level validation errors.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: Record<string, string[]>;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  get isUnauthorized(): boolean {
    return this.statusCode === 401;
  }

  get isForbidden(): boolean {
    return this.statusCode === 403;
  }

  get isNotFound(): boolean {
    return this.statusCode === 404;
  }

  get isValidationError(): boolean {
    return this.statusCode === 400 || this.statusCode === 422;
  }

  get isServerError(): boolean {
    return this.statusCode >= 500;
  }

  get isNetworkError(): boolean {
    return this.statusCode === 0 || this.code === 'NETWORK_ERROR';
  }

  get isTimeoutError(): boolean {
    return this.statusCode === 408 || this.code === 'TIMEOUT_ERROR';
  }
}

/**
 * Token management
 */
const TOKEN_KEY = 'medbazar_auth_token';
const MOCK_MODE_KEY = 'medbazar_mock_mode';

export const getAuthToken = (): string | null => {
  return localStorage.getItem(TOKEN_KEY);
};

export const setAuthToken = (token: string): void => {
  localStorage.setItem(TOKEN_KEY, token);
};

export const clearAuthToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
};

/**
 * Mock Switch:
 * Evaluates whether Med Bazar operates in Mock Mode or Real API Mode.
 * Defaults to true if VITE_USE_MOCK !== 'false' or if VITE_API_URL is unset.
 */
export const isMockMode = (): boolean => {
  const localOverride = localStorage.getItem(MOCK_MODE_KEY);
  if (localOverride !== null) {
    return localOverride === 'true';
  }
  const envMock = import.meta.env.VITE_USE_MOCK;
  const envApiUrl = import.meta.env.VITE_API_URL;
  if (envMock === 'false') {
    return false;
  }
  if (!envApiUrl || envApiUrl.trim() === '') {
    return true;
  }
  return envMock !== 'false';
};

export const setMockMode = (enabled: boolean): void => {
  localStorage.setItem(MOCK_MODE_KEY, String(enabled));
  // Dispatch event so UI can react without full reload
  window.dispatchEvent(new CustomEvent('medbazar:mock-mode-changed', { detail: { enabled } }));
};

/**
 * Simulated latency helper for mock mode
 */
export const mockDelay = (ms = 150): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

export const DEFAULT_API_TIMEOUT_MS = 15000;

export const getApiBaseUrl = (): string => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.replace(/\/+$/, '');
  }
  return '/api/v1';
};

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
}

/**
 * Centralized HTTP client
 */
export class HttpClient {
  private getBaseUrl(): string {
    return getApiBaseUrl();
  }

  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const baseUrl = this.getBaseUrl();
    const url = new URL(`${baseUrl}${cleanEndpoint}`, window.location.origin);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }

    return url.toString();
  }

  private async executeFetch(endpoint: string, options: RequestOptions = {}): Promise<Response> {
    const url = this.buildUrl(endpoint, options.params);
    const token = getAuthToken();
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS;
    const externalSignal = options.signal;

    const onExternalAbort = () => controller.abort(externalSignal?.reason);
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timeoutId = setTimeout(() => {
      controller.abort('REQUEST_TIMEOUT');
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorData: ApiErrorData | null = null;
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          errorData = await response.json().catch(() => null);
        }

        if (response.status === 401) {
          const isAuthCredentialAttempt =
            endpoint.startsWith('/auth/login') ||
            endpoint.startsWith('/auth/register') ||
            endpoint.startsWith('/auth/google');
          if (!isAuthCredentialAttempt) {
            clearAuthToken();
            window.dispatchEvent(new CustomEvent('medbazar:unauthorized'));
          }
          throw new ApiError(
            errorData?.message ||
              (isAuthCredentialAttempt
                ? 'Invalid authentication credentials.'
                : 'Your session has expired. Please sign in again.'),
            401,
            errorData?.code || 'UNAUTHORIZED'
          );
        }

        if (response.status === 403) {
          throw new ApiError(
            errorData?.message || 'You do not have permission to perform this action.',
            403,
            errorData?.code || 'FORBIDDEN'
          );
        }

        if (response.status === 404) {
          throw new ApiError(
            errorData?.message || 'The requested resource was not found.',
            404,
            errorData?.code || 'NOT_FOUND'
          );
        }

        if (response.status === 400 || response.status === 422) {
          throw new ApiError(
            errorData?.message || 'Validation failed. Please review your entries.',
            response.status,
            errorData?.code || 'VALIDATION_ERROR',
            errorData?.errors
          );
        }

        throw new ApiError(
          errorData?.message || `Request failed with status ${response.status}`,
          response.status,
          errorData?.code || 'SERVER_ERROR'
        );
      }

      return response;
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        throw err;
      }

      if ((err as Error)?.name === 'AbortError' || err === 'REQUEST_TIMEOUT') {
        throw new ApiError(
          'Request timed out. The server took too long to respond.',
          408,
          'TIMEOUT_ERROR'
        );
      }

      const isTypeError = err instanceof TypeError;
      const message = isTypeError
        ? 'Unable to connect to the Med Bazar API server. Please ensure the backend server is running and reachable.'
        : (err as Error)?.message || 'An unexpected error occurred.';

      throw new ApiError(message, 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  private async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.executeFetch(endpoint, options);
    let responseData: any = null;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      responseData = await response.json().catch(() => null);
    }

    if (responseData && typeof responseData === 'object' && 'data' in responseData && 'success' in responseData) {
      return responseData.data as T;
    }

    return (responseData ?? ({} as unknown)) as T;
  }

  public async getBlob(endpoint: string, options: RequestOptions = {}): Promise<Blob> {
    const response = await this.executeFetch(endpoint, {
      ...options,
      method: 'GET',
      headers: {
        Accept: '*/*',
        ...(options.headers as Record<string, string>),
      },
    });
    return response.blob();
  }

  public get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  public post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const payload =
      body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body);
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: payload,
    });
  }

  public put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const payload =
      body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body);
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: payload,
    });
  }

  public patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const payload =
      body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body);
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: payload,
    });
  }

  public delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new HttpClient();
