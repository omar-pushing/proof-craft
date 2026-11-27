/** Return the clean path represented by a legacy HashRouter URL. */
export function cleanPathFromLegacyHash(hash) {
  return typeof hash === 'string' && hash.startsWith('#/') ? hash.slice(1) : null;
}

/** Replace /#/path URLs in place so saved links keep working after BrowserRouter migration. */
export function migrateLegacyHashRoute(browserWindow) {
  const cleanPath = cleanPathFromLegacyHash(browserWindow?.location?.hash);
  if (!cleanPath) return false;
  browserWindow.history.replaceState(browserWindow.history.state, '', cleanPath);
  return true;
}
