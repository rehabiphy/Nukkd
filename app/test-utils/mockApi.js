/* eslint-env jest */
import { AxiosError } from 'axios';
import apiClient from '../src/api/apiClient';

// Stands in for the server in tests. Routes are 'METHOD /path' keys (':id'
// matches one path segment); each value is a response body or a function of
// { body, params, path } returning one. A function can throw serverError()
// to answer with an error status.
//
//   const calls = mockApi({ 'POST /listings': ({ body }) => ({ id: 'l_new', ...body }) });
//   ...
//   expect(calls[0]).toMatchObject({ method: 'POST', path: '/listings' });
//
// Unrouted requests answer 404, so a test sees any call it did not expect,
// or with { unrouted: 'stall' } never answer (screens keep cached data).
export const mockApi = (routes = {}, { unrouted = 'error' } = {}) => {
  const calls = [];
  const table = Object.entries(routes).map(([key, handler]) => {
    const [method, pattern] = key.split(' ');
    const regex = new RegExp(`^${pattern.replace(/:[^/]+/g, '[^/]+')}$`);
    return { method, regex, handler };
  });

  apiClient.defaults.adapter = async (config) => {
    const method = config.method.toUpperCase();
    const path = `/${config.url.replace(/^\//, '')}`;
    const body = typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data;
    calls.push({ method, path, body, params: config.params });

    const respond = (status, data) => ({ data, status, statusText: '', headers: {}, config });
    const route = table.find((r) => r.method === method && r.regex.test(path));
    if (!route && unrouted === 'stall') {
      return new Promise(() => {});
    }
    try {
      if (!route) {
        throw serverError(404, `No mock for ${method} ${path}`);
      }
      const data = typeof route.handler === 'function' ? await route.handler({ body, params: config.params, path }) : route.handler;
      return respond(200, data);
    } catch (error) {
      if (error && error.mockStatus) {
        throw new AxiosError(error.message, 'ERR_BAD_REQUEST', config, null, respond(error.mockStatus, error.mockData));
      }
      throw error;
    }
  };
  return calls;
};

// An error answer from the server: { message, errors? } with this status.
export const serverError = (status, message, errors) => {
  const error = new Error(message);
  error.mockStatus = status;
  error.mockData = { message, ...(errors ? { errors } : {}) };
  return error;
};

// Requests never answer (the default in tests): screens stay on cached data.
export const stallApi = () => {
  apiClient.defaults.adapter = () => new Promise(() => {});
};

// Requests fail as if the phone were offline.
export const offlineApi = () => {
  apiClient.defaults.adapter = (config) => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config, null, undefined));
};
