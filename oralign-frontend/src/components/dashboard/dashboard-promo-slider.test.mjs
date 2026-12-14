// Run: node --test src/components/dashboard/dashboard-promo-slider.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The dashboard slider's copy: the owner's « Monitoring à mi-traitement »
// card word for word (2026-12-14), every key in both languages.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { commerceDomainDict } from '../../lib/i18n/dict.commerce-domain.ts';

const promo = commerceDomainDict.dashboardPromo;

describe('dashboard promo slider copy', () => {
  it('keeps the owner’s monitoring card word for word', () => {
    const m = promo.monitoring;
    assert.equal(m.packs.fr, 'Modéré · Avancé · Intégral');
    assert.equal(m.title.fr, 'Monitoring à mi-traitement');
    assert.equal(m.step1.fr, 'Nous livrons la première moitié du traitement.');
    assert.equal(m.step2.fr, 'À mi-parcours, vous nous envoyez un scan.');
    assert.equal(m.step3.fr, 'Notre orthodontiste valide l’évolution, puis nous fabriquons la suite.');
    assert.equal(
      m.outro.fr,
      'Vous gardez le contrôle de votre cas et vous sécurisez la réussite du traitement.',
    );
  });

  it('has every key in English and French', () => {
    const leaves = [];
    const walk = (node, path) => {
      if (node && typeof node === 'object' && 'fr' in node) return leaves.push([path, node]);
      for (const [key, child] of Object.entries(node)) walk(child, `${path}.${key}`);
    };
    walk(promo, 'dashboardPromo');
    assert.ok(leaves.length >= 15);
    for (const [path, leaf] of leaves) {
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], path);
      assert.ok(leaf.fr.trim() && leaf.en.trim(), path);
    }
  });

  it('numbers the slides with both placeholders', () => {
    for (const lang of ['en', 'fr']) {
      assert.match(promo.slideOf[lang], /\{n\}.*\{total\}/);
      assert.match(promo.goTo[lang], /\{n\}/);
    }
  });
});
