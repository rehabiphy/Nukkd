import { useEffect, useState } from 'react';

// The place in the panel lives in the URL hash, so a reload or a shared link
// opens the same page: #/reports/open/<id>, #/content/posts/<id>?owner=<userId>.

export const readRoute = () => {
  const [path, search = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  return { parts: path.split('/').filter(Boolean), params: Object.fromEntries(new URLSearchParams(search)) };
};

export const useRoute = () => {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
};

export const href = (parts, params) => {
  const query = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString() : '';
  return `#/${parts.filter(Boolean).join('/')}${query ? `?${query}` : ''}`;
};

export const go = (parts, params) => {
  window.location.hash = href(parts, params).slice(1);
};
