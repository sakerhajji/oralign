"use client";

import { ArrowDown } from "lucide-react";
import Image from "next/image";
import { memo, useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { TOTAL, clamp, stepOf, steps } from "../../../_lib/case-timeline";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { SIDE_BY_SIDE, caseViewNames, patientCases, type CaseView, type PatientCase } from "../../../_lib/patient-cases";
import { BODY, H2, NOTE, QUIET_LIGHT } from "../../shared/editorial";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { sliderCopy, type T } from "./patient-home-copy";
import { useCaseScroll } from "./use-case-scroll";

const copy = {
  title: {
    fr: "De vrais patients, de vrais sourires",
    en: "Real patients, real smiles",
    ar: "مرضى حقيقيون، ابتسامات حقيقية",
  } as T,
  lead: {
    fr: "Des cas réels, avant et après un traitement par aligneurs. Aucune image générée.",
    en: "Real cases, before and after aligner treatment. No generated images.",
    ar: "حالات حقيقية قبل العلاج بالقوالب الشفافة وبعده. لا توجد أي صورة مولّدة.",
  } as T,
  chooseCase: { fr: "Choisir un cas", en: "Choose a case", ar: "اختر حالة" } as T,
  chooseView: { fr: "Choisir une vue", en: "Choose a view", ar: "اختر زاوية العرض" } as T,
  skip: { fr: "Passer les cas", en: "Skip the cases", ar: "تخطّي الحالات" } as T,
  aligners: {
    fr: (n: number) => `${n} aligneurs`,
    en: (n: number) => `${n} aligners`,
    ar: (n: number) => `${n} قالباً`,
  } as Record<Lang, (n: number) => string>,
  beforeTreatment: { fr: "avant traitement", en: "before treatment", ar: "قبل العلاج" } as T,
  afterTreatment: { fr: "après traitement", en: "after treatment", ar: "بعد العلاج" } as T,
  results: {
    fr: "Photos réelles, cadrées sur le sourire pour préserver l'anonymat des patients. Les résultats varient selon le cas, l'âge, le port des aligneurs et le suivi du praticien.",
    en: "Real photos, framed on the smile to protect the patients' anonymity. Results vary with the case, age, aligner wear and the practitioner's follow-up.",
    ar: "صور حقيقية مؤطَّرة على الابتسامة حفاظاً على خصوصية المرضى. تختلف النتائج حسب الحالة والعمر وارتداء القوالب ومتابعة الطبيب.",
  } as T,
} as const;

/** The section after this one: where "skip" goes. */
const NEXT_SECTION = "aligneurs-ou-bagues";
const COLUMN_HERE = "mx-auto w-full max-w-[1400px] px-5 sm:px-10 lg:px-12";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]";
/** A small phone with the browser bars on: everything still fits above the action bar. */
const SHORT = {
  photo: "[@media(max-height:620px)]:aspect-video",
  name: "[@media(max-height:620px)]:mt-2 [@media(max-height:620px)]:text-[1.1875rem]",
} as const;

const vars = (values: Record<string, string | number>) => values as CSSProperties;
type State = "past" | "on" | "next";
const stateOf = (i: number, on: number): State => (i < on ? "past" : i > on ? "next" : "on");

/**
 * Five patients, one photo that stays on screen while the page scrolls:
 * another view comes in sideways, the line passes from before to after,
 * and the next patient comes up over the last one (useCaseScroll, CASES
 * in showcase.css).
 *
 * A tap on a case or a view goes straight to it, "skip" goes to the next
 * section, and the line can be dragged at any time. Without motion the
 * same markup is a list of cases and views to choose from.
 */
export function DetailedCasesSection() {
  const { lang } = useShowcaseLang();
  const track = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const { view, near, show, leave } = useCaseScroll(track, stage);
  const { c: here, v: shown } = steps[view.step];
  const current = patientCases[here];
  const figures = (item: PatientCase) => `${copy.aligners[lang](item.aligners)} · ${item.duration[lang]}`;

  const onSkip = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (leave(document.getElementById(NEXT_SECTION))) e.preventDefault();
  };
  const skip = (className: string) => (
    <a href={`#${NEXT_SECTION}`} onClick={onSkip} className={`gap-2 whitespace-nowrap ${QUIET_LIGHT} ${FOCUS} ${className}`}>
      {copy.skip[lang]}
      <ArrowDown
        aria-hidden="true"
        strokeWidth={1.3}
        className="size-4 shrink-0 transition-[rotate] duration-500 ease-[var(--sc-ease)] group-data-[up=true]/stage:rotate-180"
      />
    </a>
  );

  return (
    <section
      id="avant-apres"
      data-section-tone="light"
      aria-labelledby="avant-apres-title"
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="sc-cases-wrap">
        <div className="sc-cases-title pt-16 sm:pt-24">
          <div className={COLUMN_HERE}>
            <Reveal variant="group" className="max-w-[46rem] lg:max-w-none">
              <RevealWords id="avant-apres-title" className={H2} text={copy.title[lang]} />
              <p className={`sc-fade mt-5 lg:mt-4 ${BODY}`} style={revealDelay(240)}>
                {copy.lead[lang]}
              </p>
            </Reveal>
          </div>
        </div>

        <div ref={track} className="sc-cases mt-9 sm:mt-12" style={vars({ "--units": TOTAL.toFixed(2) })}>
          <div ref={stage} data-pace={view.pace} className="sc-cases-stage group/stage">
            <div className={COLUMN_HERE}>
              {/* Phones: how far along, and the way out. */}
              <div className="sc-cases-phone pb-2 [@media(max-height:620px)]:pb-0">
                <div className="flex items-center gap-5">
                  <div role="group" aria-label={copy.chooseCase[lang]} className="flex min-w-0 flex-1 gap-1.5">
                    {patientCases.map((item, c) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.name[lang]}
                        aria-pressed={c === here}
                        onClick={() => show(stepOf(c, 0))}
                        className={`flex h-11 min-w-0 flex-1 cursor-pointer items-center ${FOCUS}`}
                      >
                        <Seen c={c} on={c === here} className="h-0.5 w-full" />
                      </button>
                    ))}
                  </div>
                  {skip("text-[0.9375rem]")}
                </div>
              </div>

              <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-[clamp(2.5rem,5vw,4.5rem)]">
                <div className="-mx-5 min-w-0 sm:mx-0 lg:col-start-2">
                  <div className="sc-cases-photos relative overflow-clip">
                    {/* Gives the place its height: a photo and its two words. */}
                    <div aria-hidden="true" className={`aspect-[16/10] w-[var(--frame)] ${SHORT.photo}`} />
                    <div aria-hidden="true" className="h-9" />
                    {patientCases.map((item, c) => (
                      <CasePhotos
                        key={item.id}
                        item={item}
                        c={c}
                        state={stateOf(c, here)}
                        shown={c === here ? shown : c < here ? item.views.length - 1 : 0}
                        ready={near}
                        // The patient after the next one is fetched on the way.
                        close={c >= here - 1 && c <= here + (shown > 0 ? 2 : 1)}
                        lang={lang}
                        onPick={(v) => show(stepOf(c, v))}
                      />
                    ))}
                  </div>

                  {/* Phones: whose smile this is, under it like a caption. */}
                  <div className="sc-cases-phone px-5 sm:px-0">
                    <div className="grid">
                      {patientCases.map((item, c) => (
                        <div key={item.id} data-state={stateOf(c, here)} className="sc-case-name [grid-area:1/1]">
                          <p className={`sc-serif mt-4 text-balance text-[1.375rem] leading-[1.25] ${SHORT.name}`}>{item.name[lang]}</p>
                          <p className="mt-1 flex justify-between text-[1rem] leading-[1.45] text-[rgba(25,25,25,0.7)]">
                            <span>{figures(item)}</span>
                            <span dir="ltr" className="tabular-nums">
                              {c + 1} / {patientCases.length}
                            </span>
                          </p>
                          {item.remark ? <p className={`mt-1 ${NOTE}`}>{item.remark[lang]}</p> : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={copy.chooseView[lang]}
                    className="sc-cases-wide mt-1 flex flex-wrap gap-x-6 px-5 sm:gap-x-9 sm:px-0"
                  >
                    {current.views.map((item, v) => {
                      const on = v === shown;
                      return (
                        <button
                          key={`${current.id}-${item.id}`}
                          type="button"
                          aria-pressed={on}
                          onClick={() => show(stepOf(here, v))}
                          className={`min-h-11 cursor-pointer text-[1rem] underline decoration-2 underline-offset-[8px] transition-colors duration-500 ${FOCUS} ${on ? "text-[var(--sc-black)] decoration-[var(--sc-sun)]" : "text-[rgba(25,25,25,0.7)] decoration-transparent hover:text-[var(--sc-black)]"}`}
                        >
                          {caseViewNames[item.id][lang]}
                        </button>
                      );
                    })}
                  </div>
                  {/* The remarks share one cell: nothing moves when the case changes. */}
                  <div className="sc-cases-wide mt-1 grid px-5 sm:px-0">
                    {patientCases.map((item, c) =>
                      item.remark ? (
                        <p
                          key={item.id}
                          className={`transition-opacity duration-500 [grid-area:1/1] motion-reduce:transition-none ${NOTE} ${c === here ? "" : "invisible opacity-0"}`}
                        >
                          {item.remark[lang]}
                        </p>
                      ) : null,
                    )}
                  </div>
                </div>

                <div className="sc-cases-wide mt-6 min-w-0 lg:col-start-1 lg:row-start-1 lg:mt-0">
                  <ul aria-label={copy.chooseCase[lang]} className="list-none border-t border-[rgba(25,25,25,0.16)]">
                    {patientCases.map((item, c) => {
                      const on = c === here;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => show(stepOf(c, 0))}
                            className={`grid w-full cursor-pointer grid-cols-[auto_1fr] items-baseline gap-x-3 py-3.5 text-start transition-colors duration-700 hover:text-[var(--sc-black)] lg:py-[clamp(0.55rem,1.7svh,1.15rem)] ${FOCUS} ${on ? "text-[var(--sc-black)]" : "text-[rgba(25,25,25,0.7)]"}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`size-2 transition-colors duration-700 ${on ? "bg-[var(--sc-sun)]" : "bg-[rgba(25,25,25,0.16)]"}`}
                            />
                            <span className="text-[1.125rem] leading-[1.35] lg:text-[1.1875rem]">{item.name[lang]}</span>
                            <span className="col-start-2 mt-0.5 text-[1rem] leading-[1.45] text-[rgba(25,25,25,0.7)]">{figures(item)}</span>
                          </button>
                          <Seen c={c} on={on} className="h-px" />
                        </li>
                      );
                    })}
                  </ul>
                  <div className="lg:mt-3">{skip("sc-cases-skip")}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`${COLUMN_HERE} pb-20 pt-6 sm:pb-28`}>
        <p className={`max-w-[46rem] ${NOTE}`}>{copy.results[lang]}</p>
      </div>
    </section>
  );
}

/** A thin line that fills as the case goes by. */
function Seen({ c, on, className }: { c: number; on: boolean; className: string }) {
  return (
    <span aria-hidden="true" data-on={on} className={`relative block bg-[rgba(25,25,25,0.14)] ${className}`}>
      <span data-seen={c} className="sc-seen absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--sc-sun)] rtl:origin-right" />
    </span>
  );
}

/**
 * The photos of one patient, side by side. Only the very first one is in
 * the server HTML; the others arrive once the section is a screen away:
 * every patient's smile, and all the views of the patient on screen and
 * of the next one.
 */
function CasePhotos({
  item,
  c,
  state,
  shown,
  ready,
  close,
  lang,
  onPick,
}: {
  item: PatientCase;
  c: number;
  state: State;
  shown: number;
  ready: boolean;
  close: boolean;
  lang: Lang;
  onPick: (v: number) => void;
}) {
  return (
    <div data-case={c} data-state={state} className="sc-case bg-[var(--sc-white)]">
      {item.views.map((view, v) => {
        const at = state === "next" ? "next" : stateOf(v, shown);
        const on = state === "on" && at === "on";
        const first = c === 0 && v === 0;
        return (
          <div
            key={view.id}
            data-frame={v}
            data-state={at}
            aria-hidden={!on}
            className="sc-frame"
            style={vars({ "--k": v - shown })}
            // The photo showing at the edge: a click brings it in.
            onClick={on ? undefined : () => onPick(v)}
          >
            <CompareFrame pair={SIDE_BY_SIDE.has(view.id)} on={on} lang={lang} name={caseViewNames[view.id][lang]}>
              {first || (ready && (v === 0 || close)) ? <Photos item={item} view={view} lang={lang} eager={!first || ready} /> : null}
            </CompareFrame>
          </div>
        );
      })}
    </div>
  );
}

/**
 * One view: its photos, the line between them, and the two words, which
 * fade with their side so that what is on screen is always the one that
 * reads. Drag the line with a mouse or a finger, or use the arrow keys;
 * the next photo takes it back. A vertical swipe still scrolls the page.
 */
function CompareFrame({
  pair,
  on,
  lang,
  name,
  children,
}: {
  pair: boolean;
  on: boolean;
  lang: Lang;
  name: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const range = useRef<HTMLInputElement | null>(null);
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null);

  const hold = (pos: number) => {
    const frame = box.current?.closest<HTMLElement>(".sc-frame");
    if (!frame) return;
    const value = clamp(pos, 0, 100);
    frame.dataset.hand = "true";
    frame.style.setProperty("--pos", value.toFixed(2));
    if (range.current) range.current.value = String(Math.round(value));
  };
  const follow = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect?.width) hold(((clientX - rect.left) / rect.width) * 100);
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const hand = on && !pair;
  // The photo has left the screen: the next time it is the page's again.
  useEffect(() => {
    if (on) return;
    const frame = box.current?.closest<HTMLElement>(".sc-frame");
    delete frame?.dataset.hand;
    frame?.style.removeProperty("--pos");
  }, [on]);

  return (
    <div dir="ltr">
      <div
        ref={box}
        onPointerDown={(e) => {
          if (!hand) return;
          drag.current = { id: e.pointerId, x: e.clientX, on: e.pointerType === "mouse" };
          if (!drag.current.on) return;
          follow(e.clientX);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          if (!d.on && Math.abs(e.clientX - d.x) > 6) {
            d.on = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (d.on) follow(e.clientX);
        }}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        className={`group relative aspect-[16/10] w-full touch-pan-y select-none overflow-clip [container-type:inline-size] ${SHORT.photo} ${hand ? "cursor-ew-resize" : on ? "" : "cursor-pointer"}`}
      >
        {children}
        {pair ? null : (
          <span aria-hidden="true" className="sc-frame-line">
            {/* From edge to edge; the handle stays whole. Both are moved by
                a transform, so the travel costs no layout. */}
            <span className="pointer-events-none absolute inset-0 [translate:calc(var(--pos)*1cqw)_0]">
              <span className="absolute inset-y-0 left-0 w-px -translate-x-1/2 bg-[var(--sc-white)]" />
            </span>
            <span className="pointer-events-none absolute -left-5.5 top-1/2 -mt-5.5 grid size-11 place-items-center rounded-full bg-[var(--sc-white)] text-[var(--sc-black)] shadow-[0_10px_30px_-6px_rgba(25,25,25,0.45)] [translate:clamp(2.25rem,calc(var(--pos)*1cqw),calc(100cqw_-_2.25rem))_0] group-has-[:focus-visible]:outline-2 group-has-[:focus-visible]:outline-offset-3 group-has-[:focus-visible]:outline-[var(--sc-sun)]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5" />
              </svg>
            </span>
          </span>
        )}
        {hand ? (
          <input
            ref={range}
            type="range"
            min={0}
            max={100}
            step={1}
            defaultValue={50}
            onChange={(e) => hold(Number(e.target.value))}
            aria-label={sliderCopy.label[lang]}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
          />
        ) : null}
      </div>
      <div className="flex h-9 items-end justify-between gap-3 px-5 text-[1rem] leading-6 sm:px-0">
        <span dir="auto" className={pair ? "" : "[opacity:calc(0.38_+_0.62*min(1,var(--pos)/20))]"}>
          {sliderCopy.before[lang]}
        </span>
        <span dir="auto" className="sc-cases-phone text-[rgba(25,25,25,0.7)]">
          {name}
        </span>
        <span dir="auto" className="[opacity:calc(0.38_+_0.62*min(1,(100_-_var(--pos))/20))]">
          {sliderCopy.after[lang]}
        </span>
      </div>
    </div>
  );
}

const WIDE = "(min-width: 1440px) 720px, (min-width: 1024px) 50vw, 100vw";
const HALF = "(min-width: 1440px) 360px, (min-width: 1024px) 25vw, 50vw";
const BEFORE_SIDE = "[clip-path:inset(0_calc((100_-_var(--pos))*1%)_0_0)]";
const AFTER_SIDE = "[clip-path:inset(0_0_0_calc(var(--pos)*1%))]";

/**
 * "Before" over "after", uncovered by the line. Two photos that cannot be
 * laid one over the other (the head turned) stand next to each other, and
 * "after" opens in its own half.
 * `eager`: a lazy photo still covered by the line counts as out of sight,
 * and the browser would fetch it too late.
 */
const Photos = memo(function Photos({ item, view, lang, eager }: { item: PatientCase; view: CaseView; lang: Lang; eager: boolean }) {
  const name = caseViewNames[view.id][lang];
  const pair = SIDE_BY_SIDE.has(view.id);
  const photo = (src: string, alt: string, className: string) => (
    <div className={`overflow-clip bg-[var(--sc-grey)] ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={pair ? HALF : WIDE}
        quality={85}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        className="pointer-events-none object-cover"
      />
    </div>
  );
  const before = `${name}, ${copy.beforeTreatment[lang]} : ${item.name[lang]}`;
  const after = `${name}, ${copy.afterTreatment[lang]} : ${copy.aligners[lang](item.aligners)}, ${item.duration[lang]}`;
  if (pair) {
    return (
      <div className="grid h-full grid-cols-2 gap-1">
        {photo(view.before, before, "relative")}
        {photo(view.after, after, `relative ${AFTER_SIDE}`)}
      </div>
    );
  }
  return (
    <>
      {photo(view.after, after, `absolute inset-0 ${AFTER_SIDE}`)}
      {photo(view.before, before, `absolute inset-0 ${BEFORE_SIDE}`)}
    </>
  );
});
