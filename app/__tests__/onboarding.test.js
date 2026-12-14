import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../src/api/apiClient';
import { SplashWelcome, validateSignUp } from '../src/features/onboarding/OnboardingFlow';

jest.useFakeTimers();
jest.mock('../src/api/apiClient', () => ({
  __esModule: true,
  TOKEN_KEY: 'userToken',
  errorMessage: (error, fallback) => (error && error.message) || fallback,
  default: { post: jest.fn(), get: jest.fn(), defaults: { headers: { common: {} } } },
}));

// An error as the API client rejects with it: readable message, field errors.
const apiError = (message, extra = {}) => Object.assign(new Error(message), { fieldErrors: null, ...extra });

const STEPS = [
  'splash',
  'welcome',
  'location_perm',
  'notif_perm',
  'login',
  'signup',
  'email_verify',
  'create_account',
  'choose_interests',
];

const EMPTY = { phone: '', fullName: '', email: '', dob: '', gender: 'Prefer not to say', interests: [] };

const render = (currentScreen, overrides = {}) => {
  const props = { currentScreen, onNext: jest.fn(), onPrev: jest.fn(), userData: EMPTY, setUserData: jest.fn(), ...overrides };
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(<SplashWelcome {...props} />);
  });
  return { tree, props };
};

const textOf = (tree) =>
  tree.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children)
    .join(' ');

const byId = (tree, id) => tree.root.find((node) => node.props.id === id && typeof (node.props.onPress || node.props.onChangeText) === 'function');

const type = (tree, id, value) => act(() => byId(tree, id).props.onChangeText(value));

const press = async (tree, id) => {
  await act(async () => {
    byId(tree, id).props.onPress();
  });
};

beforeEach(() => {
  apiClient.post.mockReset();
  apiClient.post.mockImplementation(() => Promise.reject(apiError("Can't reach Nukkd right now.")));
  AsyncStorage.setItem.mockClear();
});

describe('onboarding', () => {
  test.each(STEPS)('%s renders', (step) => {
    const { tree } = render(step);
    expect(tree.toJSON()).toBeTruthy();
    act(() => tree.unmount());
  });

  test('no placeholder copy reaches users', () => {
    const { tree } = render('login');
    expect(textOf(tree)).not.toMatch(/Warning card/);
    act(() => tree.unmount());
  });

  test('there is no guest entry: welcome and log in lead to sign up', async () => {
    const welcome = render('welcome');
    expect(textOf(welcome.tree)).not.toMatch(/guest/i);
    await press(welcome.tree, 'btn-welcome-get-started');
    expect(welcome.props.onNext).toHaveBeenCalledWith('signup');
    act(() => welcome.tree.unmount());

    const login = render('login');
    expect(textOf(login.tree)).not.toMatch(/guest/i);
    await press(login.tree, 'btn-login-signup');
    expect(login.props.onNext).toHaveBeenCalledWith('signup');
    act(() => login.tree.unmount());
  });

  test('log in asks for email and password, not a phone number', () => {
    const { tree } = render('login');
    expect(tree.root.findAll((node) => node.props.id === 'input-login-email').length).toBeGreaterThan(0);
    expect(tree.root.findAll((node) => node.props.id === 'input-login-password').length).toBeGreaterThan(0);
    expect(textOf(tree)).not.toMatch(/mobile|phone/i);
    act(() => tree.unmount());
  });

  test('sign up offers no mobile number option', () => {
    const { tree } = render('signup');
    expect(textOf(tree)).not.toMatch(/mobile number/i);
    act(() => tree.unmount());
  });

  test('interests continue to the location step', () => {
    const { tree, props } = render('choose_interests', { userData: { ...EMPTY, interests: ['yoga', 'music', 'pets'] } });
    const button = tree.root.find((node) => node.props.id === 'btn-interests-continue');
    act(() => button.props.onPress());
    expect(props.onNext).toHaveBeenCalledWith('location_perm');
    act(() => tree.unmount());
  });
});

describe('sign up', () => {
  test('sign-up rules match the server', () => {
    expect(validateSignUp({ fullName: ' ', email: 'nope', password: 'short' })).toEqual({
      fullName: 'Enter your name.',
      email: 'Enter a valid email address.',
      password: 'Use at least 8 characters.',
    });
    expect(validateSignUp({ fullName: 'Asha Kulkarni', email: ' Asha@Example.com ', password: 'neighbour1' })).toEqual({});
  });

  test('mistakes show under the fields and nothing is sent', async () => {
    const { tree, props } = render('signup');
    await press(tree, 'btn-signup-submit');
    const text = textOf(tree);
    expect(text).toContain('Enter your name.');
    expect(text).toContain('Enter a valid email address.');
    expect(text).toContain('Use at least 8 characters.');
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(props.onNext).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  test('a new account is registered with a normalised email, then the code step opens', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { message: 'Registration successful! Please check your email for the OTP.' } });
    const { tree, props } = render('signup');
    type(tree, 'input-signup-name', '  Asha Kulkarni ');
    type(tree, 'input-signup-email', ' Asha@Example.com ');
    type(tree, 'input-signup-password', 'neighbour1');
    await press(tree, 'btn-signup-submit');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
      fullName: 'Asha Kulkarni',
      email: 'asha@example.com',
      password: 'neighbour1',
    });
    expect(props.setUserData).toHaveBeenCalled();
    expect(props.onNext).toHaveBeenCalledWith('email_verify');
    act(() => tree.unmount());
  });

  test('an invite code entered at sign-up is sent with the account', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { message: 'Registration successful! Please check your email for the OTP.' } });
    const { tree, props } = render('signup');
    type(tree, 'input-signup-name', 'Asha Kulkarni');
    type(tree, 'input-signup-email', 'asha@example.com');
    type(tree, 'input-signup-password', 'neighbour1');
    type(tree, 'input-signup-invite', ' AB3K9Q ');
    await press(tree, 'btn-signup-submit');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
      fullName: 'Asha Kulkarni',
      email: 'asha@example.com',
      password: 'neighbour1',
      referralCode: 'AB3K9Q',
    });
    expect(props.onNext).toHaveBeenCalledWith('email_verify');
    act(() => tree.unmount());
  });

  test('a wrong invite code is shown on its field', async () => {
    apiClient.post.mockRejectedValueOnce(
      apiError('Check the highlighted fields.', {
        fieldErrors: { referralCode: 'This invite code is not valid. Check it, or leave it empty.' },
      }),
    );
    const { tree, props } = render('signup');
    type(tree, 'input-signup-name', 'Asha Kulkarni');
    type(tree, 'input-signup-email', 'asha@example.com');
    type(tree, 'input-signup-password', 'neighbour1');
    type(tree, 'input-signup-invite', 'ZZZZZZ');
    await press(tree, 'btn-signup-submit');
    expect(textOf(tree)).toContain('This invite code is not valid. Check it, or leave it empty.');
    expect(props.onNext).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  test('a taken email shows the server reason on the field and stays', async () => {
    apiClient.post.mockRejectedValueOnce(
      apiError('An account with this email already exists. Log in instead.', {
        fieldErrors: { email: 'An account with this email already exists.' },
      }),
    );
    const { tree, props } = render('signup');
    type(tree, 'input-signup-name', 'Asha Kulkarni');
    type(tree, 'input-signup-email', 'asha@example.com');
    type(tree, 'input-signup-password', 'neighbour1');
    await press(tree, 'btn-signup-submit');
    expect(textOf(tree)).toContain('An account with this email already exists.');
    expect(props.onNext).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  test('the emailed code signs the new user in and moves on to interests', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { token: 'jwt', fullName: 'Asha Kulkarni', email: 'asha@example.com' } });
    const { tree, props } = render('email_verify', { userData: { ...EMPTY, email: 'asha@example.com' } });
    await act(async () => {
      byId(tree, 'input-email-code').props.onChangeText('482913');
    });
    expect(apiClient.post).toHaveBeenCalledWith('/auth/verify-otp', { email: 'asha@example.com', otp: '482913' });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('userToken', 'jwt');
    expect(props.onNext).toHaveBeenCalledWith('choose_interests');
    act(() => tree.unmount());
  });

  test('a wrong code shows the reason and stays', async () => {
    apiClient.post.mockRejectedValueOnce(apiError('Invalid or expired OTP'));
    const { tree, props } = render('email_verify', { userData: { ...EMPTY, email: 'asha@example.com' } });
    await act(async () => {
      byId(tree, 'input-email-code').props.onChangeText('000000');
    });
    expect(textOf(tree)).toContain('Invalid or expired OTP');
    expect(props.onNext).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe('log in with email', () => {
  test('signs in and continues', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { token: 'jwt', fullName: 'Asha Kulkarni', email: 'asha@example.com' } });
    const { tree, props } = render('login');
    type(tree, 'input-login-email', 'Asha@example.com');
    type(tree, 'input-login-password', 'neighbour1');
    await press(tree, 'btn-login-submit');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', { email: 'asha@example.com', password: 'neighbour1' });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('userToken', 'jwt');
    expect(props.onNext).toHaveBeenCalledWith('location_perm');
    act(() => tree.unmount());
  });

  test('an unverified account is sent to the code step', async () => {
    apiClient.post.mockRejectedValueOnce(
      apiError('Please verify your email first. A new OTP has been sent.', { response: { status: 401, data: { unverified: true } } }),
    );
    const { tree, props } = render('login');
    type(tree, 'input-login-email', 'asha@example.com');
    type(tree, 'input-login-password', 'neighbour1');
    await press(tree, 'btn-login-submit');
    expect(props.onNext).toHaveBeenCalledWith('email_verify');
    act(() => tree.unmount());
  });

  test('a wrong password stays on the form', async () => {
    apiClient.post.mockRejectedValueOnce(apiError('Invalid email or password', { response: { status: 401, data: {} } }));
    const { tree, props } = render('login');
    type(tree, 'input-login-email', 'asha@example.com');
    type(tree, 'input-login-password', 'wrong-pass');
    await press(tree, 'btn-login-submit');
    expect(props.onNext).not.toHaveBeenCalled();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
