// Run: node --test src/lib/marketing/consent.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONSENT_MAX_AGE_MS, parseConsent } from './consent.ts';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MARKETING_PROVIDERS, SHOWCASE_SEGMENTS, isTrackedPath, isValidTagId, normalizeTagId, safeTags } from './providers.ts';
import { tagSnippets } from './load-tags.ts';

const NOW = 1_800_000_000_000;

describe('cookie consent', () => {
  it('keeps a choice for 6 months, then asks again', () => {
    const raw = (choice, age) => JSON.stringify({ choice, at: NOW - age });
    assert.equal(parseConsent(raw('granted', 1000), NOW), 'granted');
    assert.equal(parseConsent(raw('denied', CONSENT_MAX_AGE_MS - 1), NOW), 'denied');
    assert.equal(parseConsent(raw('denied', CONSENT_MAX_AGE_MS), NOW), null);
    assert.equal(parseConsent(raw('maybe', 0), NOW), null);
    assert.equal(parseConsent('{not json', NOW), null);
    assert.equal(parseConsent(null, NOW), null);
  });
});

describe('marketing tags', () => {
  it('loads on the showcase website only', () => {
    for (const path of ['/dashboard', '/dashboard/orders/1', '/account/marketing', '/login', '/signup', '/reset-password', '/verify-email', '/auth/verify-email', '/created_for_you/abc', '/onboarding/profile', '/payment/return', '/qr', '/401', '/403', '/dashboards-are-not-a-prefix', '/prixx', '/fr/prix']) {
      assert.equal(isTrackedPath(path), false, path);
    }
    for (const path of ['/', '/prix', '/PRIX', '/blog/un-article', '/en', '/ar/prix', '/en/find-a-dentist/ville/tunis', '/trouver-un-praticien', '/trouver-un-praticien/ville/sfax', '/prix?ref=fb', '/contact#form']) {
      assert.equal(isTrackedPath(path), true, path);
    }
  });

  it('every showcase page folder is tracked, no other app folder is', () => {
    const app = fileURLToPath(new URL('../../app/', import.meta.url));
    const routes = (dir) => readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('('))
      .map((d) => d.name);
    for (const name of routes(app + '(showcase)')) {
      assert.ok(SHOWCASE_SEGMENTS.includes(name), `add "${name}" to SHOWCASE_SEGMENTS`);
    }
    for (const name of routes(app).filter((n) => !n.startsWith('['))) {
      assert.equal(isTrackedPath('/' + name), false, name);
    }
    assert.equal(isTrackedPath('/qr'), false);
  });

  it('drops any ID that does not match its pattern before it reaches a script', () => {
    const tags = safeTags({
      metaPixel: '123456789012345',
      googleAnalytics: "G-ABC'+alert(1)+'",
      tiktokPixel: '</script>',
      unknown: 'x',
    });
    assert.deepEqual(tags, { metaPixel: '123456789012345' });
    const code = tagSnippets(tags).join('\n');
    assert.match(code, /fbq\('init',"123456789012345"\)/);
    assert.doesNotMatch(code, /alert|<\/script>/);
  });

  it('builds one gtag loader for Analytics and Ads together', () => {
    const code = tagSnippets({ googleAnalytics: 'G-ABC123XYZ9', googleAds: 'AW-123456789' }).join('\n');
    assert.equal(code.match(/gtag\/js\?id=/g)?.length, 1);
    assert.match(code, /gtag\('config',"G-ABC123XYZ9"\);gtag\('config',"AW-123456789"\);/);
  });

  it('builds a valid script for every provider', () => {
    const ids = {
      googleTagManager: 'GTM-ABC1234',
      googleAnalytics: 'G-ABC123XYZ9',
      googleAds: 'AW-123456789',
      metaPixel: '123456789012345',
      tiktokPixel: 'C4ABCDEFGHIJKLMNOPQR',
      openaiPixel: 'pixel_abc-123',
      linkedinInsight: '1234567',
      microsoftAds: '187654321',
      microsoftClarity: 'abcd1234ef',
      snapchatPixel: '1a2b3c4d-1234-4abc-9def-0123456789ab',
      pinterestTag: '2612345678901',
      xPixel: 'o1abc',
      hotjar: '3456789',
      cloudflareAnalytics: '0123456789abcdef0123456789abcdef',
    };
    assert.deepEqual(Object.keys(ids).sort(), Object.keys(MARKETING_PROVIDERS).sort());
    assert.deepEqual(safeTags(ids), ids);
    for (const [provider, id] of Object.entries(ids)) {
      const snippets = tagSnippets({ [provider]: id });
      assert.equal(snippets.length, 1, provider);
      // Parsed, not run: a syntax error in a vendor snippet fails here.
      assert.doesNotThrow(() => new Function(snippets[0]), provider);
      assert.ok(snippets[0].includes(id) || provider === 'hotjar', provider);
    }
  });

  it('normalises what the admin pastes', () => {
    assert.equal(normalizeTagId('googleTagManager', ' gtm-abc1234 '), 'GTM-ABC1234');
    assert.equal(isValidTagId('googleTagManager', 'GTM-ABC1234'), true);
    assert.equal(normalizeTagId('openaiPixel', ' AbC_123-x '), 'AbC_123-x');
  });
});
