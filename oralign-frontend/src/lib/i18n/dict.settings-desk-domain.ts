import type { Lang } from './dict';

type T = Record<Lang, string>;

/**
 * Account settings: billing settings form (Oralign gift card, inactivity rule card, loading states), account tabs, country/city picker —
 * spread into dict (`...settingsDeskDomainDict`) by the main dictionary.
 * Same leaf shape as dict.ts: every leaf is `{ en, fr } as T`.
 */
export const settingsDeskDomainDict = {
  settingsDesk: {
    // account-nav-tabs.tsx — the <nav> holding the Profile / Clinic / Billing links
    tabs: {
      ariaLabel: { en: 'Account sections', fr: 'Sections du compte' } as T,
      // The former « Facturation » tab (owner request 2026-12-15).
      configuration: { en: 'Configuration', fr: 'Configuration' } as T,
      marketing: { en: 'Marketing', fr: 'Marketing' } as T,
    },

    // company-billing-settings-form.tsx — the page title under the Configuration tab
    configuration: {
      title: { en: 'Configuration', fr: 'Configuration' } as T,
    },

    // marketing-settings-form.tsx — Paramètres → Marketing
    marketing: {
      title: { en: 'Marketing', fr: 'Marketing' } as T,
      subtitle: {
        en: 'Measurement and advertising tags loaded on the showcase website only. They never run in the app, on the sign-in pages, on patient links or on the QR page.',
        fr: 'Balises de mesure et de publicité chargées sur le site vitrine uniquement. Elles ne tournent jamais dans l’application, sur les pages de connexion, sur les liens patients ni sur la page QR.',
      } as T,
      adminsOnly: {
        en: 'Only administrators can change the marketing settings.',
        fr: 'Seuls les administrateurs peuvent modifier les paramètres marketing.',
      } as T,
      loadFailedTitle: {
        en: 'The marketing settings could not be loaded',
        fr: 'Impossible de charger les paramètres marketing',
      } as T,
      loadFailedBody: { en: 'Check your connection, then try again.', fr: 'Vérifiez votre connexion, puis réessayez.' } as T,
      retry: { en: 'Try again', fr: 'Réessayer' } as T,
      consentTitle: { en: 'Cookie consent', fr: 'Consentement aux cookies' } as T,
      consentLabel: {
        en: 'Ask visitors before loading the tags',
        fr: 'Demander l’accord des visiteurs avant de charger les balises',
      } as T,
      consentHelp: {
        en: 'Recommended. A banner offers « Accept » and « Reject all »; nothing loads before « Accept ». The choice is kept 6 months, and a « Cookies » link in the footer lets visitors change it.',
        fr: 'Recommandé. Une bannière propose « Accepter » et « Tout refuser » ; rien ne se charge avant « Accepter ». Le choix est gardé 6 mois et un lien « Cookies » en bas de page permet de le changer.',
      } as T,
      consentOffWarning: {
        en: 'Without the banner, the tags load for every visitor as soon as the page opens. Check that your privacy policy allows it.',
        fr: 'Sans la bannière, les balises se chargent pour chaque visiteur dès l’ouverture de la page. Vérifiez que votre politique de confidentialité le permet.',
      } as T,
      privacyReminder: {
        en: 'Name the tools you turn on in the privacy policy page.',
        fr: 'Citez les outils que vous activez dans la page Politique de confidentialité.',
      } as T,
      groups: {
        google: { en: 'Google', fr: 'Google' } as T,
        social: { en: 'Social networks', fr: 'Réseaux sociaux' } as T,
        other: { en: 'ChatGPT and Bing ads', fr: 'Publicité ChatGPT et Bing' } as T,
        audience: { en: 'Visitor behaviour', fr: 'Comportement des visiteurs' } as T,
      },
      activeCount: { en: '{count} on', fr: '{count} actif(s)' } as T,
      on: { en: 'On', fr: 'Actif' } as T,
      idLabel: { en: '{name} ID', fr: 'ID {name}' } as T,
      invalidId: { en: 'Unexpected format. Example: {example}', fr: 'Format inattendu. Exemple : {example}' } as T,
      missingId: { en: 'Enter the ID before turning it on.', fr: 'Saisissez l’ID avant d’activer.' } as T,
      providers: {
        googleTagManager: {
          name: { en: 'Google Tag Manager', fr: 'Google Tag Manager' } as T,
          help: {
            en: 'Container ID GTM-…, tagmanager.google.com. Tags added inside GTM load with it.',
            fr: 'ID du conteneur GTM-…, tagmanager.google.com. Les balises ajoutées dans GTM se chargent avec lui.',
          } as T,
        },
        googleAnalytics: {
          name: { en: 'Google Analytics 4', fr: 'Google Analytics 4' } as T,
          help: {
            en: 'Measurement ID G-…, Admin → Data streams.',
            fr: 'ID de mesure G-…, Administration → Flux de données.',
          } as T,
        },
        googleAds: {
          name: { en: 'Google Ads', fr: 'Google Ads' } as T,
          help: {
            en: 'Conversion ID AW-…, Goals → Conversions → Google tag.',
            fr: 'ID de conversion AW-…, Objectifs → Conversions → Balise Google.',
          } as T,
        },
        metaPixel: {
          name: { en: 'Meta Pixel (Facebook, Instagram)', fr: 'Meta Pixel (Facebook, Instagram)' } as T,
          help: {
            en: 'Pixel ID (digits only), Events Manager → Data sources.',
            fr: 'ID du pixel (chiffres seulement), Gestionnaire d’événements → Sources de données.',
          } as T,
        },
        tiktokPixel: {
          name: { en: 'TikTok Pixel', fr: 'TikTok Pixel' } as T,
          help: {
            en: 'Pixel code, TikTok Ads Manager → Tools → Events.',
            fr: 'Code du pixel, TikTok Ads Manager → Outils → Événements.',
          } as T,
        },
        openaiPixel: {
          name: { en: 'ChatGPT Ads (OpenAI pixel)', fr: 'ChatGPT Ads (pixel OpenAI)' } as T,
          help: {
            en: 'Pixel ID, OpenAI Ads Manager → Conversions. Records page views; conversion events can be added later.',
            fr: 'Pixel ID, Ads Manager d’OpenAI → Conversions. Mesure les pages vues ; les événements de conversion pourront être ajoutés ensuite.',
          } as T,
        },
        linkedinInsight: {
          name: { en: 'LinkedIn Insight Tag', fr: 'LinkedIn Insight Tag' } as T,
          help: {
            en: 'Partner ID (digits), Campaign Manager → Data → Insight Tag.',
            fr: 'Partner ID (chiffres), Campaign Manager → Données → Insight Tag.',
          } as T,
        },
        microsoftAds: {
          name: { en: 'Microsoft Ads (Bing) UET', fr: 'Microsoft Ads (Bing) UET' } as T,
          help: { en: 'UET tag ID (digits), Tools → UET tag.', fr: 'ID de balise UET (chiffres), Outils → Balise UET.' } as T,
        },
        microsoftClarity: {
          name: { en: 'Microsoft Clarity', fr: 'Microsoft Clarity' } as T,
          help: {
            en: 'Project ID, Settings → Overview. Heatmaps and session recordings.',
            fr: 'ID du projet, Paramètres → Vue d’ensemble. Cartes de chaleur et enregistrements de sessions.',
          } as T,
        },
        snapchatPixel: {
          name: { en: 'Snapchat Pixel', fr: 'Snapchat Pixel' } as T,
          help: { en: 'Pixel ID (xxxxxxxx-xxxx-…), Events Manager.', fr: 'ID du pixel (xxxxxxxx-xxxx-…), Events Manager.' } as T,
        },
        pinterestTag: {
          name: { en: 'Pinterest Tag', fr: 'Pinterest Tag' } as T,
          help: { en: 'Tag ID (digits), Ads → Conversions.', fr: 'ID de balise (chiffres), Annonces → Conversions.' } as T,
        },
        xPixel: {
          name: { en: 'X (Twitter) Pixel', fr: 'Pixel X (Twitter)' } as T,
          help: { en: 'Pixel ID, Ads → Tools → Events manager.', fr: 'ID du pixel, Ads → Outils → Gestionnaire d’événements.' } as T,
        },
        hotjar: {
          name: { en: 'Hotjar', fr: 'Hotjar' } as T,
          help: { en: 'Site ID (digits), Sites & Organizations.', fr: 'Site ID (chiffres), Sites & Organizations.' } as T,
        },
        cloudflareAnalytics: {
          name: { en: 'Cloudflare Web Analytics', fr: 'Cloudflare Web Analytics' } as T,
          help: {
            en: 'Site token (32 characters), Analytics → Web Analytics. No cookies.',
            fr: 'Jeton du site (32 caractères), Analytics → Web Analytics. Sans cookies.',
          } as T,
        },
      },
      fixErrors: { en: 'Fix the fields in red to save.', fr: 'Corrigez les champs en rouge pour enregistrer.' } as T,
      unsavedChanges: { en: 'Unsaved changes', fr: 'Modifications non enregistrées' } as T,
      save: { en: 'Save', fr: 'Enregistrer' } as T,
      saved: { en: 'Marketing settings saved', fr: 'Paramètres marketing enregistrés' } as T,
      lastSaved: { en: 'Last saved {date}', fr: 'Dernier enregistrement : {date}' } as T,
    },

    // ui/country-city-picker.tsx + ui/searchable-combobox.tsx
    picker: {
      country: { en: 'Country', fr: 'Pays' } as T,
      city: { en: 'City', fr: 'Ville' } as T,
      loading: { en: 'Loading the list…', fr: 'Chargement de la liste…' } as T,
      loadFailed: {
        en: 'The list could not be loaded. Close and reopen to try again.',
        fr: 'Impossible de charger la liste. Fermez puis rouvrez pour réessayer.',
      } as T,
      citiesHint: {
        en: '{count} cities — narrow with search',
        fr: '{count} villes — affinez avec la recherche',
      } as T,
    },

    // company-billing-settings-form.tsx — loading, errors, number drafts, save bar
    billing: {
      loadFailedTitle: {
        en: 'The billing settings could not be loaded',
        fr: 'Impossible de charger les paramètres de facturation',
      } as T,
      loadFailedBody: {
        en: 'Check your connection, then try again.',
        fr: 'Vérifiez votre connexion, puis réessayez.',
      } as T,
      retry: { en: 'Try again', fr: 'Réessayer' } as T,
      invalidAmount: {
        en: 'Enter an amount of 0 or more (up to 3 decimals).',
        fr: 'Saisissez un montant supérieur ou égal à 0 (3 décimales au plus).',
      } as T,
      // The tariffs and the stamp: the backend caps them at MAX_PRICE_HT
      // ({max} = 1 000 000, lib/billing/billing-settings-rules.ts).
      invalidPrice: {
        en: 'Enter an amount from 0 to {max} (up to 3 decimals).',
        fr: 'Saisissez un montant de 0 à {max} (3 décimales au plus).',
      } as T,
      invalidRate: {
        en: 'Enter a rate between 0 and 100.',
        fr: 'Saisissez un taux compris entre 0 et 100.',
      } as T,
      invalidWithholdingRate: {
        en: 'Enter a rate between 0 and 99.99 (up to 2 decimals).',
        fr: 'Saisissez un taux compris entre 0 et 99,99 (2 décimales au plus).',
      } as T,
      invalidNextNumber: {
        en: 'Enter a whole number of 1 or more.',
        fr: 'Saisissez un nombre entier supérieur ou égal à 1.',
      } as T,
      invalidMonths: {
        en: 'Enter a whole number of months from 1 to 24.',
        fr: 'Saisissez un nombre entier de mois entre 1 et 24.',
      } as T,
      fixErrors: {
        en: 'Fix the highlighted fields to save.',
        fr: 'Corrigez les champs signalés pour enregistrer.',
      } as T,
      unsavedChanges: {
        en: 'Unsaved changes',
        fr: 'Modifications non enregistrées',
      } as T,
    },

    // inactivity-rule-card.tsx + draft-reminder-card.tsx — the disclosure that holds a rule's effects
    ruleDetails: { en: 'How the rule applies', fr: 'Comment la règle s’applique' } as T,

    // inactivity-rule-card.tsx — the doctor inactivity rule (spec §5), saved with the form
    inactivity: {
      title: { en: 'Practitioner inactivity', fr: 'Inactivité des praticiens' } as T,
      statusOn: { en: 'On', fr: 'Activée' } as T,
      statusOff: { en: 'Off', fr: 'Désactivée' } as T,
      description: {
        en: 'A practitioner who submits no order during the chosen period is deactivated automatically, after two warnings by e-mail and in the app (30 days, then 7 days before).',
        fr: 'Un praticien qui ne soumet aucune commande pendant la période choisie est désactivé automatiquement, après deux avertissements par e-mail et dans l’application (30 jours puis 7 jours avant).',
      } as T,
      effects: {
        en: 'Once deactivated, they keep access to their account, payments and ongoing treatments, but can no longer create or submit orders and no longer appear in the public directory. Nothing is deleted, and an admin can reactivate them at any time.',
        fr: 'Désactivé, il garde l’accès à son compte, à ses paiements et à ses traitements en cours, mais ne peut plus créer ni soumettre de commande et n’apparaît plus dans l’annuaire public. Rien n’est supprimé, et un administrateur peut le réactiver à tout moment.',
      } as T,
      switchLabel: {
        en: 'Apply the inactivity rule',
        fr: 'Appliquer la règle d’inactivité',
      } as T,
      monthsLabel: {
        en: 'Period without an order (months)',
        fr: 'Période sans commande (mois)',
      } as T,
      monthsHelp: {
        en: 'Calendar months since the last submitted order (or the account approval). 1 to 24.',
        fr: 'Mois calendaires depuis la dernière commande soumise (ou l’approbation du compte). De 1 à 24.',
      } as T,
      firstRunNote: {
        en: 'When you turn it on, nobody is deactivated straight away: practitioners already past the period get the 30-day warning first.',
        fr: 'À l’activation, personne n’est désactivé d’emblée : les praticiens déjà au-delà de la période reçoivent d’abord l’avertissement à 30 jours.',
      } as T,
    },

    // draft-reminder-card.tsx — draft reminders to practitioners, saved with the form
    draftReminders: {
      title: { en: 'Draft reminders', fr: 'Rappels de brouillons' } as T,
      statusOn: { en: 'On', fr: 'Activés' } as T,
      statusOff: { en: 'Off', fr: 'Désactivés' } as T,
      description: {
        en: 'A practitioner whose draft order has not changed for 3 days gets a reminder by e-mail and in the app, with a link to pick it up. A second and last one follows after 7 days: never more than 2 per draft.',
        fr: 'Un praticien dont un brouillon de commande n’a pas été modifié depuis 3 jours reçoit un rappel par e-mail et dans l’application, avec un lien pour le reprendre. Un second et dernier rappel suit après 7 jours : jamais plus de 2 par brouillon.',
      } as T,
      effects: {
        en: 'Reminders stop as soon as the draft is submitted or deleted, and never reach a deactivated, blocked or unapproved practitioner. An edit restarts the count of days, not the number of reminders. A draft untouched for more than 30 days is no longer reminded.',
        fr: 'Les rappels s’arrêtent dès que le brouillon est soumis ou supprimé, et ne visent jamais un praticien désactivé, bloqué ou non approuvé. Une modification relance le décompte des jours, pas le nombre de rappels. Un brouillon intact depuis plus de 30 jours n’est plus rappelé.',
      } as T,
      switchLabel: {
        en: 'Send draft reminders',
        fr: 'Envoyer les rappels de brouillons',
      } as T,
      help: {
        en: 'Checked every hour. Turning it off stops the reminders not sent yet.',
        fr: 'Vérifié toutes les heures. La désactivation arrête les rappels pas encore envoyés.',
      } as T,
    },

    // welcome-gift-settings-card.tsx — the instant on/off at the top of the billing form
    gift: {
      title: { en: 'Oralign gift', fr: 'Cadeau Oralign' } as T,
      statusOn: { en: 'On', fr: 'Activé' } as T,
      statusOff: { en: 'Off', fr: 'Désactivé' } as T,
      description: {
        en: 'One practitioner, one gift: the treatment fee and the CBCT supplement of their next submitted case are offered.',
        fr: 'Un praticien, un cadeau : les honoraires de traitement et le supplément CBCT de son prochain cas soumis sont offerts.',
      } as T,
      offNote: {
        en: 'Turning it off stops new gifts. Gifts already applied to a case are kept.',
        fr: 'Désactiver arrête les nouveaux cadeaux. Les cadeaux déjà appliqués à un cas sont conservés.',
      } as T,
      switchLabel: { en: 'Offer the Oralign gift', fr: 'Offrir le cadeau Oralign' } as T,
      // Under the switch: it saves on its own, unlike the form below.
      instantHint: { en: 'Saves instantly', fr: 'Enregistré immédiatement' } as T,
      manageDoctors: {
        en: 'To change it for one practitioner: Users → practitioner profile → Oralign gift.',
        fr: 'Pour un praticien précis : Utilisateurs → fiche praticien → Cadeau Oralign.',
      } as T,
      openUsers: { en: 'Open Users', fr: 'Ouvrir Utilisateurs' } as T,
      needsSettings: {
        en: 'Save the company information below once to enable this switch.',
        fr: 'Enregistrez une première fois les informations de la société ci-dessous pour activer cet interrupteur.',
      } as T,
      saving: { en: 'Saving…', fr: 'Enregistrement…' } as T,
      savedOn: { en: 'Oralign gift turned on', fr: 'Cadeau Oralign activé' } as T,
      savedOff: { en: 'Oralign gift turned off', fr: 'Cadeau Oralign désactivé' } as T,
    },
  },
};
