import { deleteToken, getToken } from '@react-native-firebase/messaging';
import { pushTarget, registerForPush, unregisterFromPush } from '../src/core/push';
import { mockApi } from '../test-utils/mockApi';

beforeEach(() => {
  getToken.mockClear();
  deleteToken.mockClear();
});

describe('push notifications', () => {
  test('signing in tells the server about this phone, and signing out takes it back', async () => {
    const calls = mockApi({ 'POST /notifications/devices': {}, 'DELETE /notifications/devices': {} });

    await expect(registerForPush()).resolves.toBe('test-fcm-token');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/notifications/devices', body: { token: 'test-fcm-token' } });

    await unregisterFromPush();
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/notifications/devices', body: { token: 'test-fcm-token' } });
    expect(deleteToken).toHaveBeenCalled();
  });

  test('a failure to register never reaches the screen', async () => {
    mockApi({});
    getToken.mockRejectedValueOnce(new Error('SERVICE_NOT_AVAILABLE'));
    await expect(registerForPush()).resolves.toBeNull();
  });

  test('a tapped push opens the screen it names', () => {
    expect(pushTarget({ data: { route: 'PostDetails', params: '{"postId":"p1"}' } })).toEqual({
      route: 'PostDetails',
      params: { postId: 'p1' },
    });
  });

  test('a push without a screen opens Notifications', () => {
    expect(pushTarget({ data: {} })).toEqual({ route: 'Notifications', params: {} });
    expect(pushTarget({ data: { route: 'Conversation', params: 'not json' } })).toEqual({ route: 'Conversation', params: {} });
    expect(pushTarget(null)).toEqual({ route: 'Notifications', params: {} });
  });
});
