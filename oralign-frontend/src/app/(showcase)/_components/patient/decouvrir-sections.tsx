"use client";

import { ShowcaseSection } from "../showcase-section";
import { OralignHeroSection } from "./decouvrir/hero-section";
import { PrecisionSection } from "./decouvrir/precision-section";
import { SmileConsultationCtaSection } from "./decouvrir/smile-consultation-cta-section";
import { SmileFreedomSection } from "./decouvrir/smile-freedom-section";
import { WearAlignersSection } from "./decouvrir/wear-aligners-section";
import { WearAlignersVideoSection } from "./decouvrir/wear-aligners-video-section";

export {
  OralignHeroSection,
  PrecisionSection,
  SmileConsultationCtaSection,
  SmileFreedomSection,
  WearAlignersSection,
  WearAlignersVideoSection,
};

export function OralignPrimeSection() {
  return (
    <ShowcaseSection
      id="oralign-prime"
      titleKey="oralignPrime"
      tone="tinted"
      flip
      fullScreen
    />
  );
}

export function ParcoursSection() {
  return <ShowcaseSection id="parcours" titleKey="howItWorks" fullScreen />;
}

export function PraticiensSection() {
  return (
    <ShowcaseSection
      id="praticiens"
      titleKey="findPractitioner"
      tone="tinted"
      flip
      fullScreen
    />
  );
}
