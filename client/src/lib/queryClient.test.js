import { describe, expect, it } from 'vitest';
import { createQueryClient, dashboardKey } from './queryClient.js';

describe('createQueryClient', () => {
  it('marks the dashboard stale after any successful change (DASH-08)', async () => {
    const client = createQueryClient();
    client.setQueryData(dashboardKey, { metrics: {} });
    expect(client.getQueryState(dashboardKey).isInvalidated).toBe(false);

    await client
      .getMutationCache()
      .build(client, { mutationFn: async () => 'saved' })
      .execute();

    expect(client.getQueryState(dashboardKey).isInvalidated).toBe(true);
  });

  it('leaves the dashboard alone when a change fails', async () => {
    const client = createQueryClient();
    client.setQueryData(dashboardKey, { metrics: {} });
    const failing = client.getMutationCache().build(client, {
      mutationFn: async () => {
        throw new Error('400');
      },
    });
    await expect(failing.execute()).rejects.toThrow('400');
    expect(client.getQueryState(dashboardKey).isInvalidated).toBe(false);
  });
});
