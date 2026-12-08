import React from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import Geolocation from '@react-native-community/geolocation';
import { cityLabel, detectCity, openLocationSettings } from '../src/core/location';
import { CityCard } from '../src/features/common/CityPicker';
import { SplashWelcome } from '../src/features/onboarding/OnboardingFlow';
import { ToastProvider } from '../src/core/components';
import { resetStore } from '../src/data/store';
import { mockApi } from '../test-utils/mockApi';

jest.useFakeTimers();

const MUMBAI = { city: 'Mumbai', state: 'Maharashtra', country: 'India' };

const settle = async () => {
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
  }
};

const textOf = (tree) =>
  tree.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children)
    .join(' ');

const pressLabel = async (tree, label) => {
  const target = tree.root.find(
    (node) => (node.props.accessibilityLabel === label || node.props.label === label) && typeof node.props.onPress === 'function',
  );
  await act(async () => {
    target.props.onPress();
  });
};

const pressText = async (tree, text) => {
  const target = tree.root.find(
    (node) => typeof node.props.onPress === 'function' && node.findAll((n) => n.props.children === text).length > 0,
  );
  await act(async () => {
    target.props.onPress();
  });
};

let mountedTrees = [];
const mount = async (element) => {
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(<ToastProvider>{element}</ToastProvider>);
  });
  mountedTrees.push(tree);
  return tree;
};

beforeEach(() => {
  resetStore();
  Geolocation.requestAuthorization.mockImplementation((success) => success());
  Geolocation.getCurrentPosition.mockImplementation((success) => success({ coords: { latitude: 19.11972, longitude: 72.84681 } }));
});

afterEach(() => {
  mountedTrees.forEach((tree) => act(() => tree.unmount()));
  mountedTrees = [];
  jest.restoreAllMocks();
});

describe('finding the city', () => {
  test("sends the phone's rounded position to the server and returns the city", async () => {
    const calls = mockApi({ 'GET /localities/city': { city: MUMBAI } });
    await expect(detectCity()).resolves.toEqual({ status: 'found', city: { city: 'Mumbai', state: 'Maharashtra' } });
    expect(calls[0].params).toEqual({ lat: 19.12, lng: 72.847 });
  });

  test('no city at that spot', async () => {
    mockApi({ 'GET /localities/city': { city: null } });
    await expect(detectCity()).resolves.toEqual({ status: 'unknown' });
  });

  test('location switched off and refused permission are told apart', async () => {
    mockApi({});
    Geolocation.getCurrentPosition.mockImplementation((success, error) => error({ code: 2, message: 'unavailable' }));
    await expect(detectCity()).resolves.toEqual({ status: 'off' });
    Geolocation.requestAuthorization.mockImplementation((success, error) => error({ code: 1 }));
    await expect(detectCity()).resolves.toEqual({ status: 'blocked' });
  });

  test('the server failing is an error, not a crash', async () => {
    mockApi({});
    await expect(detectCity()).resolves.toEqual({ status: 'error' });
  });

  test('Android asks for approximate location only', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    mockApi({ 'GET /localities/city': { city: MUMBAI } });
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
    await expect(detectCity()).resolves.toEqual({ status: 'blocked' });
    expect(request).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, expect.any(Object));

    request.mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    await expect(detectCity()).resolves.toMatchObject({ status: 'found' });
  });

  test('location off opens the phone location settings on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const sendIntent = jest.spyOn(Linking, 'sendIntent').mockResolvedValue();
    await openLocationSettings('off');
    expect(sendIntent).toHaveBeenCalledWith('android.settings.LOCATION_SOURCE_SETTINGS');
  });

  test('labels', () => {
    expect(cityLabel({ city: 'Pune', state: 'Maharashtra' })).toBe('Pune, Maharashtra');
    expect(cityLabel({ city: 'Delhi', state: 'Delhi' })).toBe('Delhi');
    expect(cityLabel(null)).toBe('');
  });
});

describe('city card', () => {
  test('finds the city by itself, and any city can be chosen instead', async () => {
    const calls = mockApi({
      'GET /localities/city': { city: MUMBAI },
      'GET /localities/cities': ({ params }) => ({
        items: params.q === 'pun' ? [{ placeId: 'p1', city: 'Pune', state: 'Maharashtra', description: 'Pune, Maharashtra, India' }] : [],
      }),
    });
    const onChange = jest.fn();
    const tree = await mount(<CityCard value={null} onChange={onChange} autoDetect />);
    await settle();
    expect(onChange).toHaveBeenLastCalledWith({ city: 'Mumbai', state: 'Maharashtra' });

    // The parent passes the found city back in; then "Change" opens the list.
    await act(async () => {
      tree.update(
        <ToastProvider>
          <CityCard value={{ city: 'Mumbai', state: 'Maharashtra' }} onChange={onChange} autoDetect />
        </ToastProvider>,
      );
    });
    expect(textOf(tree)).toContain('Found from your location');
    await pressLabel(tree, 'Change');
    expect(textOf(tree)).toContain('POPULAR CITIES');

    const search = tree.root.find((n) => n.props.placeholder === 'Search any city in India' && n.props.onChangeText);
    await act(async () => search.props.onChangeText('pun'));
    await settle();
    expect(calls.some((c) => c.path === '/localities/cities' && c.params.q === 'pun')).toBe(true);
    await pressLabel(tree, 'Pune, Maharashtra');
    expect(onChange).toHaveBeenLastCalledWith({ city: 'Pune', state: 'Maharashtra' });
  });

  test('when search is down the popular cities still work', async () => {
    mockApi({ 'GET /localities/city': { city: null } });
    const onChange = jest.fn();
    const tree = await mount(<CityCard value={null} onChange={onChange} />);
    await pressLabel(tree, 'Choose city');
    const search = tree.root.find((n) => n.props.placeholder === 'Search any city in India' && n.props.onChangeText);
    await act(async () => search.props.onChangeText('jai'));
    await settle();
    expect(textOf(tree)).toContain("City search isn't available right now");
    await pressLabel(tree, 'Jaipur, Rajasthan');
    expect(onChange).toHaveBeenLastCalledWith({ city: 'Jaipur', state: 'Rajasthan' });
  });

  test('location switched off offers to turn it on', async () => {
    mockApi({});
    Geolocation.getCurrentPosition.mockImplementation((success, error) => error({ code: 2 }));
    const tree = await mount(<CityCard value={null} onChange={jest.fn()} autoDetect />);
    await settle();
    expect(textOf(tree)).toContain("Your phone's location is switched off");
    expect(textOf(tree)).toContain('Turn on location');
  });
});

describe('onboarding location step', () => {
  const renderStep = async (userData = {}) => {
    const props = { currentScreen: 'location_perm', onNext: jest.fn(), onPrev: jest.fn(), userData, setUserData: jest.fn() };
    const tree = await mount(<SplashWelcome {...props} />);
    await settle();
    return { tree, props };
  };

  const savedData = (props) => props.setUserData.mock.calls.reduce((data, [update]) => update(data), {});

  test("the found city is saved with a neighbourhood in it", async () => {
    mockApi({ 'GET /localities/city': { city: MUMBAI }, 'PUT /localities/mine': { localityId: 'loc_andheri_w' } });
    const { tree, props } = await renderStep();
    expect(textOf(tree)).toContain('Your neighbourhood in Mumbai');
    await pressText(tree, 'Continue');
    expect(savedData(props)).toEqual({ city: 'Mumbai', state: 'Maharashtra', localityId: 'loc_andheri_w' });
    expect(props.onNext).toHaveBeenCalledWith('home');
  });

  test('a city Nukkd is not in yet is saved without a neighbourhood', async () => {
    mockApi({});
    const { tree, props } = await renderStep({ city: 'Pune', state: 'Maharashtra' });
    expect(textOf(tree)).toContain("Nukkd isn't live in Pune yet");
    await pressText(tree, 'Continue');
    expect(savedData(props)).toEqual({ city: 'Pune', state: 'Maharashtra' });
  });
});
