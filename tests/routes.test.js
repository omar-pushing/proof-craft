import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPathFromLegacyHash, migrateLegacyHashRoute } from '../src/app/legacyRoutes.js';

test('legacy app routes become clean paths with their query intact', () => {
  assert.equal(cleanPathFromLegacyHash('#/sign-in?tab=register'), '/sign-in?tab=register');
  assert.equal(cleanPathFromLegacyHash('#/app/today'), '/app/today');
});

test('ordinary page anchors are not treated as routes', () => {
  assert.equal(cleanPathFromLegacyHash('#main'), null);
  assert.equal(cleanPathFromLegacyHash(''), null);
});

test('legacy route migration replaces the URL without adding history', () => {
  let replacement;
  const browserWindow = {
    location: { hash: '#/newsletter/study-smarter' },
    history: { state: { preserved: true }, replaceState: (state, title, path) => { replacement = { state, title, path }; } },
  };
  assert.equal(migrateLegacyHashRoute(browserWindow), true);
  assert.deepEqual(replacement, { state: { preserved: true }, title: '', path: '/newsletter/study-smarter' });
});
