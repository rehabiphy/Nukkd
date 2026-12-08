import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/apiClient';
import { useToast } from './components/Dialogs';

// Later loads (a filter changed, the user is typing) wait this long, so a
// burst of changes sends one request.
const REFRESH_DELAY = 300;

// Loads data for a screen and reports how it went.
//   const remote = useRemote(() => listingsRepository.load(filters), [filtersKey], { cached: listings.length > 0 });
//   <Loadable remote={remote}>...</Loadable>
// status: 'loading' until the first answer (unless `cached`), then 'ready',
// or 'error' when the first load failed. A failed load also shows a toast
// with the reason, unless `silent`. Runs again whenever `deps` change and
// whenever the screen is shown again (hidden screens sit in <Activity>, whose
// effects re-run on show), so it stays fresh.
export const useRemote = (load, deps = [], { cached = false, silent = false, enabled = true } = {}) => {
  const toast = useToast();
  const [status, setStatus] = useState(enabled && !cached ? 'loading' : 'ready');
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(cached);
  const immediate = useRef(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let cancelled = false;
    const run = async () => {
      if (loaded.current) {
        setRefreshing(true);
      } else {
        setStatus('loading');
      }
      try {
        await loadRef.current();
        if (!cancelled) {
          loaded.current = true;
          setError(null);
          setStatus('ready');
        }
      } catch (e) {
        if (!cancelled) {
          setError(e);
          if (!loaded.current) {
            setStatus('error');
          }
          if (!silent) {
            toast.show(errorMessage(e, 'Could not load this right now.'), 'error');
          }
        }
      } finally {
        if (!cancelled) {
          setRefreshing(false);
        }
      }
    };
    const delay = immediate.current ? 0 : REFRESH_DELAY;
    immediate.current = false;
    const timer = setTimeout(run, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, attempt, ...deps]);

  const retry = useCallback(() => {
    immediate.current = true;
    setAttempt((n) => n + 1);
  }, []);

  return { status, error, refreshing, retry };
};

// Runs a change against the server and reports it in a toast.
//   const { run, pending } = useAction();
//   run(() => listingsRepository.remove(id), { success: 'Listing deleted', onSuccess: () => nav.back() });
// Success shows `success` (a string, or a function of the result). Failure
// shows the server's reason, and hands form errors to `onFieldErrors`.
// Resolves to { ok, result } or { ok: false, error }; never throws.
export const useAction = () => {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async (task, { success, error: fallback, onSuccess, onError, onFieldErrors } = {}) => {
      if (mounted.current) {
        setPending(true);
      }
      try {
        const result = await task();
        const message = typeof success === 'function' ? success(result) : success;
        if (message) {
          toast.show(message);
        }
        onSuccess?.(result);
        return { ok: true, result };
      } catch (e) {
        if (e?.fieldErrors && onFieldErrors) {
          onFieldErrors(e.fieldErrors);
        }
        onError?.(e);
        toast.show(errorMessage(e, fallback), 'error');
        return { ok: false, error: e };
      } finally {
        if (mounted.current) {
          setPending(false);
        }
      }
    },
    [toast],
  );

  return { run, pending };
};
