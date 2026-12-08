import { mutateWithOffline } from './mutations';
import { readQueue } from './queue';
import { installBrowser } from './test-browser';

describe('mutateWithOffline', () => {
  beforeEach(() => installBrowser(true));

  it('runs the request directly while online', async () => {
    const online = jest.fn().mockResolvedValue('server');
    const offline = jest.fn().mockReturnValue('local');

    await expect(
      mutateWithOffline({ method: 'POST', url: '/tasks', label: 'a' }, online, offline),
    ).resolves.toBe('server');

    expect(online).toHaveBeenCalledTimes(1);
    expect(offline).not.toHaveBeenCalled();
    expect(readQueue()).toEqual([]);
  });

  it('queues the mutation and returns the optimistic value while offline', async () => {
    installBrowser(false);
    const online = jest.fn();
    const offline = jest.fn().mockReturnValue({ id: 'local' });

    await expect(
      mutateWithOffline(
        { method: 'POST', url: '/tasks', data: { title: 'a' }, label: 'a' },
        online,
        offline,
      ),
    ).resolves.toEqual({ id: 'local' });

    expect(online).not.toHaveBeenCalled();
    expect(readQueue()).toHaveLength(1);
    expect(readQueue()[0]).toMatchObject({
      method: 'POST',
      url: '/tasks',
      data: { title: 'a' },
    });
  });

  it('queues the mutation when the network drops mid-request', async () => {
    const online = jest.fn().mockRejectedValue({ isAxiosError: true });
    const offline = jest.fn().mockReturnValue({ queued: true });

    await expect(
      mutateWithOffline({ method: 'DELETE', url: '/tasks/1', label: 'a' }, online, offline),
    ).resolves.toEqual({ queued: true });

    expect(readQueue()).toHaveLength(1);
  });

  it('queues the mutation on server errors (502/503/500)', async () => {
    for (const status of [500, 502, 503]) {
      const online = jest
        .fn()
        .mockRejectedValue({ isAxiosError: true, response: { status } });
      const offline = jest.fn().mockReturnValue({ queued: true });

      await expect(
        mutateWithOffline({ method: 'POST', url: '/tasks', label: 'a' }, online, offline),
      ).resolves.toEqual({ queued: true });
    }

    expect(readQueue()).toHaveLength(3);
  });

  it('rethrows real server errors so the UI can show them', async () => {
    const error = { isAxiosError: true, response: { status: 409 } };
    const online = jest.fn().mockRejectedValue(error);
    const offline = jest.fn();

    await expect(
      mutateWithOffline({ method: 'POST', url: '/tasks', label: 'a' }, online, offline),
    ).rejects.toBe(error);

    expect(readQueue()).toEqual([]);
  });
});
