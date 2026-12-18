import { summarizeIprContacts } from '../../treatment-plans/ipr/ipr-steps.summary';
import {
  iprChartRows,
  renderIprChart,
  type IprChartLabels,
} from './order-sheet-ipr-chart';

const row = (
  fromTooth: number,
  toTooth: number,
  value: string,
  step: number | null,
  note: string | null = null,
) => ({ fromTooth, toTooth, value, step, note });

const LABELS: IprChartLabels = {
  upperArch: 'Maxillaire',
  lowerArch: 'Mandibule',
  archTotal: 'IPR total',
  none: 'Aucun IPR',
  step: 'Étape',
  noStep: 'Sans étape',
  totalRow: 'Total',
  contact: 'Contact IPR',
  stepLegend: 'IPR prévu à cette étape (aligneur n° {n})',
  reduction: 'Total du contact, en mm',
};

const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

describe('iprChartRows', () => {
  it('steps go outward from the teeth: ascending, the step-less rows last', () => {
    const contacts = summarizeIprContacts([
      row(11, 21, '0.4', 12),
      row(13, 14, '0.4', 4),
      row(12, 11, '0.1', null),
      row(22, 23, '0.25', 4),
    ]);
    expect(iprChartRows(contacts, 'fr').map((r) => r.step)).toEqual([
      4,
      12,
      null,
    ]);
  });

  it('two rows of one contact at one step add up', () => {
    const contacts = summarizeIprContacts([
      row(12, 11, '0.1', 12),
      row(11, 12, '0.2', 12),
    ]);
    const [line] = iprChartRows(contacts, 'fr');
    expect([...line.values.values()]).toEqual(['0,3']);
  });

  it('a legacy amount that is not a number is printed as typed', () => {
    const contacts = summarizeIprContacts([
      row(12, 11, 'a peu près 0.2', null),
    ]);
    const [line] = iprChartRows(contacts, 'en');
    expect([...line.values.values()]).toEqual(['a peu près 0.2']);
  });
});

describe('renderIprChart', () => {
  const render = (
    entries: ReturnType<typeof row>[],
    lang: 'fr' | 'en' = 'fr',
  ) => renderIprChart({ entries, lang, labels: LABELS, teeth: null, esc });

  it('nothing without IPR', () => {
    expect(render([])).toBe('');
  });

  /** Vertical position of a text of the figure. */
  const yOf = (svg: string, text: string) =>
    Number(new RegExp(`y="([\\d.]+)"[^>]*>${text}</text>`).exec(svg)?.[1]);

  it('upper arch: the last step on top, TOTAL next to the teeth', () => {
    const html = render([row(13, 14, '0.4', 4), row(11, 21, '0.4', 12)]);
    const upper = html.slice(0, html.indexOf('Mandibule'));
    expect(yOf(upper, 'ÉTAPE 12')).toBeLessThan(yOf(upper, 'ÉTAPE 4'));
    expect(yOf(upper, 'ÉTAPE 4')).toBeLessThan(yOf(upper, 'TOTAL'));
    expect(yOf(upper, 'TOTAL')).toBeLessThan(yOf(upper, '11'));
  });

  it('lower arch: TOTAL next to the teeth, then the steps going down', () => {
    const html = render([row(32, 33, '0.5', 4), row(34, 35, '0.4', 10)]);
    const lower = html.slice(html.indexOf('Mandibule'));
    expect(yOf(lower, '31')).toBeLessThan(yOf(lower, 'TOTAL'));
    expect(yOf(lower, 'TOTAL')).toBeLessThan(yOf(lower, 'ÉTAPE 4'));
    expect(yOf(lower, 'ÉTAPE 4')).toBeLessThan(yOf(lower, 'ÉTAPE 10'));
  });

  it('arch totals, and « no IPR » on an arch without any contact', () => {
    const html = render([row(13, 14, '0.4', 4), row(22, 23, '0.25', 4)]);
    expect(html).toContain('IPR total <b>0,65&nbsp;mm</b>');
    expect(html).toContain('Aucun IPR');
    // The lower arch is not drawn at all.
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it('a pill per contact with its total, a bar between its teeth', () => {
    const html = render([row(13, 14, '0.2', 4), row(14, 13, '0.2', 9)]);
    expect(html).toContain('class="ic-pill-text">0,4</text>');
    expect(html.match(/class="ic-bar"/g)).toHaveLength(1);
  });

  it('the legend shows the first step of the plan', () => {
    const html = render([row(13, 14, '0.2', 7), row(11, 21, '0.2', 3)]);
    expect(html).toContain('IPR prévu à cette étape (aligneur n° 3)');
  });

  it('step-less rows get their own line', () => {
    const html = render([row(13, 14, '0.2', null)]);
    expect(html).toContain('SANS ÉTAPE');
    expect(html).toContain('ic-step legacy');
  });

  it('English amounts use a decimal point', () => {
    expect(render([row(13, 14, '0.25', 2)], 'en')).toContain('>0.25</text>');
  });
});
