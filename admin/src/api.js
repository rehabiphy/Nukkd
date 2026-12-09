// Talks to the Nukkd API at /api/admin. The admin token is kept in this
// browser until it expires (12 hours) or the admin signs out.

const TOKEN_KEY = 'nukkd-admin-token';
let onSignedOut = () => {};

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));
export const whenSignedOut = (handler) => {
  onSignedOut = handler;
};

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

export const request = async (method, path, body) => {
  const token = getToken();
  let response;
  try {
    response = await fetch(`/api/admin${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token) {
      setToken(null);
      onSignedOut(data?.message);
    }
    throw new ApiError(response.status, data?.message || 'Something went wrong. Please try again.', data?.errors);
  }
  return data;
};

export const api = {
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  me: () => request('GET', '/auth/me'),
  stats: () => request('GET', '/stats'),
  shops: ({ status, q, page = 1 }) => {
    const params = new URLSearchParams({ status, page: String(page), limit: '20' });
    if (q) params.set('q', q);
    return request('GET', `/shops?${params}`);
  },
  shop: (id) => request('GET', `/shops/${id}`),
  reviewShop: (id, status, note) => request('PATCH', `/shops/${id}/verification`, { status, note }),
};
