import { useMemo, useSyncExternalStore } from 'react';
import { localFeedback } from './localDriver.js';
import { apiFeedback } from './apiDriver.js';

export const feedback = import.meta.env.VITE_COLLAB_DRIVER === 'api' ? apiFeedback : localFeedback;
export const useAllFeedback = () => useSyncExternalStore(feedback.subscribe, feedback.snapshot);
export const useMyFeedback = (userId) => {
  const all = useAllFeedback();
  return useMemo(() => all.filter((x) => !x.userId || x.userId === userId), [all, userId]);
};
