import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The Nukkd API (backend/README.md).
const PRODUCTION_API = 'https://api.nukkd.rehabiphy.com/api';

// Debug builds talk to the backend running on this computer (port 5000).
// An Android phone or emulator reaches it after:
//   adb reverse tcp:5000 tcp:5000
// Release builds always use the production server.
// const LOCAL_API = 'http://localhost:5000/api';
const LOCAL_API = 'https://api.nukkd.rehabiphy.com/api';

export const BASE_URL = __DEV__ ? LOCAL_API : PRODUCTION_API;

export const TOKEN_KEY = 'userToken';

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // Ignore AsyncStorage error
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Sign-in endpoints answer 401 for a wrong password or code; that is not an
// expired session.
const SIGN_IN_PATH = /^\/?auth\/(login|register|verify-otp|resend-otp|google-login|phone-login|phone-verify)/;

const sentToken = (config) => !!(config?.headers?.Authorization || config?.headers?.authorization);

// One readable sentence for any failed request. The server's own message wins:
// it is written for people ("This activity is full.").
export const describeError = (error) => {
  const data = error?.response?.data;
  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message;
  }
  if (error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '')) {
    return 'The server took too long to respond. Please try again.';
  }
  if (!error?.response) {
    return "Can't reach Nukkd right now. Check your internet connection and try again.";
  }
  const status = error.response.status;
  if (status === 401) {
    return sentToken(error.config) ? 'Your session has expired. Please sign in again.' : 'Sign in to do that.';
  }
  if (status === 403) {
    return "You're not allowed to do that.";
  }
  if (status === 404) {
    return 'This is no longer available.';
  }
  if (status === 413) {
    return 'That photo is too large. Choose a smaller one.';
  }
  if (status >= 500) {
    return 'Something went wrong on our side. Please try again.';
  }
  return 'Something went wrong. Please try again.';
};

let unauthorizedHandler = null;

// App.js signs the user out when a signed-in request comes back 401.
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

// Every rejected request carries `message` (readable), `status` (0 when the
// server was not reached) and `fieldErrors` ({ field: message } for forms).
// `response` is kept, so older code reading error.response still works.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }
    const status = error?.response?.status || 0;
    const errors = error?.response?.data?.errors;
    error.status = status;
    error.fieldErrors = errors && typeof errors === 'object' ? errors : null;
    error.isNetworkError = !error?.response;
    error.message = describeError(error);
    if (status === 401 && sentToken(error.config) && !SIGN_IN_PATH.test(error.config?.url || '') && unauthorizedHandler) {
      unauthorizedHandler(error);
    }
    return Promise.reject(error);
  },
);

// Turns any thrown value into a sentence for a toast.
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  (error && typeof error.message === 'string' && error.message) || fallback;

// Small helpers that return the response body.
export const api = {
  get: (url, params) => apiClient.get(url, { params: cleanParams(params) }).then((r) => r.data),
  post: (url, body) => apiClient.post(url, body).then((r) => r.data),
  put: (url, body) => apiClient.put(url, body).then((r) => r.data),
  patch: (url, body) => apiClient.patch(url, body).then((r) => r.data),
  delete: (url, body) => apiClient.delete(url, body ? { data: body } : undefined).then((r) => r.data),
};

// Drops empty filters and joins lists, so ?conditions=new,good and no ?q=.
function cleanParams(params) {
  if (!params) {
    return undefined;
  }
  const out = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) {
      return;
    }
    if (Array.isArray(value)) {
      if (value.length) {
        out[key] = value.join(',');
      }
      return;
    }
    out[key] = value;
  });
  return out;
}

export default apiClient;
