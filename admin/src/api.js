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

  // Moderation
  overview: () => request('GET', '/overview'),
  content: (kind, params) => request('GET', `/content/${kind}?${toQuery(params)}`),
  item: (kind, id) => request('GET', `/content/${kind}/${id}`),
  remove: (kind, id, reason) => request('DELETE', `/content/${kind}/${id}`, { reason }),
  restorePost: (id) => request('POST', `/content/posts/${id}/restore`),
  suspend: (userId, reason, reportId) => request('POST', `/users/${userId}/suspend`, { reason, reportId }),
  unsuspend: (userId) => request('POST', `/users/${userId}/unsuspend`),
  deleteUser: (userId, reason, confirm) => request('DELETE', `/users/${userId}`, { reason, confirm }),
  reports: (params) => request('GET', `/reports?${toQuery(params)}`),
  report: (id) => request('GET', `/reports/${id}`),
  updateReport: (id, body) => request('PATCH', `/reports/${id}`, body),
  actions: (params) => request('GET', `/actions?${toQuery(params)}`),

  // Refer & Grow
  referrals: (params) => request('GET', `/referrals?${toQuery(params)}`),
  reviewReferral: (id, decision, reason) => request('PATCH', `/referrals/${id}`, { decision, reason }),
};

// Filters as a query string, leaving out empty ones.
export const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== false) {
      query.set(key, String(value));
    }
  });
  return query.toString();
};
