"use client";

import { MapPin, UserPlus } from "lucide-react";
import { partnerPractitionerCount } from "../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../_lib/i18n/lang-context";
import { cityCount, type Network } from "../../_lib/network";
import { proHero } from "../practitioner-landing/pro-copy";
import { StickyCta } from "./sticky-cta";
import { useNetwork } from "./use-network";

const FIND = { fr: "Trouver un praticien", en: "Find a practitioner", ar: "ابحث عن طبيب" } as const;
const IN = { fr: "dans", en: "in", ar: "في" } as const;

/** The patient pages: to the map, with the live size of the network. */
export function PatientStickyCta({ network: initial }: { network: Network | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const network = useNetwork(initial);
  const hint = network
    ? `${partnerPractitionerCount(network.total, lang)} ${IN[lang]} ${cityCount(network.cities.length, lang)}`
    : undefined;
  return <StickyCta href={l("/trouver-un-praticien")} title={FIND[lang]} hint={hint} icon={MapPin} />;
}

/** The practitioners page: to the sign-up, with the welcome gift. */
export function ProStickyCta() {
  const { lang } = useShowcaseLang();
  return <StickyCta href="/signup" title={proHero.ctaJoin[lang]} hint={proHero.gift[lang]} icon={UserPlus} />;
}
