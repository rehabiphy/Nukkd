import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import apiClient from '../src/api/apiClient';
import { SplashWelcome, googleSignInError } from '../src/features/onboarding/OnboardingFlow';

jest.useFakeTimers();
jest.mock('../src/api/apiClient', () => ({
  __esModule: true,
  TOKEN_KEY: 'userToken',
  errorMessage: (error, fallback) => (error && error.message) || fallback,
  default: { post: jest.fn(), get: jest.fn(), defaults: { headers: { common: {} } } },
}));

const EMPTY = { phone: '', fullName: '', email: '', dob: '', gender: 'Prefer not to say', interests: [] };

const textOf = (node) =>
  node
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children)
    .join(' ');

// Renders the log-in step, which has "Continue with Google", and taps it.
const tapContinueWithGoogle = async () => {
  const props = { currentScreen: 'login', onNext: jest.fn(), onPrev: jest.fn(), userData: EMPTY, setUserData: jest.fn() };
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(<SplashWelcome {...props} />);
  });
  const button = tree.root.find(
    (n) => typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button' && /Continue with Google/.test(textOf(n)),
  );
  await act(async () => {
    await button.props.onPress();
  });
  act(() => tree.unmount());
  return props;
};

beforeEach(() => {
  apiClient.post.mockReset();
  AsyncStorage.setItem.mockClear();
  GoogleSignin.signIn.mockReset();
});

describe('Continue with Google', () => {
  test("sends Google's ID token to the server and signs in", async () => {
    GoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-id-token', user: {} } });
    apiClient.post.mockResolvedValue({ data: { token: 'nukkd-jwt', fullName: 'Asha K', email: 'asha@gmail.com' } });

    const props = await tapContinueWithGoogle();

    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(apiClient.post).toHaveBeenCalledWith('/auth/google-login', { idToken: 'google-id-token' });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('userToken', 'nukkd-jwt');
    expect(props.onNext).toHaveBeenCalledWith('location_perm');
  });

  test('closing the account picker does nothing', async () => {
    GoogleSignin.signIn.mockResolvedValue({ type: 'cancelled', data: null });

    const props = await tapContinueWithGoogle();

    expect(apiClient.post).not.toHaveBeenCalled();
    expect(props.onNext).not.toHaveBeenCalled();
  });

  test('a Google error never falls back to a mock sign-in', async () => {
    GoogleSignin.signIn.mockRejectedValue(Object.assign(new Error('DEVELOPER_ERROR'), { code: '10' }));

    const props = await tapContinueWithGoogle();

    expect(apiClient.post).not.toHaveBeenCalled();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(props.onNext).not.toHaveBeenCalled();
  });

  test('a token the server rejects does not sign in', async () => {
    GoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-id-token' } });
    apiClient.post.mockRejectedValue(new Error('Invalid Google Token'));

    const props = await tapContinueWithGoogle();

    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(apiClient.post.mock.calls[0][1].idToken).not.toMatch(/^mock_/);
    expect(props.onNext).not.toHaveBeenCalled();
  });
});

describe('Google sign-in errors', () => {
  test('say what went wrong', () => {
    expect(googleSignInError({ code: '10', message: 'DEVELOPER_ERROR' })).toMatch(/not set up/);
    expect(googleSignInError({ code: 'PLAY_SERVICES_NOT_AVAILABLE' })).toMatch(/Google Play services/);
    expect(googleSignInError({ message: 'Invalid Google Token' })).toBe('Invalid Google Token');
    expect(googleSignInError(null)).toMatch(/Could not sign in with Google/);
  });
});

describe('Sign up with Google and an invite code', () => {
  test('the code typed on the sign-up screen goes with the Google token', async () => {
    GoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-id-token', user: {} } });
    apiClient.post.mockResolvedValue({ data: { token: 'nukkd-jwt', fullName: 'Asha K', email: 'asha@gmail.com', referralApplied: true } });
    const props = { currentScreen: 'signup', onNext: jest.fn(), onPrev: jest.fn(), userData: EMPTY, setUserData: jest.fn() };
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(<SplashWelcome {...props} />);
    });
    const invite = tree.root.find((n) => n.props.id === 'input-signup-invite' && typeof n.props.onChangeText === 'function');
    act(() => invite.props.onChangeText('AB3K9Q'));
    const button = tree.root.find(
      (n) => typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button' && /Sign up with Google/.test(textOf(n)),
    );
    // A real tap passes the press event, which must not be taken for a code.
    await act(async () => {
      await button.props.onPress({ nativeEvent: {} });
    });
    act(() => tree.unmount());

    expect(apiClient.post).toHaveBeenCalledWith('/auth/google-login', { idToken: 'google-id-token', referralCode: 'AB3K9Q' });
    expect(props.onNext).toHaveBeenCalledWith('location_perm');
  });
});
