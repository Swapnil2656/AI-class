import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, apiClient, setUnauthorizedHandler } from './apiClient.js';
import { tokenStorage } from './tokenStorage.js';

// Replace the network with a fake adapter that answers with `status` and `body`.
function respondWith(status, body) {
  apiClient.defaults.adapter = async (config) => {
    const response = { status, data: body, headers: {}, config, statusText: '' };
    if (status >= 400) {
      const error = new Error(`Request failed with status ${status}`);
      error.response = response;
      error.config = config;
      throw error;
    }
    return response;
  };
}

afterEach(() => setUnauthorizedHandler(() => {}));

describe('apiClient', () => {
  it('sends the stored token and unwraps the envelope', async () => {
    tokenStorage.set('abc.def.ghi');
    let sentHeader;
    apiClient.defaults.adapter = async (config) => {
      sentHeader = config.headers.Authorization;
      return {
        status: 200,
        data: { success: true, data: [1, 2], meta: { total: 2 } },
        headers: {},
        config,
      };
    };
    await expect(apiClient.get('/things')).resolves.toEqual({ data: [1, 2], meta: { total: 2 } });
    expect(sentHeader).toBe('Bearer abc.def.ghi');
  });

  it('normalises error responses', async () => {
    respondWith(409, {
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Already exists',
        details: [{ field: 'email', message: 'taken' }],
      },
    });
    const error = await apiClient.post('/users', {}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Already exists',
      details: [{ field: 'email', message: 'taken' }],
    });
  });

  it('reports network failures clearly', async () => {
    apiClient.defaults.adapter = async () => {
      throw new Error('Network Error');
    };
    await expect(apiClient.get('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('ends the session on 401 only for requests that carried a token', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    respondWith(401, {
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
    });

    await apiClient.post('/auth/login', {}).catch(() => {});
    expect(onUnauthorized).not.toHaveBeenCalled();

    tokenStorage.set('expired.token.value');
    await apiClient.get('/auth/me').catch(() => {});
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
