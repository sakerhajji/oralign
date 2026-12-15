import {
  emptyIntegrations,
  MARKETING_PROVIDER_KEYS,
  parseIntegrations,
  publicTags,
  storedIntegrations,
} from './marketing-providers';

describe('marketing providers', () => {
  it('accepts real-looking IDs and normalises their case', () => {
    const { integrations, errors } = parseIntegrations({
      googleTagManager: { id: ' gtm-abc1234 ', enabled: true },
      googleAnalytics: { id: 'G-ABC123XYZ9', enabled: true },
      googleAds: { id: 'aw-123456789', enabled: true },
      metaPixel: { id: '123456789012345', enabled: true },
      tiktokPixel: { id: 'c4abcdefghijklmnopqr', enabled: false },
      snapchatPixel: {
        id: 'A1B2C3D4-1234-4ABC-9DEF-0123456789AB',
        enabled: true,
      },
      cloudflareAnalytics: {
        id: '0123456789abcdef0123456789abcdef',
        enabled: true,
      },
    });
    expect(errors).toEqual([]);
    expect(integrations.googleTagManager).toEqual({
      id: 'GTM-ABC1234',
      enabled: true,
    });
    expect(integrations.googleAds.id).toBe('AW-123456789');
    expect(integrations.tiktokPixel).toEqual({
      id: 'C4ABCDEFGHIJKLMNOPQR',
      enabled: false,
    });
    expect(integrations.snapchatPixel.id).toBe(
      'a1b2c3d4-1234-4abc-9def-0123456789ab',
    );
    // Providers not sent come back off and empty.
    expect(integrations.hotjar).toEqual({ id: '', enabled: false });
    expect(Object.keys(integrations).sort()).toEqual(
      [...MARKETING_PROVIDER_KEYS].sort(),
    );
  });

  it('refuses anything that could carry script into a page', () => {
    const { errors } = parseIntegrations({
      metaPixel: {
        id: '123"></script><script>alert(1)</script>',
        enabled: true,
      },
      googleAnalytics: { id: "G-ABC'+alert(1)+'", enabled: true },
      openaiPixel: { id: 'abc def', enabled: true },
    });
    expect(errors).toEqual([
      { provider: 'metaPixel', reason: 'invalid_id' },
      { provider: 'googleAnalytics', reason: 'invalid_id' },
      { provider: 'openaiPixel', reason: 'invalid_id' },
    ]);
  });

  it('flags unknown keys, bad shapes and "on" without an ID', () => {
    const { errors } = parseIntegrations({
      myspacePixel: { id: '1', enabled: true },
      hotjar: { id: 123, enabled: true },
      linkedinInsight: { id: '', enabled: true },
    });
    expect(errors).toEqual([
      { provider: 'myspacePixel', reason: 'unknown_provider' },
      { provider: 'hotjar', reason: 'bad_shape' },
      { provider: 'linkedinInsight', reason: 'missing_id' },
    ]);
    expect(parseIntegrations([]).errors).toEqual([
      { provider: '*', reason: 'bad_shape' },
    ]);
  });

  it('serves only enabled, valid IDs to the public site', () => {
    const stored = {
      ...emptyIntegrations(),
      googleAnalytics: { id: 'G-ABC123XYZ9', enabled: true },
      metaPixel: { id: '123456789012345', enabled: false },
      // A hand-edited row is checked again on read.
      tiktokPixel: { id: '<script>', enabled: true },
      bogus: { id: 'x', enabled: true },
    };
    expect(publicTags(stored)).toEqual({ googleAnalytics: 'G-ABC123XYZ9' });
    expect(publicTags(null)).toEqual({});
    expect(storedIntegrations(stored).metaPixel).toEqual({
      id: '123456789012345',
      enabled: false,
    });
    expect(storedIntegrations(stored)).not.toHaveProperty('bogus');
  });
});
