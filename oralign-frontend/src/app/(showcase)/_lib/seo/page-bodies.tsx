import type { Lang } from "../i18n/dict";
import type { MarketingPageKey } from "./routes";
import {
  JsonLd,
  breadcrumbLd,
  dentistServiceLd,
  faqLd,
  pageFaqLd,
  patientFaqLd,
  practitionerListLd,
  procedureLd,
} from "./jsonld";
import { getLegalCompany } from "../legal-info";
import { getPublicPractitioners } from "../practitioners";
import { groupByCity } from "../practitioner-url";
import { CasesSection } from "../../_components/patient/decouvrir/cases-section";
import { CitiesSection } from "../../_components/patient/decouvrir/cities-section";
import { DetailedCasesSection } from "../../_components/patient/decouvrir/detailed-cases-section";
import { OralignHeroSection } from "../../_components/patient/decouvrir/hero-section";
import { SmileConsultationCtaSection } from "../../_components/patient/decouvrir/smile-consultation-cta-section";
import { StoriesSection } from "../../_components/patient/decouvrir/stories-section";
import { PageQuestions, ReadNext } from "../../_components/shared/page-questions";
import { PatientStickyCta } from "../../_components/shared/page-sticky-cta";
import {
  AlignerSection,
  BracesVsAlignersSection,
  PatientFaqSection,
  RulesSection,
  SeriesSection,
  StepsSection,
} from "../../_components/patient/decouvrir/patient-home-sections";
import { dialablePhone } from "../contact-card";
import { summarizeNetwork } from "../network";
import { PAGE_FAQ } from "../page-faq";
import { getStories } from "../stories";
import {
  CommunauteCta,
  PartagerSection,
  TemoignagesSection,
} from "../../_components/patient/communaute-sections";
import { PractitionerFinder } from "../../_components/practitioner-finder";
import { CityStrip } from "../../_components/city-links";
import { PrixPage } from "../../_components/patient/prix-sections";
import { ComparatifPage } from "../../_components/patient/comparatif-sections";
import { AdosPage } from "../../_components/patient/ados-sections";
import { PractitionerLanding } from "../../_components/practitioner-landing/practitioner-landing";
import { GuidePage } from "../../guide/_components/guide-page";
import { LegalDocView } from "../../_components/legal/legal-doc-view";

/**
 * Single source of truth for what each marketing page RENDERS. The French
 * pages (/, /prix, …) and the localized /en + /ar variants all
 * mount this server component, so the three language versions of a page
 * can never drift apart structurally — only the language differs.
 *
 * Page-scoped JSON-LD ships from here too (inline, server-rendered):
 * a BreadcrumbList everywhere, MedicalProcedure on the home page, the B2B
 * Service schema on the practitioners landing, and a FAQPage wherever a
 * FAQ is visible (home, guide, price, comparison, teenagers).
 */
export async function MarketingPageBody({
  page,
  lang,
}: {
  page: MarketingPageKey;
  lang: Lang;
}) {
  return (
    <>
      <JsonLd data={breadcrumbLd(page, lang)} />
      {page === "home" && <JsonLd data={procedureLd(lang)} />}
      {page === "home" && <JsonLd data={patientFaqLd(lang)} />}
      {/* FAQPage lives on the guide pages: that's where the FaqSection the
          markup describes is actually visible (Google requirement). */}
      {page === "guide" && <JsonLd data={faqLd(lang)} />}
      {PAGE_FAQ[page] && <JsonLd data={pageFaqLd(PAGE_FAQ[page], lang)} />}
      {page === "practitioners" && <JsonLd data={dentistServiceLd(lang)} />}
      {await pageSections(page, lang)}
    </>
  );
}

/** The directory in figures; null when it is empty or out of reach. */
async function readNetwork() {
  return summarizeNetwork((await getPublicPractitioners()).data);
}

async function pageSections(page: MarketingPageKey, lang: Lang) {
  switch (page) {
    case "home": {
      const [network, stories] = await Promise.all([readNetwork(), getStories()]);
      return (
        <>
          <OralignHeroSection />
          <AlignerSection />
          <DetailedCasesSection />
          <BracesVsAlignersSection />
          <SeriesSection />
          <StepsSection />
          <RulesSection />
          <CasesSection />
          <StoriesSection stories={stories} />
          <PatientFaqSection />
          <CitiesSection network={network} />
          <SmileConsultationCtaSection />
          <PatientStickyCta network={network} />
        </>
      );
    }
    case "finder": {
      // Server-read directory → every practice is in the crawlable HTML,
      // and described as a list of entities (ItemList of the profiles).
      // The city strip under it is the crawl path to the city landing
      // pages (the finder's city filter is client state, not a URL).
      const initial = await getPublicPractitioners();
      return (
        <>
          <JsonLd data={practitionerListLd(initial.data, lang)} />
          <PractitionerFinder initial={initial} />
          <CityStrip groups={groupByCity(initial.data)} lang={lang} />
        </>
      );
    }
    case "guide":
      return (
        <>
          <GuidePage />
          <ReadNext page="guide" lang={lang} />
        </>
      );
    case "community":
      return (
        <>
          <PartagerSection />
          <TemoignagesSection />
          <CommunauteCta />
        </>
      );
    case "practitioners": {
      // WhatsApp number = the company phone of the billing settings (the
      // same source as the contact page and the /qr card), never hardcoded.
      const phone = (await getLegalCompany()).phone?.trim();
      const whatsapp = phone ? dialablePhone(phone).replace(/^\+/, "") : null;
      return <PractitionerLanding whatsapp={whatsapp || null} network={await readNetwork()} />;
    }
    case "pricing":
      return (
        <>
          <PrixPage questions={<PageQuestions page="pricing" lang={lang} />} />
          <ReadNext page="pricing" lang={lang} />
          <PatientStickyCta network={await readNetwork()} />
        </>
      );
    case "comparison":
      return (
        <>
          <ComparatifPage questions={<PageQuestions page="comparison" lang={lang} />} />
          <ReadNext page="comparison" lang={lang} />
          <PatientStickyCta network={await readNetwork()} />
        </>
      );
    case "teens":
      return (
        <>
          <AdosPage questions={<PageQuestions page="teens" lang={lang} />} />
          <ReadNext page="teens" lang={lang} />
          <PatientStickyCta network={await readNetwork()} />
        </>
      );
    case "about":
      return <LegalDocView docKey="about" company={await getLegalCompany()} />;
    case "contact":
      return <LegalDocView docKey="contact" company={await getLegalCompany()} />;
  }
}
