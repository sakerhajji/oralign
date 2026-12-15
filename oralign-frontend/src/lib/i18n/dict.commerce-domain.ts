import type { Lang } from './dict';

type T = Record<Lang, string>;

/** Quote/fee dialogs, zip dialog, new-order page, my-payments, users admin — spread into dict. */
export const commerceDomainDict = {
  // ─── Searchable pack picker (components/billing/pack-picker.tsx) ──
  // Shared by the quote "attach pack" card and the invoice editor.
  packPicker: {
    placeholder: { en: 'Choose a pack and an arcade mode…', fr: 'Choisir un pack et un mode d’arcade…' } as T,
    loading: { en: 'Loading packs…', fr: 'Chargement des packs…' } as T,
    searchPlaceholder: {
      en: 'Search by name, arcade or price…',
      fr: 'Rechercher : nom, arcade, prix…',
    } as T,
    clearSearch: { en: 'Clear search', fr: 'Effacer la recherche' } as T,
    listLabel: { en: 'Pack catalogue', fr: 'Catalogue des packs' } as T,
    resultCount: { en: 'Options: {count}', fr: 'Options : {count}' } as T,
    navigate: { en: 'navigate', fr: 'naviguer' } as T,
    choose: { en: 'select', fr: 'choisir' } as T,
    noMatch: { en: 'No pack matches “{query}”', fr: 'Aucun pack ne correspond à « {query} »' } as T,
    noMatchHint: {
      en: 'Try a shorter word, an arcade (“single”) or a price.',
      fr: 'Essayez un mot plus court, une arcade (« unique ») ou un prix.',
    } as T,
    emptyCatalogue: { en: 'No active pack with a price', fr: 'Aucun pack actif avec un prix' } as T,
    emptyCatalogueHint: {
      en: 'Create or activate one in Packs first.',
      fr: 'Créez ou activez-en un d’abord dans Packs.',
    } as T,
    loadError: { en: 'Could not load the packs.', fr: 'Impossible de charger les packs.' } as T,
    retry: { en: 'Retry', fr: 'Réessayer' } as T,
    orthodontists: { en: 'Orthodontists', fr: 'Orthodontistes' } as T,
    stepsUnlimited: { en: 'Unlimited aligners', fr: 'Aligneurs illimités' } as T,
    steps: { en: '{count} aligners / arch', fr: '{count} aligneurs / arcade' } as T,
    refinementsUnlimited: { en: 'Unlimited refinements', fr: 'Corrections illimitées' } as T,
    refinements: { en: '{count} refinements', fr: '{count} corrections' } as T,
    validity: { en: 'Valid for {period}', fr: 'Validité {period}' } as T,
    // invoice-form.tsx
    addPack: { en: 'Add a pack', fr: 'Ajouter un pack' } as T,
    invoiceLine: { en: '{name} pack — {arch}', fr: 'Pack {name} — {arch}' } as T,
    packAdded: { en: 'Pack line added', fr: 'Ligne du pack ajoutée' } as T,
    packAddedHint: {
      en: 'Unit price excl. VAT: the {price} pack price (excl. VAT), {rate} % VAT added on the invoice.',
      fr: 'Prix unitaire HT : le prix du pack ({price} HT), TVA {rate} % ajoutée sur la facture.',
    } as T,
  },

  // ─── Packs + loyalty page (packs-content.tsx, loyalty-content.tsx) ─
  packsDesk: {
    title: { en: 'Packs & loyalty', fr: 'Forfaits et fidélité' } as T,
    subtitle: {
      en: 'The price sheet practitioners are billed from, and the quarterly loyalty program.',
      fr: 'La grille tarifaire facturée aux praticiens, et le programme de fidélité trimestriel.',
    } as T,
    // Prices are HT (owner decision 2026-12-03): TVA and stamp come at payment.
    catalogueDesc: {
      en: 'Prices excl. VAT — VAT ({rate} %) and the stamp duty are added at payment. A pack attached to a quote keeps the price it had that day. The arrows set the order practitioners see.',
      fr: 'Prix HT — la TVA ({rate} %) et le timbre s’ajoutent au paiement. Un forfait associé à un devis garde le prix qu’il avait ce jour-là. Les flèches règlent l’ordre vu par les praticiens.',
    } as T,
    catalogueDescNoRate: {
      en: 'Prices excl. VAT — VAT and the stamp duty are added at payment. A pack attached to a quote keeps the price it had that day. The arrows set the order practitioners see.',
      fr: 'Prix HT — la TVA et le timbre s’ajoutent au paiement. Un forfait associé à un devis garde le prix qu’il avait ce jour-là. Les flèches règlent l’ordre vu par les praticiens.',
    } as T,
    colOrder: { en: 'Order', fr: 'Ordre' } as T,
    moveUp: { en: 'Move {name} up', fr: 'Monter {name}' } as T,
    moveDown: { en: 'Move {name} down', fr: 'Descendre {name}' } as T,
    included: { en: 'Included', fr: 'Inclus' } as T,
    correctionOne: { en: '1 refinement', fr: '1 correction' } as T,
    archived: { en: 'Archived', fr: 'Archivé' } as T,
    loadError: { en: 'Could not load the packs.', fr: 'Impossible de charger les forfaits.' } as T,
    retry: { en: 'Try again', fr: 'Réessayer' } as T,
  },

  // ─── Invoicing desk: list + manual invoice form ──────────────────
  // Complements the older `invoicesAdmin` block (labels, columns, status).
  invoiceDesk: {
    moreActions: { en: 'More actions', fr: 'Autres actions' } as T,
    selectAll: {
      en: 'Select every invoice on this page',
      fr: 'Sélectionner toutes les factures de la page',
    } as T,
    openMenu: { en: 'Open the actions menu', fr: 'Ouvrir le menu d’actions' } as T,
    range: { en: '{from}–{to} of {total}', fr: '{from}–{to} sur {total}' } as T,
    previous: { en: 'Previous', fr: 'Précédent' } as T,
    next: { en: 'Next', fr: 'Suivant' } as T,
    dueOn: { en: 'Due {date}', fr: 'Échéance {date}' } as T,
    overdue: { en: 'Overdue', fr: 'En retard' } as T,
    markIssued: { en: 'Mark as issued', fr: 'Marquer comme émise' } as T,
    markPaid: { en: 'Mark as paid', fr: 'Marquer comme payée' } as T,
    markCancelled: { en: 'Cancel the invoice', fr: 'Annuler la facture' } as T,
    cancelTitle: { en: 'Cancel this invoice?', fr: 'Annuler cette facture ?' } as T,
    cancelBody: {
      en: 'It keeps its number and stays in the sequence, but stops counting in the totals. You can set it back to draft or issued afterwards.',
      fr: 'Elle garde son numéro et reste dans la séquence, mais ne compte plus dans les totaux. Vous pourrez la repasser en brouillon ou émise ensuite.',
    } as T,
    keepInvoice: { en: 'Keep it', fr: 'Conserver' } as T,
    emptyCta: { en: 'Create the first invoice', fr: 'Créer la première facture' } as T,
    emptyTrash: { en: 'The archive is empty.', fr: 'La corbeille est vide.' } as T,
    retry: { en: 'Try again', fr: 'Réessayer' } as T,
    // ── Form ──
    backToList: { en: 'Invoices', fr: 'Factures' } as T,
    clientSectionDesc: {
      en: 'Search an existing patient, or type the client in by hand.',
      fr: 'Recherchez un patient existant, ou saisissez le client à la main.',
    } as T,
    invoiceSection: { en: 'Invoice', fr: 'Facture' } as T,
    invoiceSectionDesc: {
      en: 'Dates, number, status and the language of the PDF.',
      fr: 'Dates, numéro, statut et langue du PDF.',
    } as T,
    linesSectionDesc: {
      en: 'Add a pack from the catalogue, or write a free line.',
      fr: 'Ajoutez un pack du catalogue, ou écrivez une ligne libre.',
    } as T,
    linkedTo: { en: 'Linked to {name}', fr: 'Rattachée à {name}' } as T,
    lineFromOrder: { en: 'Bill this order', fr: 'Facturer cette commande' } as T,
    lineAdded: { en: 'Line added', fr: 'Ligne ajoutée' } as T,
    // HT mode, HT quote: the quote's HT is billed at the quote's own rate.
    orderLineHint: {
      en: 'The quote’s amount excl. VAT is used; the quote’s VAT ({rate} %) is added.',
      fr: 'Montant HT du devis repris ; la TVA du devis ({rate} %) s’ajoute.',
    } as T,
    emptyLines: {
      en: 'No line yet — add a pack or a free line.',
      fr: 'Aucune ligne — ajoutez un pack ou une ligne libre.',
    } as T,
    errClientName: { en: 'The client name is required.', fr: 'Le nom du client est obligatoire.' } as T,
    saveNew: { en: 'Create the invoice', fr: 'Créer la facture' } as T,
    saveExisting: { en: 'Save changes', fr: 'Enregistrer les modifications' } as T,
    settingsHint: {
      en: 'The server recalculates every total from the lines.',
      fr: 'Le serveur recalcule tous les totaux à partir des lignes.',
    } as T,
    notFound: { en: 'This invoice no longer exists.', fr: 'Cette facture n’existe plus.' } as T,
    // Client snapshot (spec §6): what the facture freezes about the
    // practitioner it bills.
    snapshotPractitioner: {
      en: 'Billed to the practitioner: his practice name, contact and tax number are recorded on the invoice when it is created.',
      fr: 'Facturée au praticien : le nom de son cabinet, ses coordonnées et son matricule fiscal sont enregistrés sur la facture à sa création.',
    } as T,
    snapshotOtherName: {
      en: 'Billed under another name than the practitioner’s: printed as typed, without “Doctor”.',
      fr: 'Facturée sous un autre nom que celui du praticien : imprimée telle que saisie, sans « Docteur ».',
    } as T,
    snapshotFrozen: {
      en: 'Recorded on the invoice: {clinic}',
      fr: 'Enregistré sur la facture : {clinic}',
    } as T,
    snapshotFrozenNone: {
      en: 'Billed under its own name: no practitioner lead.',
      fr: 'Facturée sous son propre nom : sans mention « Docteur ».',
    } as T,
    // Retenue à la source on a manual invoice (spec §4).
    withholdingDisabled: {
      en: 'The withholding tax is switched off in the billing settings: no retenue can be recorded.',
      fr: 'La retenue à la source est désactivée dans les réglages de facturation : aucune retenue ne peut être enregistrée.',
    } as T,
    withholdingBelowThreshold: {
      en: 'The withholding tax only applies from {threshold} (incl. tax, stamp duty excluded): this invoice is under it.',
      fr: 'La retenue à la source ne s’applique qu’à partir de {threshold} (TTC, hors droit de timbre) : cette facture est en dessous.',
    } as T,
    withholdingThresholdNote: {
      en: 'Applies from {threshold} (incl. tax, stamp duty excluded).',
      fr: 'S’applique à partir de {threshold} (TTC, hors droit de timbre).',
    } as T,
    quoteRemainingAfter: { en: 'Left on the quote', fr: 'Reste sur le devis' } as T,
    quoteRemainingAfterHint: {
      en: 'Right after this payment, frozen when the invoice was issued.',
      fr: 'Juste après ce paiement, figé à l’émission de la facture.',
    } as T,
    archivedNotice: {
      en: 'This invoice is archived. Restore it to edit it.',
      fr: 'Cette facture est archivée. Restaurez-la pour la modifier.',
    } as T,

    // ── Accounting view: period bar, récapitulatif, exports ──
    // components/invoices/accounting/*, invoices-content.tsx
    accounting: {
      subtitle: {
        en: 'The invoices of the company and the figures of the period for the accounts: VAT, stamp duty, withholding tax, cash collected.',
        fr: 'Les factures de la société et les chiffres de la période pour la comptabilité : TVA, timbres, retenues à la source, encaissements.',
      } as T,
      period: {
        aria: { en: 'Accounting period', fr: 'Période comptable' } as T,
        label: { en: 'Period', fr: 'Période' } as T,
        thisMonth: { en: 'This month', fr: 'Ce mois' } as T,
        lastMonth: { en: 'Last month', fr: 'Mois dernier' } as T,
        thisQuarter: { en: 'This quarter', fr: 'Ce trimestre' } as T,
        lastQuarter: { en: 'Last quarter', fr: 'Trimestre dernier' } as T,
        thisYear: { en: 'This year', fr: 'Cette année' } as T,
        all: { en: 'All time', fr: 'Tout' } as T,
        custom: { en: 'Custom', fr: 'Personnalisé' } as T,
        oneDay: { en: 'On {day}', fr: 'Le {day}' } as T,
        span: { en: 'From {from} to {to}', fr: 'Du {from} au {to}' } as T,
        since: { en: 'Since {day}', fr: 'Depuis le {day}' } as T,
        until: { en: 'Up to {day}', fr: 'Jusqu’au {day}' } as T,
        allDates: { en: 'All dates', fr: 'Toutes les dates' } as T,
        errInvalid: { en: 'This date does not exist.', fr: 'Cette date n’existe pas.' } as T,
        errTooEarly: {
          en: 'Pick a date from 1 January 2020 on.',
          fr: 'Choisissez une date à partir du 1er janvier 2020.',
        } as T,
        errOrder: {
          en: 'The end date is before the start date.',
          fr: 'La date de fin précède la date de début.',
        } as T,
      },
      tabs: {
        aria: { en: 'Views of the page', fr: 'Vues de la page' } as T,
        recap: { en: 'Accounting summary', fr: 'Récapitulatif comptable' } as T,
        list: { en: 'Invoices', fr: 'Factures' } as T,
      },
      loadError: {
        en: 'Could not load the accounting summary.',
        fr: 'Impossible de charger le récapitulatif comptable.',
      } as T,
      // Counted nouns: <base>One / <base>Other (French keeps the singular for 0).
      invoicesOne: { en: '{count} invoice', fr: '{count} facture' } as T,
      invoicesOther: { en: '{count} invoices', fr: '{count} factures' } as T,
      stampsOne: { en: '{count} stamp', fr: '{count} timbre' } as T,
      stampsOther: { en: '{count} stamps', fr: '{count} timbres' } as T,
      paidInvoicesOne: { en: '{count} paid invoice', fr: '{count} facture payée' } as T,
      paidInvoicesOther: { en: '{count} paid invoices', fr: '{count} factures payées' } as T,
      doctorsOne: { en: '{count} doctor', fr: '{count} docteur' } as T,
      doctorsOther: { en: '{count} doctors', fr: '{count} docteurs' } as T,
      draftsOne: { en: '{count} draft', fr: '{count} brouillon' } as T,
      draftsOther: { en: '{count} drafts', fr: '{count} brouillons' } as T,
      cancelledInvoicesOne: { en: '{count} cancelled', fr: '{count} annulée' } as T,
      cancelledInvoicesOther: { en: '{count} cancelled', fr: '{count} annulées' } as T,
      pdfFilesOne: { en: '{count} PDF', fr: '{count} PDF' } as T,
      pdfFilesOther: { en: '{count} PDFs', fr: '{count} PDF' } as T,
      colInvoices: { en: 'Invoices', fr: 'Factures' } as T,
      total: { en: 'Total', fr: 'Total' } as T,
      kpi: {
        revenue: { en: 'Revenue excl. VAT', fr: 'Chiffre d’affaires HT' } as T,
        discount: { en: 'Discounts granted: {amount}', fr: 'Remises accordées : {amount}' } as T,
        tva: { en: 'VAT collected', fr: 'TVA collectée' } as T,
        tvaSub: { en: 'To declare', fr: 'À déclarer' } as T,
        stamp: { en: 'Stamp duty', fr: 'Droit de timbre' } as T,
        ttc: { en: 'Total billed incl. VAT', fr: 'Total TTC facturé' } as T,
        ttcSub: { en: 'Net + VAT + stamp', fr: 'HT + TVA + timbre' } as T,
        withholding: { en: 'Withholding tax', fr: 'Retenues à la source' } as T,
        withholdingSub: {
          en: '{invoices} · certificates to claim',
          fr: '{invoices} · certificats à réclamer',
        } as T,
        withholdingNone: {
          en: 'No withholding over the period',
          fr: 'Aucune retenue sur la période',
        } as T,
        collected: { en: 'Collected (net)', fr: 'Encaissé (net)' } as T,
        toCollect: {
          en: 'Still to collect {amount} ({invoices})',
          fr: 'Reste à encaisser {amount} ({invoices})',
        } as T,
        allCollected: { en: 'Everything is collected', fr: 'Tout est encaissé' } as T,
      },
      rates: {
        title: { en: 'VAT collected by rate', fr: 'TVA collectée par taux' } as T,
        hint: {
          en: 'The figures of the monthly VAT return: net base (after discount) and VAT per rate.',
          fr: 'Les chiffres de la déclaration mensuelle de TVA : base HT (après remise) et TVA par taux.',
        } as T,
        stampLine: {
          en: 'Stamp duty, declared on its own line: {amount} ({stamps})',
          fr: 'Droit de timbre, à déclarer sur sa propre ligne : {amount} ({stamps})',
        } as T,
        colRate: { en: 'Rate', fr: 'Taux' } as T,
        colBase: { en: 'Net base', fr: 'Base HT' } as T,
        colTva: { en: 'VAT', fr: 'TVA' } as T,
      },
      methods: {
        title: { en: 'Cash collected by payment method', fr: 'Encaissements par mode de paiement' } as T,
        hint: {
          en: 'Paid invoices of the period, net collected after withholding tax.',
          fr: 'Factures payées de la période, net encaissé après retenue à la source.',
        } as T,
        total: { en: 'Total collected', fr: 'Total encaissé' } as T,
        toCollect: { en: 'Still to collect', fr: 'Reste à encaisser' } as T,
        empty: { en: 'No paid invoice over the period.', fr: 'Aucune facture payée sur la période.' } as T,
        card: { en: 'Card', fr: 'Carte bancaire' } as T,
        bankTransfer: { en: 'Bank transfer', fr: 'Virement' } as T,
        cash: { en: 'Cash', fr: 'Espèces' } as T,
        cheque: { en: 'Cheque', fr: 'Chèque' } as T,
        none: { en: 'Not specified', fr: 'Non précisé' } as T,
      },
      withholding: {
        title: { en: 'Withholding tax by doctor', fr: 'Retenues à la source par docteur' } as T,
        hint: {
          en: 'Withheld on the total incl. VAT, stamp excluded. For the company, a tax credit.',
          fr: 'Retenue sur le TTC hors timbre. Pour la société, c’est un crédit d’impôt.',
        } as T,
        note: {
          en: 'Ask each doctor for their withholding tax certificate: it is what lets the company deduct the amount.',
          fr: 'Réclamez à chaque docteur son certificat de retenue à la source : c’est lui qui permet à la société de déduire le montant.',
        } as T,
        empty: {
          en: 'No withholding tax over the period.',
          fr: 'Aucune retenue à la source sur la période.',
        } as T,
        colTaxId: { en: 'Tax ID', fr: 'Matricule fiscal' } as T,
        colBase: { en: 'Base incl. VAT, excl. stamp', fr: 'Base TTC hors timbre' } as T,
        colAmount: { en: 'Withheld', fr: 'Retenue' } as T,
        openTitle: { en: 'See the invoices of {name}', fr: 'Voir les factures de {name}' } as T,
      },
      months: {
        title: { en: 'Month by month', fr: 'Détail par mois' } as T,
        hint: {
          en: 'One row per month, by issue date (Tunis time).',
          fr: 'Une ligne par mois, selon la date d’émission (heure de Tunis).',
        } as T,
        colMonth: { en: 'Month', fr: 'Mois' } as T,
        colHt: { en: 'Excl. VAT', fr: 'HT' } as T,
        colTva: { en: 'VAT', fr: 'TVA' } as T,
        colStamp: { en: 'Stamp', fr: 'Timbre' } as T,
        colTtc: { en: 'Incl. VAT', fr: 'TTC' } as T,
        colWithholding: { en: 'Withheld', fr: 'Retenue' } as T,
        colNet: { en: 'Net payable', fr: 'Net à payer' } as T,
      },
      notes: {
        rule: {
          en: 'Counted: issued or paid invoices whose issue date falls in the period (archived ones aside).',
          fr: 'Comptées : les factures émises ou payées dont la date d’émission est dans la période (archivées à part).',
        } as T,
        excluded: { en: 'Not in the totals:', fr: 'Hors totaux :' } as T,
        drafts: { en: '{invoices} ({amount} incl. VAT)', fr: '{invoices} ({amount} TTC)' } as T,
        cancelled: { en: '{invoices} ({amount} incl. VAT)', fr: '{invoices} ({amount} TTC)' } as T,
      },
      empty: {
        title: {
          en: 'No invoice counted over this period',
          fr: 'Aucune facture comptabilisée sur cette période',
        } as T,
        body: {
          en: 'Only issued or paid invoices enter the summary. Pick another period, or issue the drafts.',
          fr: 'Seules les factures émises ou payées entrent dans le récapitulatif. Changez de période, ou émettez les brouillons.',
        } as T,
        showList: { en: 'See the invoices of the period', fr: 'Voir les factures de la période' } as T,
      },
      export: {
        button: { en: 'Export', fr: 'Exporter' } as T,
        forPeriod: { en: 'Exported period', fr: 'Période exportée' } as T,
        csv: { en: 'Sales journal (Excel)', fr: 'Journal des ventes (Excel)' } as T,
        csvHint: {
          en: 'Every invoice of the period, one row each, with the total.',
          fr: 'Toutes les factures de la période, une ligne chacune, avec le total.',
        } as T,
        pdf: { en: 'Accounting summary (PDF)', fr: 'Récapitulatif comptable (PDF)' } as T,
        pdfHint: {
          en: 'VAT by rate, stamps, withholding by doctor, cash collected.',
          fr: 'TVA par taux, timbres, retenues par docteur, encaissements.',
        } as T,
        zip: { en: 'Every invoice of the period (ZIP)', fr: 'Toutes les factures de la période (ZIP)' } as T,
        zipHint: {
          en: '{invoices}: issued, paid and cancelled.',
          fr: '{invoices} : émises, payées et annulées.',
        } as T,
        zipHintLoading: {
          en: 'Issued, paid and cancelled, as PDFs.',
          fr: 'Émises, payées et annulées, en PDF.',
        } as T,
        zipEmpty: {
          en: 'No issued invoice over the period.',
          fr: 'Aucune facture émise sur la période.',
        } as T,
        zipTooBig: {
          en: 'More than {max} invoices: narrow the period.',
          fr: 'Plus de {max} factures : réduisez la période.',
        } as T,
      },
      list: {
        doctorChip: { en: 'Doctor: {name}', fr: 'Docteur : {name}' } as T,
        clearDoctor: {
          en: 'Remove the doctor filter ({name})',
          fr: 'Retirer le filtre docteur ({name})',
        } as T,
        emptyPeriod: { en: 'No invoice over this period.', fr: 'Aucune facture sur cette période.' } as T,
        allDates: { en: 'Show all dates', fr: 'Voir toutes les dates' } as T,
      },
    },
  },

  // ─── Admin quote editor layout (quote-review.tsx, quote-pack-panel.tsx)
  quoteEditor: {
    createDesc: {
      en: 'Choose the pack and the PDF language. You set adjustments and the payment plan next.',
      fr: 'Choisissez le pack et la langue du PDF. Les ajustements et le plan de paiement viennent ensuite.',
    } as T,
    packStep: { en: 'Pack', fr: 'Pack' } as T,
    packStepDesc: {
      en: 'Its price is locked on the quote when you attach it.',
      fr: 'Son prix est figé sur le devis au moment où vous l’associez.',
    } as T,
    change: { en: 'Change', fr: 'Modifier' } as T,
    changeWipesPlan: {
      en: 'Changing the pack replaces the payment plan: you set it again afterwards.',
      fr: 'Changer de pack remplace le plan de paiement : vous le redéfinirez ensuite.',
    } as T,
    needsPack: { en: 'Choose a pack first.', fr: 'Choisissez d’abord un pack.' } as T,
    adjustStep: { en: 'Adjustments', fr: 'Ajustements' } as T,
    adjustStepDesc: {
      en: 'Delivery fees and discount, applied to the pack price.',
      fr: 'Frais de livraison et remise, appliqués au prix du pack.',
    } as T,
    optional: { en: 'optional', fr: 'facultatif' } as T,
    deliveryFees: { en: 'Delivery fees', fr: 'Frais de livraison' } as T,
    discount: { en: 'Discount', fr: 'Remise' } as T,
    /** The study of the case taken off the pack (Quotation.studyDeductionHt). */
    studyDeduction: { en: 'Study deducted', fr: 'Étude déduite' } as T,
    adjustRebalances: {
      en: 'When you save, the unpaid installments are adjusted to the new total. Paid installments stay as they are.',
      fr: 'À l’enregistrement, les échéances non payées sont ajustées au nouveau total. Les échéances déjà payées ne changent pas.',
    } as T,
    totalBelowPaid: {
      en: 'The total cannot be lower than the {paid} already paid.',
      fr: 'Le total ne peut pas être inférieur aux {paid} déjà réglés.',
    } as T,
    planSavesQuote: {
      en: 'The quote is saved with its new total first, then the plan.',
      fr: 'Le devis est d’abord enregistré avec son nouveau total, puis le plan.',
    } as T,
    saveBeforePlan: {
      en: 'Save before setting the payment plan.',
      fr: 'Enregistrez avant de définir le plan de paiement.',
    } as T,
    // The quote's own save, told apart from « Enregistrer le plan ».
    saveQuote: { en: 'Save quote', fr: 'Enregistrer le devis' } as T,
    planStep: { en: 'Payment', fr: 'Paiement' } as T,
    planStepDesc: {
      en: 'Collect {total} at once or in tranches. Each paid tranche unlocks its aligners.',
      fr: 'Encaissez {total} en une fois ou en plusieurs échéances. Chaque échéance payée débloque ses aligneurs.',
    } as T,
    planViewDesc: {
      en: 'Collect the tranches and deliver the aligners they unlock. Bank transfers arrive in',
      fr: 'Encaissez les échéances et livrez les aligneurs qu’elles débloquent. Les virements arrivent dans',
    } as T,
    pendingTransfers: { en: 'pending payments', fr: 'les paiements en attente' } as T,
    editPlan: { en: 'Edit schedule', fr: 'Modifier l’échéancier' } as T,
    planEditDesc: {
      en: 'Paid and cancelled installments stay as they are. Spread the {remaining} left to pay over the installments below.',
      fr: 'Les échéances payées ou annulées ne changent pas. Répartissez le reste à payer, {remaining}, sur les échéances ci-dessous.',
    } as T,
    planInFlight: {
      en: 'A payment is in progress. The schedule can be edited again once it is confirmed or rejected.',
      fr: 'Un paiement est en cours. L’échéancier redeviendra modifiable une fois ce paiement confirmé ou refusé.',
    } as T,
    notesTitle: { en: 'Notes', fr: 'Notes' } as T,
    notesDesc: {
      en: 'Shown to the practitioner and printed on the PDF.',
      fr: 'Visibles par le praticien et imprimées sur le PDF.',
    } as T,
    notesAdd: { en: 'Add', fr: 'Ajouter' } as T,
    notesHide: { en: 'Hide', fr: 'Masquer' } as T,
    pdfLanguage: { en: 'PDF language', fr: 'Langue du PDF' } as T,
    quoteLabel: { en: 'Quote', fr: 'Devis' } as T,
    order: { en: 'Order {code}', fr: 'Commande {code}' } as T,
    created: { en: 'created {date}', fr: 'créé le {date}' } as T,
    sentOn: { en: 'Sent {date}', fr: 'Envoyé le {date}' } as T,
    noPack: { en: 'No pack yet', fr: 'Aucun pack' } as T,
    unsaved: { en: 'Unsaved changes', fr: 'Modifications non enregistrées' } as T,
    downloadPdf: { en: 'Download PDF', fr: 'Télécharger le PDF' } as T,
    sendNeedsPack: {
      en: 'Choose a pack to send the quote.',
      fr: 'Choisissez un pack pour envoyer le devis.',
    } as T,
    sendNeedsPlan: {
      en: 'Set the payment plan to send the quote.',
      fr: 'Définissez le plan de paiement pour envoyer le devis.',
    } as T,
    deleteQuote: { en: 'Delete quote', fr: 'Supprimer le devis' } as T,
    deleteTitle: { en: 'Delete this quote?', fr: 'Supprimer ce devis ?' } as T,
    deleteDesc: {
      en: 'The quote and its payment schedule are deleted for good, and the practitioner can no longer pay it. You can then create a new quote for this order.',
      fr: 'Le devis et son échéancier sont définitivement supprimés, et le praticien ne peut plus le payer. Vous pourrez ensuite créer un nouveau devis pour cette commande.',
    } as T,
    keepQuote: { en: 'Keep it', fr: 'Conserver' } as T,
    deletedToast: {
      en: 'Quote deleted. You can create a new one.',
      fr: 'Devis supprimé. Vous pouvez en créer un nouveau.',
    } as T,
    // Summary — prices are TTC; HT and TVA are derived from the total.
    totalHt: { en: 'Total excl. tax', fr: 'Total HT' } as T,
    tvaLine: { en: 'VAT ({rate} %)', fr: 'TVA ({rate} %)' } as T,
    stampLine: { en: 'Fiscal stamp', fr: 'Timbre fiscal' } as T,
    totalTtc: { en: 'Total incl. tax', fr: 'Total TTC' } as T,
    alreadyPaid: { en: 'Already paid', fr: 'Déjà réglé' } as T,
    leftToPay: { en: 'Left to pay', fr: 'Reste à payer' } as T,
    // « Retenue si appliquée » (spec §4): an estimate, the practitioner
    // applies it himself at each payment.
    withholdingIfApplied: {
      en: 'Withholding if applied ({rate} %)',
      fr: 'Retenue si appliquée ({rate} %)',
    } as T,
    netIfWithholding: { en: 'Net if applied', fr: 'Net si appliquée' } as T,
    withholdingEstimateNote: {
      en: 'Estimate: the practitioner applies it when paying, on each payment of at least {threshold}.',
      fr: 'Estimation : le praticien l’applique au paiement, sur chaque paiement d’au moins {threshold}.',
    } as T,
    withholdingEstimateNoteAll: {
      en: 'Estimate: the practitioner applies it when paying.',
      fr: 'Estimation : le praticien l’applique au paiement.',
    } as T,
    withholdingEstimatePartial: {
      en: '{count} of {total} payments reach the threshold.',
      fr: '{count} paiements sur {total} atteignent le seuil.',
    } as T,
    previewNote: {
      en: 'Preview: save to apply.',
      fr: 'Aperçu : enregistrez pour appliquer.',
    } as T,
    // Refusals of a save / re-plan, by the error code the API sends.
    errors: {
      QUOTE_TOTAL_BELOW_PAID: {
        en: 'The new total is lower than what the practitioner has already paid. Raise the total or lower the discount.',
        fr: 'Le nouveau total est inférieur à ce que le praticien a déjà réglé. Augmentez le total ou réduisez la remise.',
      } as T,
      QUOTE_PAYMENT_IN_FLIGHT: {
        en: 'A payment is in progress on this quote (a card payment under way or a bank transfer awaiting confirmation). Wait until it is confirmed or rejected, then try again.',
        fr: 'Un paiement est en cours sur ce devis (paiement par carte en cours ou virement en attente de confirmation). Attendez qu’il soit confirmé ou refusé, puis réessayez.',
      } as T,
      QUOTE_PLAN_REQUIRED: {
        en: 'This change cannot be spread over the unpaid installments. Use “Edit schedule” in the Payment step to set the installments still to pay.',
        fr: 'Ce changement ne peut pas être réparti sur les échéances non payées. Utilisez « Modifier l’échéancier » à l’étape Paiement pour définir les échéances restant à payer.',
      } as T,
      QUOTE_PAYMENT_RECEIVED: {
        en: 'The practitioner has already paid part of this quote, so it can no longer be deleted, put back to draft or given another pack. You can still edit its amounts and schedule.',
        fr: 'Le praticien a déjà réglé une partie de ce devis : il ne peut plus être supprimé, repassé en brouillon ni changer de pack. Vous pouvez encore modifier ses montants et son échéancier.',
      } as T,
      QUOTE_NOT_EDITABLE: {
        en: 'This quote was declined, so it can no longer be edited.',
        fr: 'Ce devis a été refusé : il ne peut plus être modifié.',
      } as T,
      // Both the pack change and the re-plan (Modifier l’échéancier).
      QUOTE_PLAN_BATCH_RELEASED: {
        en: 'A tranche of this quote was unlocked by hand: settle the installment concerned before changing the pack or editing the schedule.',
        fr: 'Une tranche de ce devis a été débloquée manuellement : réglez l’échéance concernée avant de changer de forfait ou de modifier l’échéancier.',
      } as T,
    },
  },

  // ─── Quote surface (quote-review.tsx + quote-pack-panel.tsx) ─────
  quoteUi: {
    // quote-pack-panel.tsx — admin "attach pack" card
    attachPack: {
      title: { en: 'Choose a pack', fr: 'Choisir un pack' } as T,
      desc: {
        en: 'Start here — pick the commercial pack. Its price is snapshotted onto the quote, so later catalogue edits won’t change this quotation.',
        fr: 'Commencez ici — sélectionnez le pack commercial. Son prix est figé sur le devis : les modifications ultérieures du catalogue n’affecteront pas ce devis.',
      } as T,
      packLabel: { en: 'Pack', fr: 'Pack' } as T,
      packPlaceholder: { en: 'Pick a pack…', fr: 'Sélectionner un pack…' } as T,
      noActivePack: {
        en: 'No active pack — create one in /dashboard/packs first.',
        fr: 'Aucun pack actif — créez-en d’abord un dans /dashboard/packs.',
      } as T,
      activePrice: { en: 'Active price', fr: 'Prix actif' } as T,
      noActivePrice: {
        en: 'No active price configured',
        fr: 'Aucun prix actif configuré',
      } as T,
      attachBtn: { en: 'Attach pack', fr: 'Associer le pack' } as T,
      updateBtn: { en: 'Update pack', fr: 'Mettre à jour' } as T,
      archModeLabel: { en: 'Arcade mode', fr: 'Mode d’arcade' } as T,
      twoArches: { en: 'Two arches', fr: 'Deux arcades' } as T,
      singleArch: { en: 'Single arch', fr: 'Arcade unique' } as T,
      singleArchUnavailable: {
        en: 'Single arch is not available for this pack.',
        fr: 'Arcade unique non disponible pour ce forfait.',
      } as T,
    },

    // quote-pack-panel.tsx — pack snapshot summary
    snapshot: {
      packFallback: { en: 'Pack', fr: 'Pack' } as T,
      changePack: { en: 'Change pack', fr: 'Changer le forfait' } as T,
      twoArches: { en: 'Two arches', fr: 'Deux arcades' } as T,
      singleArch: { en: 'Single arch', fr: 'Arcade unique' } as T,
      unlimitedSteps: { en: 'Unlimited steps', fr: 'Étapes illimitées' } as T,
      maxSteps: { en: 'Max {n} steps', fr: '{n} étapes max' } as T,
      unlimitedCorrections: {
        en: 'unlimited corrections',
        fr: 'corrections illimitées',
      } as T,
      correctionsCount: { en: '{n} corrections', fr: '{n} corrections' } as T,
      totalPrice: { en: 'Total price', fr: 'Prix total' } as T,
    },

    // quote-pack-panel.tsx — plan builder (admin)
    plan: {
      title: { en: 'Payment plan', fr: 'Plan de paiement' } as T,
      // Description wraps the bold total: "<before> <total> <after>"
      descBefore: { en: 'Split the', fr: 'Répartissez le total de' } as T,
      descAfter: {
        en: 'total into tranches. Each tranche unlocks a range of treatment steps once it’s paid. Amounts are calculated for you — fine-tune any row if you need to.',
        fr: 'en échéances. Chaque échéance débloque une plage d’étapes de traitement une fois payée. Les montants sont calculés automatiquement — ajustez chaque ligne si nécessaire.',
      } as T,
      payInFull: { en: 'Pay in full', fr: 'Paiement intégral' } as T,
      splitTranches: { en: 'Split into tranches', fr: 'Fractionner en échéances' } as T,
      trancheCount: { en: 'Number of tranches', fr: 'Nombre d’échéances' } as T,
      // Title of one row's card on phones.
      rowTitle: { en: 'Tranche #{n}', fr: 'Échéance n° {n}' } as T,
      oneFewerAria: { en: 'One fewer tranche', fr: 'Une échéance de moins' } as T,
      oneMoreAria: { en: 'One more tranche', fr: 'Une échéance de plus' } as T,
      splitEvenly: { en: 'Split evenly', fr: 'Répartir équitablement' } as T,
      colAmount: { en: 'Amount ({currency})', fr: 'Montant ({currency})' } as T,
      colSteps: { en: 'Steps unlocked', fr: 'Étapes débloquées' } as T,
      colAvailableFrom: { en: 'Available from', fr: 'Disponible à partir du' } as T,
      colDueDate: { en: 'Due date', fr: 'Date d’échéance' } as T,
      firstStepAria: {
        en: 'Tranche {n} first step',
        fr: 'Échéance {n} — première étape',
      } as T,
      lastStepAria: {
        en: 'Tranche {n} last step',
        fr: 'Échéance {n} — dernière étape',
      } as T,
      tranchesTotal: { en: 'Tranches total', fr: 'Total des échéances' } as T,
      rebalance: { en: 'Rebalance', fr: 'Rééquilibrer' } as T,
      errSum: {
        en: 'Tranche amounts ({sum}) must add up to the total ({total}).',
        fr: 'La somme des échéances ({sum}) doit être égale au total ({total}).',
      } as T,
      errPositive: {
        en: 'Tranche {n}: amount must be positive.',
        fr: 'Échéance {n} : le montant doit être positif.',
      } as T,
      errRange: {
        en: 'Tranche {n}: from-step must be ≤ to-step.',
        fr: 'Échéance {n} : l’étape de début doit être ≤ à l’étape de fin.',
      } as T,
      errMax: {
        en: 'Tranche {n}: to-step exceeds pack max ({max}).',
        fr: 'Échéance {n} : l’étape de fin dépasse le maximum du pack ({max}).',
      } as T,
      errOverlap: {
        en: 'Step ranges overlap between tranches.',
        fr: 'Les plages d’étapes se chevauchent entre les échéances.',
      } as T,
      errMinTwo: {
        en: 'Splitting into tranches needs at least two of them.',
        fr: 'Le paiement fractionné nécessite au moins deux échéances.',
      } as T,
      saveBtn: { en: 'Save plan', fr: 'Enregistrer le plan' } as T,
      // First plan with an unsaved remise: one click saves the quote, then the plan.
      saveWithQuoteBtn: { en: 'Save the quote and the plan', fr: 'Enregistrer le devis et le plan' } as T,
      // Editing a plan that already has paid installments.
      // Paid and cancelled rows: a re-plan keeps both, batches included.
      keptRowsTitle: {
        en: 'Paid or cancelled installments (locked)',
        fr: 'Échéances payées ou annulées (non modifiables)',
      } as T,
      restInOne: { en: 'Rest in one payment', fr: 'Reste en une fois' } as T,
      restSplit: { en: 'Rest in tranches', fr: 'Reste en plusieurs échéances' } as T,
      newTranchesTotal: { en: 'New tranches total', fr: 'Total des nouvelles échéances' } as T,
      errPaidOverlap: {
        en: 'Tranche {n}: its steps overlap those of a kept installment (paid or cancelled).',
        fr: 'Échéance {n} : ses étapes chevauchent celles d’une échéance conservée (payée ou annulée).',
      } as T,
      // Auto-rebalance (plan-rebalance.ts): an edited row is pinned, the others adjust.
      amountAria: { en: 'Tranche {n} amount', fr: 'Échéance {n} — montant' } as T,
      pinAria: { en: 'Pin tranche {n}', fr: 'Fixer l’échéance {n}' } as T,
      pinnedHint: {
        en: 'Pinned row — the others adjust. Click to free it.',
        fr: 'Ligne fixée — les autres s’ajustent. Cliquez pour la libérer.',
      } as T,
      unpinnedHint: {
        en: 'Adjusted automatically — click to pin it.',
        fr: 'Ajustée automatiquement — cliquez pour la fixer.',
      } as T,
      pinHint: {
        en: 'An edited row is pinned (lock); the others adjust to the total and the remaining steps. The lock frees it.',
        fr: 'Une ligne modifiée est fixée (cadenas) ; les autres s’ajustent au total et aux étapes restantes. Le cadenas la libère.',
      } as T,
      // Packs without a step ceiling: only the amounts adjust.
      pinHintAmounts: {
        en: 'A row whose amount you edit is pinned (lock); the others adjust to the total. The lock frees it.',
        fr: 'Une ligne dont vous modifiez le montant est fixée (cadenas) ; les autres s’ajustent au total. Le cadenas la libère.',
      } as T,
      // After a phone row's title while the row is pinned: « Échéance n° 2 · fixée ».
      pinnedTag: { en: 'pinned', fr: 'fixée' } as T,
      errPinnedOver: {
        en: 'The pinned amounts ({sum}) exceed the total ({total}): free a row or split evenly.',
        fr: 'Les montants fixés ({sum}) dépassent le total ({total}) : libérez une ligne ou répartissez équitablement.',
      } as T,
      errNoSteps: {
        en: 'Tranche {n}: no step range (no free step is left for it, or a field is empty).',
        fr: 'Échéance {n} : aucune plage d’étapes (plus aucune étape libre pour elle, ou champ vide).',
      } as T,
      // plan-rebalance.ts uncoveredSteps / stepOrderBreak.
      errUncovered: {
        en: 'Steps {steps} are in no tranche: their aligners would never be released. Widen a range, or split evenly.',
        fr: 'Les étapes {steps} ne sont dans aucune échéance : leurs aligneurs ne seraient jamais débloqués. Élargissez une plage ou répartissez équitablement.',
      } as T,
      errOrder: {
        en: 'Tranche {n}: its steps come before those of the tranche above. Batches are released in installment order.',
        fr: 'Échéance {n} : ses étapes précèdent celles de l’échéance du dessus. Les lots se débloquent dans l’ordre des échéances.',
      } as T,
    },

    // QuoteInstallment status → badge label
    installmentStatus: {
      paid: { en: 'Paid', fr: 'Payée' } as T,
      overdue: { en: 'Overdue', fr: 'En retard' } as T,
      cancelled: { en: 'Cancelled', fr: 'Annulée' } as T,
      pending: { en: 'Pending', fr: 'En attente' } as T,
    },

    // QuoteStepBatch status → badge label
    batchStatus: {
      delivered: { en: 'Delivered', fr: 'Livré' } as T,
      unlocked: { en: 'Unlocked', fr: 'Débloqué' } as T,
      locked: { en: 'Locked', fr: 'Verrouillé' } as T,
    },

    // quote-pack-panel.tsx — admin plan view
    adminPlan: {
      title: { en: 'Tranches & deliveries', fr: 'Échéances et livraisons' } as T,
      // Description wraps the bold route: "<before> <route><after>" —
      // `descAfter` carries its own leading space in EN so the FR
      // variant can end with a bare period (no space before it).
      descBefore: {
        en: 'Collect available installments by card or record received cash. Unlocked batches get a "Mark delivered" button. Bank transfers come in through the',
        fr: 'Encaissez les échéances disponibles par carte ou enregistrez les espèces reçues. Les lots débloqués affichent un bouton « Marquer comme livré ». Les virements bancaires arrivent via la file',
      } as T,
      descAfter: { en: ' queue.', fr: '.' } as T,
      colAmount: { en: 'Amount', fr: 'Montant' } as T,
      colStatus: { en: 'Status', fr: 'Statut' } as T,
      colSteps: { en: 'Steps', fr: 'Étapes' } as T,
      colBatch: { en: 'Batch', fr: 'Lot' } as T,
      colAvailable: { en: 'Available', fr: 'Disponible' } as T,
      colDue: { en: 'Due', fr: 'Échéance' } as T,
      // One menu per payable row: card, cash or cheque, recorded transfer.
      collect: { en: 'Record payment', fr: 'Encaisser' } as T,
      collectAria: { en: 'Record payment for tranche {n}', fr: 'Encaisser l’échéance {n}' } as T,
      payByCard: { en: 'Pay by card', fr: 'Payer par carte' } as T,
      recordCash: { en: 'Cash or cheque', fr: 'Espèces ou chèque' } as T,
      markDelivered: { en: 'Mark delivered', fr: 'Marquer comme livré' } as T,
      // batch-delivery-button.tsx — an unlimited-step pack's batches are
      // placeholders, so the batch is flipped without a lab declaration.
      deliverUnlimited: {
        title: { en: 'Mark batch {n} delivered?', fr: 'Marquer le lot {n} comme livré ?' } as T,
        description: {
          en: 'This pack has no step limit: its batches follow the payments, not the aligners. The batch is marked delivered directly, without a lab declaration, and the practitioner is notified. If it is the last batch, the case is closed.',
          fr: 'Ce pack n’a pas de limite d’étapes : ses lots suivent les paiements, pas les aligneurs. Le lot est marqué livré directement, sans déclaration du laboratoire, et le praticien en est informé. S’il s’agit du dernier lot, le cas est clôturé.',
        } as T,
      },
    },

    // quote-pack-panel.tsx — record cash / cheque dialog
    recordCash: {
      title: { en: 'Record a payment received', fr: 'Enregistrer un paiement reçu' } as T,
      desc: {
        en: 'Installment #{n} ({amount} incl. tax). Its step batch unlocks as soon as you record it, and an invoice is issued with its stamp duty.',
        fr: 'Échéance n° {n} ({amount} TTC). Son lot d’étapes est débloqué dès l’enregistrement, et une facture est établie avec son droit de timbre.',
      } as T,
      methodLabel: { en: 'Paid by', fr: 'Payé par' } as T,
      cash: { en: 'Cash', fr: 'Espèces' } as T,
      cheque: { en: 'Cheque', fr: 'Chèque' } as T,
      receiptNumber: { en: 'Receipt number', fr: 'Numéro de reçu' } as T,
      chequeNumber: { en: 'Cheque number', fr: 'Numéro du chèque' } as T,
      notes: { en: 'Notes', fr: 'Notes' } as T,
      // {amount}: the cash collected (installment + stamp - retenue).
      submit: { en: 'Record {amount}', fr: 'Enregistrer {amount}' } as T,
    },

    // quote-pack-panel.tsx — admin card payment dialog
    adminCard: {
      title: { en: 'Card payment', fr: 'Paiement par carte' } as T,
      desc: {
        en: 'Installment #{n}. You will be taken to the secure ClicToPay payment page.',
        fr: 'Échéance n° {n}. Vous allez être redirigé vers la page de paiement sécurisée ClicToPay.',
      } as T,
      // {amount}: what the card is charged (installment + stamp - retenue).
      continue: { en: 'Pay {amount} by card', fr: 'Payer {amount} par carte' } as T,
    },

    // The retenue option, its breakdown and the "prix TTC" line live in
    // withholdingUi (components/payments/withholding.tsx), shared with the
    // treatment-fee dialog.

    // quote-pack-panel.tsx — doctor plan view
    doctor: {
      // The pack's breakdown when the study of the case is deducted.
      packPrice: { en: 'Pack price', fr: 'Prix du forfait' } as T,
      studyDeducted: { en: 'Study of the case, deducted', fr: 'Étude du cas, déduite' } as T,
      packLeft: { en: 'Left to pay on the pack', fr: 'Reste à payer sur le forfait' } as T,
      payAllTitle: { en: 'Pay everything at once', fr: 'Tout payer en une fois' } as T,
      // "<before> <count> <middle> <sum> <after>"
      payAllBefore: { en: 'You have', fr: 'Vous avez' } as T,
      payAllMiddle: { en: 'tranches available —', fr: 'échéances disponibles —' } as T,
      payAllAfter: {
        en: 'in total. Pay them tranche by tranche, or in one go.',
        fr: 'au total. Réglez-les une par une, ou en une seule fois.',
      } as T,
      // Same, when every payment carries the droit de timbre.
      payAllAfterStamps: {
        en: 'in total, stamp duty included. Pay them tranche by tranche, or in one go.',
        fr: 'au total, timbres compris. Réglez-les une par une, ou en une seule fois.',
      } as T,
      payAllBtn: { en: 'Pay all now', fr: 'Tout payer maintenant' } as T,
      timelineTitle: { en: 'Payment timeline', fr: 'Calendrier de paiement' } as T,
      timelineDescApproved: {
        en: 'Pay each tranche when it becomes available. Steps unlock automatically once the payment is confirmed.',
        fr: 'Réglez chaque échéance dès qu’elle devient disponible. Les étapes se débloquent automatiquement une fois le paiement confirmé.',
      } as T,
      timelineDescNotApproved: {
        en: 'Approve the quotation first to start paying.',
        fr: 'Approuvez d’abord le devis pour commencer à payer.',
      } as T,
      lockedUntil: { en: 'locked until then', fr: 'verrouillée jusqu’à cette date' } as T,
      payNow: { en: 'Pay now', fr: 'Payer maintenant' } as T,
      // Under the plan's « Retenue si appliquée » / « Net si appliquée »
      // (quoteEditor.withholdingIfApplied / netIfWithholding), spec §4: an
      // estimate, the practitioner ticks the retenue at each payment.
      retenueNote: {
        en: 'Estimate: you may apply it when paying, on each payment of at least {threshold} (incl. tax, stamp duty excluded).',
        fr: 'Estimation : vous pouvez l’appliquer en payant, sur chaque paiement d’au moins {threshold} (TTC, hors timbre).',
      } as T,
      retenueNoteAll: {
        en: 'Estimate: you may apply it when paying each installment.',
        fr: 'Estimation : vous pouvez l’appliquer en payant chaque échéance.',
      } as T,
    },

    // quote-pack-panel.tsx — doctor payment dialog
    payDialog: {
      scopeAllLabel: { en: '{count} remaining tranches', fr: '{count} échéances restantes' } as T,
      scopeSingleLabel: { en: 'Tranche #{n}', fr: 'Échéance n° {n}' } as T,
      cashToast: {
        en: 'Cash payments are recorded by the clinic admin once they receive the funds.',
        fr: 'Les paiements en espèces sont enregistrés par l’administrateur du cabinet dès réception des fonds.',
      } as T,
      title: { en: 'Pay {amount}', fr: 'Payer {amount}' } as T,
      descAll: {
        en: 'Settle all {count} remaining tranches in one flow.',
        fr: 'Réglez les {count} échéances restantes en une seule opération.',
      } as T,
      descSingle: {
        en: 'Settle installment #{n} of your treatment plan.',
        fr: 'Réglez l’échéance n° {n} de votre plan de traitement.',
      } as T,
      dueBadge: { en: 'Payment due', fr: 'Paiement à régler' } as T,
      // The cash: installment(s) + one stamp each - the retenue.
      amountToPay: { en: 'Amount to pay', fr: 'Montant à payer' } as T,
      asideAll: {
        en: 'Complete all {count} remaining installments in this payment flow.',
        fr: 'Réglez l’ensemble des {count} échéances restantes dans cette opération de paiement.',
      } as T,
      asideSingle: {
        en: 'Settle installment #{n} to keep the treatment plan moving.',
        fr: 'Réglez l’échéance n° {n} pour faire avancer le plan de traitement.',
      } as T,
      summary: { en: 'Payment summary', fr: 'Récapitulatif du paiement' } as T,
      scope: { en: 'Scope', fr: 'Portée' } as T,
      dueDate: { en: 'Due date', fr: 'Date d’échéance' } as T,
      pack: { en: 'Pack', fr: 'Pack' } as T,
      patient: { en: 'Patient', fr: 'Patient' } as T,
      doctor: { en: 'Doctor', fr: 'Praticien' } as T,
      order: { en: 'Order', fr: 'Commande' } as T,
      // Trust reassurance shown next to the payment action (requested
      // exact wording for the payment-provider review).
      secureNote: {
        en: 'Secure payment. Banking details are not stored on our platform.',
        fr: 'Paiement sécurisé. Les données bancaires ne sont pas stockées sur notre plateforme.',
      } as T,
      footCard: {
        en: 'Card payments are processed immediately. The next batch of treatment steps unlocks once the payment is confirmed.',
        fr: 'Les paiements par carte sont traités immédiatement. Le prochain lot d’étapes de traitement se débloque dès que le paiement est confirmé.',
      } as T,
      footBank: {
        en: 'After you submit, the clinic admin verifies the wire and confirms the payment. You will be notified once it lands.',
        fr: 'Après soumission, l’administrateur du cabinet vérifie le virement et confirme le paiement. Vous serez notifié dès sa réception.',
      } as T,
      footCash: {
        en: 'Cash payments are recorded by the clinic admin when they physically receive the funds.',
        fr: 'Les paiements en espèces sont enregistrés par l’administrateur du cabinet à la réception physique des fonds.',
      } as T,
      footDefault: {
        en: 'Choose an available payment method to continue.',
        fr: 'Choisissez un mode de paiement disponible pour continuer.',
      } as T,
      sectionAria: {
        en: 'Installment payment details',
        fr: 'Détails du paiement de l’échéance',
      } as T,
      scopeHeading: { en: 'Payment scope', fr: 'Portée du paiement' } as T,
      thisInstallment: { en: 'This installment', fr: 'Cette échéance' } as T,
      allRemaining: { en: 'All remaining', fr: 'Toutes les restantes' } as T,
      installmentsCount: { en: '{count} installments', fr: '{count} échéances' } as T,
      methodHeading: { en: 'Payment method', fr: 'Mode de paiement' } as T,
      methodCardDesc: { en: 'Instant confirmation', fr: 'Confirmation instantanée' } as T,
      methodBankDesc: { en: 'Upload your receipt', fr: 'Téléversez votre reçu' } as T,
      methodCashDesc: { en: 'Recorded by the clinic', fr: 'Enregistré par le cabinet' } as T,
      loadingOptionsDesc: {
        en: 'Checking the balance and available payment methods.',
        fr: 'Vérification du solde et des modes de paiement disponibles.',
      } as T,
      noBalanceTitle: { en: 'No balance due', fr: 'Aucun solde à régler' } as T,
      noBalanceDesc: {
        en: 'This installment has no payable balance, so payment options are hidden.',
        fr: 'Cette échéance n’a aucun solde à payer, les options de paiement sont donc masquées.',
      } as T,
      noAvailableMethodsTitle: {
        en: 'No payment option available',
        fr: 'Aucune option de paiement disponible',
      } as T,
      noAvailableMethodsDesc: {
        en: 'The available methods are not configured for this payment yet. Please contact the clinic admin.',
        fr: 'Les modes de paiement disponibles ne sont pas encore configurés pour ce paiement. Veuillez contacter l’administrateur du cabinet.',
      } as T,
      cardTitle: { en: 'Secure card payment', fr: 'Paiement par carte sécurisé' } as T,
      cardAllDesc: {
        en: 'The remaining installments are processed securely in sequence. If one fails, completed payments remain recorded.',
        fr: 'Les échéances restantes sont traitées en toute sécurité, l’une après l’autre. Si l’une échoue, les paiements déjà effectués restent enregistrés.',
      } as T,
      cardSingleDesc: {
        en: 'This installment is confirmed immediately after the payment succeeds.',
        fr: 'Cette échéance est confirmée immédiatement après la réussite du paiement.',
      } as T,
      btTitle: { en: 'Bank-transfer declaration', fr: 'Déclaration de virement bancaire' } as T,
      btDesc: {
        en: 'Add the bank reference and receipt so the clinic can identify and confirm your transfer.',
        fr: 'Ajoutez la référence bancaire et le reçu afin que le cabinet puisse identifier et confirmer votre virement.',
      } as T,
      bankRefLabel: { en: 'Bank reference', fr: 'Référence bancaire' } as T,
      optionalSuffix: { en: '(optional)', fr: '(facultatif)' } as T,
      bankRefPlaceholder: {
        en: 'SWIFT, transfer reference, or memo',
        fr: 'SWIFT, référence ou libellé',
      } as T,
      uploadReceiptTitle: {
        en: 'Upload bank-transfer receipt',
        fr: 'Téléverser le reçu de virement bancaire',
      } as T,
      uploadReceiptHint: {
        en: 'PDF, PNG, JPG, WEBP or HEIC · maximum 5 MB',
        fr: 'PDF, PNG, JPG, WEBP ou HEIC · 5 Mo maximum',
      } as T,
      chooseReceipt: { en: 'Click to choose a receipt', fr: 'Cliquez pour choisir un reçu' } as T,
      removeReceiptAria: { en: 'Remove receipt', fr: 'Retirer le reçu' } as T,
      receiptPreview: { en: 'Receipt preview', fr: 'Aperçu du reçu' } as T,
      receiptAlt: {
        en: 'Selected bank-transfer receipt',
        fr: 'Reçu de virement bancaire sélectionné',
      } as T,
      btNoteAll: {
        en: 'Make a single transfer of the amount above. The same reference and receipt will be attached to all {count} installment declarations.',
        fr: 'Faites un seul virement du montant ci-dessus. La même référence et le même reçu seront joints aux {count} déclarations d’échéance.',
      } as T,
      btAmountLabel: { en: 'Amount to transfer', fr: 'Montant à virer' } as T,
      btAmountWithholding: {
        en: 'Withholding tax of {amount} already deducted',
        fr: 'Retenue à la source de {amount} déjà déduite',
      } as T,
      btAmountStamp: {
        en: 'Stamp duty of {stamp} included',
        fr: 'Droit de timbre de {stamp} inclus',
      } as T,
      btAmountStampWithholding: {
        en: 'Stamp duty of {stamp} included, withholding tax of {amount} deducted',
        fr: 'Droit de timbre de {stamp} inclus, retenue à la source de {amount} déduite',
      } as T,
      btNoteSingle: {
        en: 'The clinic admin will review the receipt before confirming this installment.',
        fr: 'L’administrateur du cabinet examinera le reçu avant de confirmer cette échéance.',
      } as T,
      cashTitle: { en: 'Pay at the clinic', fr: 'Payer au cabinet' } as T,
      cashDesc: {
        en: 'Give the payment directly to the clinic. An admin will record it and unlock the related treatment steps.',
        fr: 'Remettez le paiement directement au cabinet. Un administrateur l’enregistrera et débloquera les étapes de traitement associées.',
      } as T,
      progress: {
        en: 'Processing installment {done}/{total}…',
        fr: 'Traitement de l’échéance {done}/{total}…',
      } as T,
      payTranches: { en: 'Pay {count} tranches', fr: 'Payer {count} échéances' } as T,
      payByCard: { en: 'Pay {amount} by card', fr: 'Payer {amount} par carte' } as T,
      submitDeclarations: {
        en: 'Submit {count} declarations',
        fr: 'Soumettre {count} déclarations',
      } as T,
      submitDeclaration: { en: 'Submit declaration', fr: 'Soumettre la déclaration' } as T,
      gotIt: { en: 'Got it', fr: 'Compris' } as T,
    },

    // quote-review.tsx
    review: {
      status: {
        draft: { en: 'Draft', fr: 'Brouillon' } as T,
        sent: { en: 'Sent — awaiting doctor', fr: 'Envoyé — en attente du praticien' } as T,
        approved: { en: 'Approved', fr: 'Approuvé' } as T,
        rejected: { en: 'Rejected', fr: 'Rejeté' } as T,
        canceled: { en: 'Canceled', fr: 'Annulé' } as T,
      },
      notPartOfWorkflow: {
        en: 'The quotation tab is not part of the design workflow.',
        fr: 'L’onglet devis ne fait pas partie du flux de conception.',
      } as T,
      loading: { en: 'Loading quotation…', fr: 'Chargement du devis…' } as T,
      noQuoteYet: {
        en: 'No quotation has been issued yet. Please check back soon.',
        fr: 'Aucun devis n’a encore été émis. Veuillez revenir plus tard.',
      } as T,
      patientFallback: { en: 'Patient', fr: 'Patient' } as T,
      patient: { en: 'Patient', fr: 'Patient' } as T,
      orderNum: { en: 'Order #{code}', fr: 'Commande n° {code}' } as T,
      createdDate: { en: 'Created {date}', fr: 'Créé le {date}' } as T,
      sentDate: { en: 'Sent {date}', fr: 'Envoyé le {date}' } as T,
      approvedDate: { en: 'Approved {date}', fr: 'Approuvé le {date}' } as T,
      rejectedDate: { en: 'Rejected {date}', fr: 'Rejeté le {date}' } as T,
      newQuote: { en: 'New quotation', fr: 'Nouveau devis' } as T,
      newQuoteDesc: {
        en: 'Pick a language and start a draft. You’ll attach a pack and split the total into tranches on the next screen.',
        fr: 'Choisissez une langue et commencez un brouillon. Vous associerez un pack et fractionnerez le total en échéances à l’écran suivant.',
      } as T,
      startQuote: { en: 'Start quotation', fr: 'Créer le devis' } as T,
      pricingTitle: { en: 'Pricing adjustments', fr: 'Ajustements tarifaires' } as T,
      pricingDesc: {
        en: 'Optional delivery fee and discount, applied on top of the pack price. Save before building the plan so the tranches split the right total.',
        fr: 'Frais de livraison et remise facultatifs, appliqués en plus du prix du pack. Enregistrez avant de construire le plan afin que les échéances répartissent le bon total.',
      } as T,
      deliveryFees: { en: 'Delivery fees ({currency})', fr: 'Frais de livraison ({currency})' } as T,
      discount: { en: 'Discount ({currency})', fr: 'Remise ({currency})' } as T,
      netToBill: { en: 'Net to bill', fr: 'Net à facturer' } as T,
      docLanguage: { en: 'Document language', fr: 'Langue du document' } as T,
      // Hint wraps the bold button name: "<before> <Regenerate PDF> <after>"
      regenHintBefore: {
        en: 'Pick another language and click',
        fr: 'Choisissez une autre langue puis cliquez sur',
      } as T,
      regenHintAfter: {
        en: 'to send the doctor a translated copy.',
        fr: 'pour envoyer une copie traduite au praticien.',
      } as T,
      notesToggle: { en: 'Notes & admin message', fr: 'Notes et message administrateur' } as T,
      hasContent: { en: '· has content', fr: '· contenu présent' } as T,
      notesDoctor: { en: 'Notes (visible to doctor)', fr: 'Notes (visibles par le praticien)' } as T,
      adminMessage: {
        en: 'Admin message (PDF, above totals)',
        fr: 'Message administrateur (PDF, au-dessus des totaux)',
      } as T,
      footerDraft: {
        en: 'Drafts stay editable until you send to the doctor.',
        fr: 'Les brouillons restent modifiables jusqu’à l’envoi au praticien.',
      } as T,
      footerSent: {
        en: 'Sent to the practitioner. You can still edit it: paid installments do not change.',
        fr: 'Envoyé au praticien. Vous pouvez encore le modifier : les échéances déjà payées ne changent pas.',
      } as T,
      footerApproved: {
        en: 'Accepted by the practitioner. You can still edit it: paid installments do not change.',
        fr: 'Accepté par le praticien. Vous pouvez encore le modifier : les échéances déjà payées ne changent pas.',
      } as T,
      footerLocked: {
        en: 'This quote was declined, so it can no longer be edited.',
        fr: 'Ce devis a été refusé : il ne peut plus être modifié.',
      } as T,
      confirmRecall: { en: 'Click again to confirm', fr: 'Cliquez à nouveau pour confirmer' } as T,
      recallToEdit: { en: 'Back to draft', fr: 'Repasser en brouillon' } as T,
      regeneratePdf: { en: 'Regenerate PDF', fr: 'Régénérer le PDF' } as T,
      generatePdf: { en: 'Generate PDF', fr: 'Générer le PDF' } as T,
      planFirstTitle: {
        en: 'Configure the payment plan (installments + step ranges) before sending. Open the pack panel below to set it up.',
        fr: 'Configurez le plan de paiement (échéances + plages d’étapes) avant l’envoi. Ouvrez le panneau du pack ci-dessous pour le paramétrer.',
      } as T,
      planFirst: { en: 'Configure plan first', fr: 'Configurez d’abord le plan' } as T,
      sendToDoctor: { en: 'Send to doctor', fr: 'Envoyer au praticien' } as T,
      pdfError: {
        en: 'Could not download the PDF — please try again.',
        fr: 'Impossible de télécharger le PDF — veuillez réessayer.',
      } as T,
      pendingTitle: { en: 'Quotation pending', fr: 'Devis en attente' } as T,
      pendingDesc: {
        en: 'The team is still finalising the pack for your treatment. You’ll be notified once it’s ready to review.',
        fr: 'L’équipe finalise encore le pack de votre traitement. Vous serez notifié dès qu’il sera prêt à être consulté.',
      } as T,
      readIn: { en: 'Read this quote in', fr: 'Lire ce devis en' } as T,
      currently: { en: 'Currently: {lang}', fr: 'Actuellement : {lang}' } as T,
      pickDifferent: {
        en: 'Pick a different language to request another version.',
        fr: 'Choisissez une autre langue pour demander une autre version.',
      } as T,
      regenDownload: { en: 'Regenerate & download', fr: 'Régénérer et télécharger' } as T,
      fromTeam: { en: 'From the team', fr: 'De la part de l’équipe' } as T,
      notes: { en: 'Notes', fr: 'Notes' } as T,
      youRejected: {
        en: 'You rejected this quotation',
        fr: 'Vous avez rejeté ce devis',
      } as T,
    },
  },

  // ─── Treatment fee dialogs ────────────────────────────────────────
  feeUi: {
    // treatment-fee-payment-dialog.tsx — method tiles (keyed by MethodKey)
    methods: {
      bank_transfer: {
        label: { en: 'Bank transfer', fr: 'Virement bancaire' } as T,
        description: {
          en: 'Transfer to the clinic account, then upload your receipt. An admin will confirm once the funds land.',
          fr: 'Effectuez le virement vers le compte du cabinet, puis téléversez votre reçu. Un administrateur confirmera dès réception des fonds.',
        } as T,
      },
      card: {
        label: { en: 'Card payment', fr: 'Paiement par carte' } as T,
        description: {
          en: 'Pay online on the secure ClicToPay page. The fee is marked paid as soon as the payment succeeds, and your invoice is e-mailed to you.',
          fr: 'Payez en ligne sur la page sécurisée ClicToPay. Les honoraires sont marqués payés dès la réussite du paiement, et votre facture vous est envoyée par e-mail.',
        } as T,
        // On a paid supplemental request (a child order): no « honoraires ».
        descriptionSupplemental: {
          en: 'Pay online on the secure ClicToPay page. The request is marked paid as soon as the payment succeeds, and your invoice is e-mailed to you.',
          fr: 'Payez en ligne sur la page sécurisée ClicToPay. La demande est marquée payée dès la réussite du paiement, et votre facture vous est envoyée par e-mail.',
        } as T,
      },
      cash: {
        label: { en: 'Cash (admin)', fr: 'Espèces (admin)' } as T,
        description: {
          en: 'Recorded in-clinic by an admin. Stamps the fee as paid right away.',
          fr: 'Enregistré au cabinet par un administrateur. Marque immédiatement les honoraires comme payés.',
        } as T,
        descriptionSupplemental: {
          en: 'Recorded in-clinic by an admin. Stamps the request as paid right away.',
          fr: 'Enregistré au cabinet par un administrateur. Marque immédiatement la demande comme payée.',
        } as T,
      },
      cheque: {
        label: { en: 'Cheque (admin)', fr: 'Chèque (admin)' } as T,
        description: {
          en: 'A cheque received by the practice, recorded by an admin. Stamps the fee as paid right away.',
          fr: 'Chèque reçu au cabinet, enregistré par un administrateur. Marque immédiatement les honoraires comme payés.',
        } as T,
        descriptionSupplemental: {
          en: 'A cheque received by the practice, recorded by an admin. Stamps the request as paid right away.',
          fr: 'Chèque reçu au cabinet, enregistré par un administrateur. Marque immédiatement la demande comme payée.',
        } as T,
      },
    },

    payDialog: {
      title: { en: 'Pay treatment fee', fr: 'Payer les honoraires de traitement' } as T,
      orderCode: { en: 'Order {code}', fr: 'Commande {code}' } as T,
      deductedFromPack: {
        en: 'This study (excl. tax) will be deducted from the price of this case’s pack.',
        fr: 'Cette étude (hors TVA) sera déduite du prix du forfait de ce cas.',
      } as T,
      // The headline: fee (+ CBCT) TTC + droit de timbre - retenue.
      amountToPay: { en: 'Amount to pay', fr: 'Montant à payer' } as T,
      // Breakdown lines shown when the order carries a CBCT supplement
      // (then the stamp, the retenue and the amount to pay).
      breakdownBase: {
        en: 'Treatment fee (incl. tax)',
        fr: 'Honoraires de traitement (TTC)',
      } as T,
      breakdownCbct: { en: 'CBCT supplement (incl. tax)', fr: 'Supplément CBCT (TTC)' } as T,
      feeIntro: {
        en: 'The professional fee must be settled before the treatment plan can be prepared.',
        fr: 'Les honoraires professionnels doivent être réglés avant la préparation du plan de traitement.',
      } as T,
      footnoteBank: {
        en: 'After you upload the receipt, an admin confirms the transfer once the funds land.',
        fr: 'Après le téléversement du reçu, un administrateur confirme le virement dès réception des fonds.',
      } as T,
      footnoteDefault: {
        en: 'Settling this fee unblocks the treatment plan for this order.',
        fr: 'Le règlement de ces honoraires débloque le plan de traitement de cette commande.',
      } as T,
      // Trust reassurance shown next to the payment action (requested
      // exact wording for the payment-provider review).
      secureNote: {
        en: 'Secure payment. Banking details are not stored on our platform.',
        fr: 'Paiement sécurisé. Les données bancaires ne sont pas stockées sur notre plateforme.',
      } as T,
      regionAria: { en: 'Payment details', fr: 'Détails du paiement' } as T,
      methodHeading: { en: 'Payment method', fr: 'Mode de paiement' } as T,
      loadingDefaultsDesc: {
        en: 'Checking the configured treatment fee and available payment methods.',
        fr: 'Vérification des honoraires configurés et des modes de paiement disponibles.',
      } as T,
      noAmountTitle: {
        en: 'No treatment fee balance due',
        fr: 'Aucun solde d’honoraires à régler',
      } as T,
      noAmountDesc: {
        en: 'This order has no payable treatment-fee balance, so payment options are hidden.',
        fr: 'Cette commande n’a aucun solde d’honoraires à payer, les options de paiement sont donc masquées.',
      } as T,
      noAvailableMethodsTitle: {
        en: 'No payment option available',
        fr: 'Aucune option de paiement disponible',
      } as T,
      noAvailableMethodsDesc: {
        en: 'The available methods are not configured for this order yet. Please contact the clinic admin.',
        fr: 'Les modes de paiement disponibles ne sont pas encore configurés pour cette commande. Veuillez contacter l’administrateur du cabinet.',
      } as T,
      uploadReceiptTitle: {
        en: 'Upload bank-transfer receipt',
        fr: 'Téléverser le reçu de virement bancaire',
      } as T,
      uploadReceiptHint: {
        en: 'Once the wire is sent, upload the bank’s receipt / proof. Accepted: PDF, JPG, PNG · max 10 MB.',
        fr: 'Une fois le virement effectué, téléversez le reçu / justificatif bancaire. Formats acceptés : PDF, JPG, PNG · 10 Mo max.',
      } as T,
      pickFile: { en: 'Click to pick a file', fr: 'Cliquez pour choisir un fichier' } as T,
      removeFileAria: { en: 'Remove file', fr: 'Retirer le fichier' } as T,
      previewConfirm: {
        en: 'Preview — confirm this is the right receipt before submitting',
        fr: 'Aperçu — vérifiez qu’il s’agit du bon reçu avant de soumettre',
      } as T,
      previewAlt: { en: 'Selected receipt preview', fr: 'Aperçu du reçu sélectionné' } as T,
      uploadReceiptBtn: { en: 'Upload receipt', fr: 'Téléverser le reçu' } as T,
      recordCashBtn: {
        en: 'Record cash payment',
        fr: 'Enregistrer le paiement en espèces',
      } as T,
      recordChequeBtn: {
        en: 'Record cheque payment',
        fr: 'Enregistrer le paiement par chèque',
      } as T,
      // Under the method tiles: every payment produces an invoice.
      invoiceNote: {
        en: 'Once paid, an invoice is issued and sent to you by e-mail.',
        fr: 'Une fois le paiement reçu, une facture est émise et vous est envoyée par e-mail.',
      } as T,
      payAmountBtn: { en: 'Pay {amount}', fr: 'Payer {amount}' } as T,
      changeBtn: { en: 'Change', fr: 'Changer' } as T,
      // A paid supplemental request (a child order), on the fee rails.
      titleSupplemental: {
        en: 'Pay for the request: {kind}',
        fr: 'Régler la demande : {kind}',
      } as T,
      descriptionSupplemental: {
        en: 'Request {code}. Production starts once the payment is received.',
        fr: 'Demande {code}. La fabrication démarre dès le paiement reçu.',
      } as T,
      feeIntroSupplemental: {
        en: 'This request is chargeable. Production starts once the payment is received.',
        fr: 'Cette demande est payante. La fabrication démarre dès le paiement reçu.',
      } as T,
      footnoteSupplemental: {
        en: 'An invoice is issued for each payment.',
        fr: 'Une facture est émise pour chaque paiement.',
      } as T,
      /** The due line of a child's recorded payment (instead of withholdingUi.dueFee). */
      dueSupplemental: { en: '{kind} (incl. VAT)', fr: '{kind} (TTC)' } as T,
      /** Under the refusal reason: what the refused transfer declared (history only). */
      refusedDeclared: { en: 'Refused transfer: {amount}', fr: 'Virement refusé : {amount}' } as T,
      /** Under figures kept from a declaration awaiting the lab. */
      keptDeclared: {
        en: 'The amount the practitioner declared is kept.',
        fr: 'Le montant déclaré par le praticien est conservé.',
      } as T,
      // GET …/treatment-fee/due failed: nothing can be paid without it.
      dueLoadErrorTitle: {
        en: 'The amount to pay could not be loaded',
        fr: 'Impossible de charger le montant à payer',
      } as T,
      dueLoadErrorDesc: {
        en: 'Check your connection, then try again.',
        fr: 'Vérifiez votre connexion, puis réessayez.',
      } as T,
      dueLoadRetry: { en: 'Try again', fr: 'Réessayer' } as T,
      // An admin's record over a refused declaration whose amount differs
      // from today's: which amount was received.
      recordSource: {
        label: { en: 'Amount received', fr: 'Montant reçu' } as T,
        declared: {
          en: 'Declared amount (refused transfer): {amount}',
          fr: 'Montant déclaré (virement refusé) : {amount}',
        } as T,
        live: { en: 'Current amount: {amount}', fr: 'Montant actuel : {amount}' } as T,
      },
    },

    // components/payments/bank-transfer-instructions.tsx — bank details panel
    // (treatment fee and pack installment transfers)
    bank: {
      notConfiguredTitle: {
        en: 'Bank account not configured yet',
        fr: 'Compte bancaire non configuré',
      } as T,
      // "<before> <Account → Billing settings> <after>"
      notConfiguredBefore: {
        en: 'The clinic admin needs to fill in the bank details under',
        fr: 'L’administrateur du cabinet doit renseigner les coordonnées bancaires sous',
      } as T,
      notConfiguredPath: {
        en: 'Account → Billing settings',
        fr: 'Compte → Paramètres de facturation',
      } as T,
      notConfiguredAfter: {
        en: 'before bank transfers can be paid this way. Please contact support — or pick Card / Cash instead.',
        fr: 'avant de pouvoir payer par virement bancaire. Veuillez contacter l’assistance — ou choisissez Carte / Espèces.',
      } as T,
      whereTitle: { en: 'Where to send the money', fr: 'Où envoyer les fonds' } as T,
      whereDesc: {
        en: 'Copy each field into your bank app. Include the payment reference so we can match the wire to your order.',
        fr: 'Copiez chaque champ dans votre application bancaire. Indiquez la référence de paiement afin que nous puissions associer le virement à votre commande.',
      } as T,
      beneficiary: { en: 'Beneficiary', fr: 'Bénéficiaire' } as T,
      address: { en: 'Address', fr: 'Adresse' } as T,
      bankName: { en: 'Bank', fr: 'Banque' } as T,
      accountHolder: { en: 'Account holder', fr: 'Titulaire du compte' } as T,
      iban: { en: 'IBAN', fr: 'IBAN' } as T,
      rib: { en: 'RIB', fr: 'RIB' } as T,
      swift: { en: 'SWIFT / BIC', fr: 'SWIFT / BIC' } as T,
      amountToTransfer: { en: 'Amount to transfer', fr: 'Montant à virer' } as T,
      // Under the amount to transfer: how it is made up.
      amountNetNote: {
        en: '{due} due minus {withheld} withholding tax',
        fr: '{due} dus moins {withheld} de retenue à la source',
      } as T,
      amountStampNote: {
        en: '{due} due plus {stamp} stamp duty',
        fr: '{due} dus plus {stamp} de droit de timbre',
      } as T,
      amountStampNetNote: {
        en: '{due} due plus {stamp} stamp duty, minus {withheld} withholding tax',
        fr: '{due} dus plus {stamp} de droit de timbre, moins {withheld} de retenue à la source',
      } as T,
      paymentReference: { en: 'Payment reference', fr: 'Référence de paiement' } as T,
      copiedToast: { en: '{label} copied', fr: '{label} copié' } as T,
      copyAria: { en: 'Copy {label}', fr: 'Copier {label}' } as T,
      copyError: {
        en: 'Could not copy — please copy manually.',
        fr: 'Impossible de copier — veuillez copier manuellement.',
      } as T,
      copied: { en: 'Copied', fr: 'Copié' } as T,
      copy: { en: 'Copy', fr: 'Copier' } as T,
    },

    // treatment-fee-receipt-dialog.tsx — the dentist's transfer proof
    // (« justificatif »), confirmed by an admin. "Reçu" is the lab's own
    // receipt (FAC-… / TF-…), never this file.
    receiptDialog: {
      title: { en: 'Bank transfer proof', fr: 'Justificatif de virement' } as T,
      orderCode: { en: 'Order {code}', fr: 'Commande {code}' } as T,
      summary: { en: 'Payment summary', fr: 'Récapitulatif du paiement' } as T,
      patient: { en: 'Patient', fr: 'Patient' } as T,
      doctor: { en: 'Doctor', fr: 'Praticien' } as T,
      amount: { en: 'Amount', fr: 'Montant' } as T,
      method: { en: 'Method', fr: 'Mode' } as T,
      submitted: { en: 'Submitted', fr: 'Soumis le' } as T,
      paid: { en: 'Paid on', fr: 'Payé le' } as T,
      receipt: { en: 'File', fr: 'Fichier' } as T,
      confirmHint: {
        en: 'Confirming will mark the treatment fee as paid, unblock the treatment plan and issue the invoice, e-mailed to the practitioner. This action is logged with your admin user id.',
        fr: 'La confirmation marquera les honoraires de traitement comme payés, débloquera le plan de traitement et émettra la facture, envoyée au praticien par e-mail. Cette action est journalisée avec votre identifiant administrateur.',
      } as T,
      withheld: { en: 'Withholding tax ({rate} %)', fr: 'Retenue à la source ({rate} %)' } as T,
      withheldNoRate: { en: 'Withholding tax', fr: 'Retenue à la source' } as T,
      amountPaid: { en: 'Amount paid', fr: 'Montant versé' } as T,
      confirmBtn: { en: 'Confirm payment', fr: 'Confirmer le paiement' } as T,
      lightboxAlt: {
        en: 'Bank transfer proof for {code}',
        fr: 'Justificatif de virement — {code}',
      } as T,
      lightboxCaption: {
        en: '{code} — bank transfer proof',
        fr: '{code} — justificatif de virement',
      } as T,
      noReceiptTitle: { en: 'No proof attached', fr: 'Aucun justificatif joint' } as T,
      noReceiptDesc: {
        en: 'The doctor recorded a bank-transfer intent but did not upload a proof file.',
        fr: 'Le praticien a déclaré un virement bancaire mais n’a pas téléversé de justificatif.',
      } as T,
      iframeTitle: { en: 'Proof — {name}', fr: 'Justificatif — {name}' } as T,
      openFullAria: {
        en: 'Open the proof in full view',
        fr: 'Ouvrir le justificatif en plein écran',
      } as T,
      receiptImgAlt: {
        en: 'Bank transfer proof {name}',
        fr: 'Justificatif de virement {name}',
      } as T,
      loadErrorTitle: {
        en: 'Couldn’t load the proof',
        fr: 'Impossible de charger le justificatif',
      } as T,
      noPreviewTitle: { en: 'Preview not available', fr: 'Aperçu indisponible' } as T,
      loadErrorDesc: {
        en: 'The image couldn’t be loaded inline. Download to inspect the proof.',
        fr: 'L’image n’a pas pu être chargée. Téléchargez-la pour examiner le justificatif.',
      } as T,
      noPreviewDesc: {
        en: 'This file format can’t be previewed in the browser. Download to inspect it.',
        fr: 'Ce format de fichier ne peut pas être prévisualisé dans le navigateur. Téléchargez-le pour l’examiner.',
      } as T,
      downloadReceipt: { en: 'Download the proof', fr: 'Télécharger le justificatif' } as T,
      openInNewTab: { en: 'Open in new tab', fr: 'Ouvrir dans un nouvel onglet' } as T,
      zoomIn: { en: 'Enlarge', fr: 'Agrandir' } as T,
      pdfMobileHint: {
        en: 'If the PDF preview stays blank on this device, open it in a new tab.',
        fr: 'Si l’aperçu PDF reste vide sur cet appareil, ouvrez-le dans un nouvel onglet.',
      } as T,
    },
  },

  // ─── ZIP upload dialog (zip-upload-dialog.tsx) ───────────────────
  zipUi: {
    defaultTitle: { en: 'Upload ZIP bundle', fr: 'Téléverser une archive ZIP' } as T,
    chooseFile: { en: 'Choose a ZIP file', fr: 'Choisir un fichier ZIP' } as T,
    chooseHint: {
      en: 'Up to {n} GB — fits a full CBCT / DICOM volume. We scan it for executables and unsafe filenames before it uploads.',
      fr: 'Jusqu’à {n} Go — suffisant pour un volume CBCT / DICOM complet. Nous y recherchons exécutables et noms de fichiers dangereux avant le téléversement.',
    } as T,
    scanning: { en: 'Scanning {name}…', fr: 'Analyse de {name}…' } as T,
    validateError: {
      en: 'Couldn’t validate this file',
      fr: 'Impossible de valider ce fichier',
    } as T,
    blockedSummary: {
      en: 'Upload blocked — issues found',
      fr: 'Téléversement bloqué — problèmes détectés',
    } as T,
    warningsOne: {
      en: 'Looks OK with 1 warning',
      fr: 'Semble correct avec 1 avertissement',
    } as T,
    warningsMany: {
      en: 'Looks OK with {count} warnings',
      fr: 'Semble correct avec {count} avertissements',
    } as T,
    filesOne: {
      en: '1 file inside · safe to upload',
      fr: '1 fichier à l’intérieur · téléversement sûr',
    } as T,
    filesMany: {
      en: '{count} files inside · safe to upload',
      fr: '{count} fichiers à l’intérieur · téléversement sûr',
    } as T,
    contents: { en: 'Contents ({count})', fr: 'Contenu ({count})' } as T,
    size: { en: 'Size', fr: 'Taille' } as T,
    emptyArchive: { en: 'The archive is empty.', fr: 'L’archive est vide.' } as T,
    firstEntries: {
      en: 'Showing first 250 of {count} entries',
      fr: 'Affichage des 250 premières entrées sur {count}',
    } as T,
    pickAnother: { en: 'Pick another file', fr: 'Choisir un autre fichier' } as T,
    uploadBtn: { en: 'Upload ZIP', fr: 'Téléverser le ZIP' } as T,
    // Audit-engine messages (thrown / listed in the result panel)
    audit: {
      tooBig: {
        en: 'File is {size}; the limit is {limit}.',
        fr: 'Le fichier fait {size} ; la limite est de {limit}.',
      } as T,
      badSignature: {
        en: 'This file does not look like a real ZIP archive (signature mismatch). Refusing to upload.',
        fr: 'Ce fichier ne semble pas être une véritable archive ZIP (signature non conforme). Téléversement refusé.',
      } as T,
      noEocd: {
        en: 'End-of-Central-Directory record not found — the archive may be corrupt.',
        fr: 'Enregistrement de fin de répertoire central introuvable — l’archive est peut-être corrompue.',
      } as T,
      tooManyEntries: {
        en: 'Refusing to scan an archive with {count} entries.',
        fr: 'Analyse refusée pour une archive déclarant {count} entrées.',
      } as T,
      pathTraversal: {
        en: 'Path traversal attempted: "{name}"',
        fr: 'Tentative de traversée de répertoires : « {name} »',
      } as T,
      absolutePath: { en: 'Absolute path: "{name}"', fr: 'Chemin absolu : « {name} »' } as T,
      nulByte: {
        en: 'NUL byte in filename: "{name}"',
        fr: 'Octet NUL dans le nom de fichier : « {name} »',
      } as T,
      executable: {
        en: 'Executable file inside: "{name}" (.{ext})',
        fr: 'Fichier exécutable détecté : « {name} » (.{ext})',
      } as T,
      osMetadata: {
        en: 'OS metadata included: "{name}"',
        fr: 'Métadonnées système incluses : « {name} »',
      } as T,
      zipBomb: {
        en: 'Suspicious compression ratio ({ratio}× expansion). Refusing to upload.',
        fr: 'Taux de compression suspect (expansion ×{ratio}). Téléversement refusé.',
      } as T,
    },
  },

  // ─── /dashboard/orders/new ───────────────────────────────────────
  // The page only composes <OrderWizard /> (translated via its own
  // namespaces) — no page-level strings exist today. Kept so the
  // namespace is reserved for future page chrome.
  newOrderPage: {},

  // ─── /dashboard/payments/mine ────────────────────────────────────
  // Pure server-side redirect to /dashboard/payments/history — no
  // user-facing strings. Namespace reserved.
  myPayments: {},

  // ─── Users admin (src/components/users/*) ────────────────────────
  usersUi: {
    // UserRole enum → display label (shared by all users surfaces)
    roles: {
      admin: { en: 'Administrator', fr: 'Administrateur' } as T,
      dentist: { en: 'Dentist', fr: 'Praticien' } as T,
      designer: { en: 'Designer', fr: 'Designer' } as T,
      super_admin: { en: 'Super Admin', fr: 'Super administrateur' } as T,
      technician: { en: 'Technician', fr: 'Technicienne' } as T,
    },
    // VerificationStatus enum → display label
    verification: {
      pending: { en: 'Pending', fr: 'En attente' } as T,
      approved: { en: 'Approved', fr: 'Approuvé' } as T,
      rejected: { en: 'Rejected', fr: 'Rejeté' } as T,
    },
    statusActive: { en: 'Active', fr: 'Actif' } as T,
    statusBlocked: { en: 'Blocked', fr: 'Bloqué' } as T,
    never: { en: 'Never', fr: 'Jamais' } as T,
    fullNameRequired: { en: 'Full Name *', fr: 'Nom complet *' } as T,
    phone: { en: 'Phone', fr: 'Téléphone' } as T,
    email: { en: 'Email', fr: 'E-mail' } as T,
    role: { en: 'Role', fr: 'Rôle' } as T,
    selectRole: { en: 'Select role', fr: 'Sélectionner un rôle' } as T,
    emailVerified: { en: 'Email Verified', fr: 'E-mail vérifié' } as T,
    userId: { en: 'User ID', fr: 'Identifiant utilisateur' } as T,
    memberSince: { en: 'Member since', fr: 'Membre depuis' } as T,
    lastLogin: { en: 'Last login', fr: 'Dernière connexion' } as T,
    reset: { en: 'Reset', fr: 'Réinitialiser' } as T,
    newPassword: { en: 'New Password', fr: 'Nouveau mot de passe' } as T,
    keepPasswordHint: {
      en: 'Leave blank to keep current password',
      fr: 'Laissez vide pour conserver le mot de passe actuel',
    } as T,

    // clinic-view-dialog.tsx
    clinicView: {
      srTitle: { en: 'Clinic Details', fr: 'Détails du cabinet' } as T,
      srDesc: {
        en: 'Read-only view of {name}',
        fr: 'Vue en lecture seule de {name}',
      } as T,
      contact: { en: 'Contact', fr: 'Contact' } as T,
      // Clinic "Matricule fiscal" (doctor tax id) — shown on invoices.
      taxId: { en: 'Tax registration number', fr: 'Matricule fiscal' } as T,
      location: { en: 'Location', fr: 'Localisation' } as T,
      city: { en: 'City', fr: 'Ville' } as T,
      gps: { en: 'GPS', fr: 'GPS' } as T,
      openInMaps: { en: 'Open in Maps', fr: 'Ouvrir dans Maps' } as T,
      about: { en: 'About', fr: 'À propos' } as T,
      noDetails: {
        en: 'No additional details available.',
        fr: 'Aucune information supplémentaire disponible.',
      } as T,
      readOnly: { en: 'Read-only view', fr: 'Vue en lecture seule' } as T,
      call: { en: 'Call', fr: 'Appeler' } as T,
      sendEmail: { en: 'Send email', fr: 'Envoyer un e-mail' } as T,
    },

    // user-detail-sheet.tsx
    sheet: {
      srTitle: { en: 'Edit User', fr: 'Modifier l’utilisateur' } as T,
      srDesc: {
        en: 'Edit user profile, account settings, clinic info and schedule',
        fr: 'Modifier le profil, les paramètres du compte, les informations du cabinet et les horaires',
      } as T,
      tabProfile: { en: 'Profile', fr: 'Profil' } as T,
      tabAccount: { en: 'Account', fr: 'Compte' } as T,
      tabClinic: { en: 'Clinic', fr: 'Cabinet' } as T,
      tabSchedule: { en: 'Schedule', fr: 'Horaires' } as T,
      profilePicture: { en: 'Profile Picture', fr: 'Photo de profil' } as T,
      avatarHint: { en: 'JPG, PNG or GIF · max 5 MB', fr: 'JPG, PNG ou GIF · 5 Mo max' } as T,
      upload: { en: 'Upload', fr: 'Téléverser' } as T,
      identity: { en: 'Identity', fr: 'Identité' } as T,
      fullNamePh: { en: 'Full name', fr: 'Nom complet' } as T,
      security: { en: 'Security', fr: 'Sécurité' } as T,
      saving: { en: 'Saving…', fr: 'Enregistrement…' } as T,
      saveProfile: { en: 'Save Profile', fr: 'Enregistrer le profil' } as T,
      permissions: { en: 'Permissions', fr: 'Permissions' } as T,
      verifiedFeatures: {
        en: 'Grant access to email-verified features',
        fr: 'Donner accès aux fonctionnalités réservées aux e-mails vérifiés',
      } as T,
      currentStatus: { en: 'Current Status', fr: 'Statut actuel' } as T,
      account: { en: 'Account', fr: 'Compte' } as T,
      verificationLabel: { en: 'Verification', fr: 'Vérification' } as T,
      timeline: { en: 'Timeline', fr: 'Historique' } as T,
      lastUpdated: { en: 'Last updated', fr: 'Dernière mise à jour' } as T,
      saveAccount: {
        en: 'Save Account Settings',
        fr: 'Enregistrer les paramètres du compte',
      } as T,
      noClinicTitle: { en: 'No clinic profile yet', fr: 'Aucun profil de cabinet pour le moment' } as T,
      noClinicDesc: {
        en: 'Fill in the form below to create a clinic profile for this dentist.',
        fr: 'Remplissez le formulaire ci-dessous pour créer un profil de cabinet pour ce praticien.',
      } as T,
      clinicInfo: { en: 'Clinic Information', fr: 'Informations du cabinet' } as T,
      clinicNameRequired: { en: 'Clinic Name *', fr: 'Nom du cabinet *' } as T,
      clinicNamePh: { en: 'Smile Dental Clinic', fr: 'Cabinet dentaire Sourire' } as T,
      address: { en: 'Address', fr: 'Adresse' } as T,
      addressPh: { en: '123 Main Street', fr: '123 rue Principale' } as T,
      city: { en: 'City', fr: 'Ville' } as T,
      country: { en: 'Country', fr: 'Pays' } as T,
      countryPh: { en: 'Tunisia', fr: 'Tunisie' } as T,
      // Clinic "Matricule fiscal" (doctor tax id) — admin-editable; on invoices.
      taxId: { en: 'Tax registration number', fr: 'Matricule fiscal' } as T,
      taxIdPh: { en: '1234567/A/M/000', fr: '1234567/A/M/000' } as T,
      contact: { en: 'Contact', fr: 'Contact' } as T,
      clinicEmailPh: { en: 'clinic@example.com', fr: 'cabinet@exemple.com' } as T,
      about: { en: 'About', fr: 'À propos' } as T,
      description: { en: 'Description', fr: 'Description' } as T,
      descriptionPh: {
        en: 'Describe the clinic, specialties, services…',
        fr: 'Décrivez le cabinet, les spécialités, les services…',
      } as T,
      locationTitle: { en: 'Location', fr: 'Localisation' } as T,
      locationHint: {
        en: 'Click “Pick Location” to open the map and select the clinic’s exact GPS coordinates.',
        fr: 'Cliquez sur « Choisir l’emplacement » pour ouvrir la carte et sélectionner les coordonnées GPS exactes du cabinet.',
      } as T,
      saveClinic: { en: 'Save Clinic Info', fr: 'Enregistrer les informations du cabinet' } as T,
      createClinic: { en: 'Create Clinic', fr: 'Créer le cabinet' } as T,
      workingHours: { en: 'Working Hours', fr: 'Horaires de travail' } as T,
      workingHoursHint: {
        en: 'Set open & close times for each day. Toggle the switch off to mark a day as closed.',
        fr: 'Définissez les heures d’ouverture et de fermeture pour chaque jour. Désactivez l’interrupteur pour marquer un jour comme fermé.',
      } as T,
      day: { en: 'Day', fr: 'Jour' } as T,
      opens: { en: 'Opens', fr: 'Ouverture' } as T,
      closes: { en: 'Closes', fr: 'Fermeture' } as T,
      open: { en: 'Open', fr: 'Ouvert' } as T,
      weekend: { en: 'weekend', fr: 'week-end' } as T,
      restDay: { en: 'Rest day — closed', fr: 'Jour de repos — fermé' } as T,
      saveSchedule: { en: 'Save Schedule', fr: 'Enregistrer les horaires' } as T,
      dismiss: { en: 'Dismiss', fr: 'Ignorer' } as T,
      // toasts
      imagesOnly: { en: 'Images only', fr: 'Images uniquement' } as T,
      maxFive: { en: 'Max 5 MB', fr: '5 Mo maximum' } as T,
      profileSaved: { en: 'Profile saved successfully.', fr: 'Profil enregistré avec succès.' } as T,
      accountSaved: { en: 'Account settings saved.', fr: 'Paramètres du compte enregistrés.' } as T,
      clinicSaved: { en: 'Clinic info saved.', fr: 'Informations du cabinet enregistrées.' } as T,
      clinicCreated: { en: 'Clinic profile created.', fr: 'Profil de cabinet créé.' } as T,
      scheduleSaved: { en: 'Schedule saved successfully.', fr: 'Horaires enregistrés avec succès.' } as T,
    },

    // Zod validation messages (user-detail-sheet.tsx schemas)
    validation: {
      min2: { en: 'At least 2 characters', fr: 'Au moins 2 caractères' } as T,
      // The server caps fullName at 120 (it is snapshotted into production rows).
      max120: { en: 'At most 120 characters', fr: '120 caractères au maximum' } as T,
      min8: { en: 'At least 8 characters', fr: 'Au moins 8 caractères' } as T,
      clinicNameRequired: {
        en: 'Clinic name is required',
        fr: 'Le nom du cabinet est obligatoire',
      } as T,
      taxIdMax: {
        en: 'Tax id must be 60 characters or fewer',
        fr: 'Le matricule fiscal doit comporter au maximum 60 caractères',
      } as T,
    },

    // Day-of-week labels (user-detail-sheet.tsx schedule grid)
    days: {
      monday: { label: { en: 'Monday', fr: 'Lundi' } as T, short: { en: 'Mo', fr: 'Lu' } as T },
      tuesday: { label: { en: 'Tuesday', fr: 'Mardi' } as T, short: { en: 'Tu', fr: 'Ma' } as T },
      wednesday: { label: { en: 'Wednesday', fr: 'Mercredi' } as T, short: { en: 'We', fr: 'Me' } as T },
      thursday: { label: { en: 'Thursday', fr: 'Jeudi' } as T, short: { en: 'Th', fr: 'Je' } as T },
      friday: { label: { en: 'Friday', fr: 'Vendredi' } as T, short: { en: 'Fr', fr: 'Ve' } as T },
      saturday: { label: { en: 'Saturday', fr: 'Samedi' } as T, short: { en: 'Sa', fr: 'Sa' } as T },
      sunday: { label: { en: 'Sunday', fr: 'Dimanche' } as T, short: { en: 'Su', fr: 'Di' } as T },
    },

    // user-dialogs.tsx — create
    createDialog: {
      title: { en: 'Create New User', fr: 'Créer un nouvel utilisateur' } as T,
      desc: { en: 'Add a new user to the system', fr: 'Ajouter un nouvel utilisateur au système' } as T,
      emailRequired: { en: 'Email *', fr: 'E-mail *' } as T,
      passwordRequired: { en: 'Password *', fr: 'Mot de passe *' } as T,
      creating: { en: 'Creating...', fr: 'Création…' } as T,
      createBtn: { en: 'Create User', fr: 'Créer l’utilisateur' } as T,
    },

  },

  // ─── Welcome gift, once per practitioner (src/components/welcome-gift/*)
  // FR is the owner's source copy, EN its translation. No rich text in
  // the dictionary: bold / struck / hero parts are separate keys
  // composed in JSX (…Before / …Strong / …After). Amounts are never
  // written here — they come from billing settings or the order.
  // The base keys are the copy for a practitioner's FIRST case; `later`
  // holds the variant for a gift on a later case (a current
  // practitioner's next case). Copy that fits both is neutral.
  welcomeGift: {
    // welcome-gift-dialog.tsx — thank-you card after the gifted submit
    dialog: {
      eyebrow: { en: 'Welcome to Oralign!', fr: 'Bienvenue chez Oralign !' } as T,
      title: { en: 'Congratulations, Doctor!', fr: 'Félicitations, Docteur !' } as T,
      // Body when the gift covers CBCT + treatment
      cbct: {
        bodyBefore: {
          en: 'To celebrate our new partnership, we are delighted to cover the',
          fr: 'Pour célébrer notre nouvelle collaboration, nous avons le plaisir de vous offrir les frais de',
        } as T,
        bodyStrong: { en: 'CBCT and treatment fees', fr: 'CBCT et de traitement' } as T,
        bodyAfter: { en: 'for your first case.', fr: 'de votre premier cas.' } as T,
      },
      // Body when only the treatment fee is covered
      treatment: {
        bodyBefore: {
          en: 'To celebrate our new partnership, we are delighted to cover the',
          fr: 'Pour célébrer notre nouvelle collaboration, nous avons le plaisir de vous offrir les',
        } as T,
        bodyStrong: { en: 'treatment fee', fr: 'frais de traitement' } as T,
        bodyAfter: { en: 'for your first case.', fr: 'de votre premier cas.' } as T,
      },
      section: { en: 'Your welcome privilege', fr: 'Votre privilège de bienvenue' } as T,
      rowCbct: { en: 'CBCT', fr: 'CBCT' } as T,
      rowTreatment: { en: 'Treatment', fr: 'Traitement' } as T,
      free: { en: 'Free', fr: 'Offert' } as T,
      originalPrice: { en: 'Original price', fr: 'Prix initial' } as T,
      // "Vous bénéficiez de {total} offerts." — {total} is the hero element
      totalBefore: { en: "That's", fr: 'Vous bénéficiez de' } as T,
      totalAfter: { en: 'on us.', fr: 'offerts.' } as T,
      closing: {
        en: 'Thank you for your trust, and welcome to Oralign excellence.',
        fr: "Merci de votre confiance, et bienvenue dans l'excellence Oralign.",
      } as T,
      button: { en: 'Thank you, Oralign!', fr: 'Merci, Oralign !' } as T,
      // Gift on a later case (gift.firstCase false). Title, section,
      // rows, total and button stay the base keys above.
      later: {
        eyebrow: { en: 'Thank you for your loyalty!', fr: 'Merci de votre fidélité !' } as T,
        section: { en: 'Your Oralign privilege', fr: 'Votre privilège Oralign' } as T,
        cbct: {
          bodyBefore: {
            en: 'To thank you for your trust, we are delighted to cover the',
            fr: 'Pour vous remercier de votre confiance, nous avons le plaisir de vous offrir les frais de',
          } as T,
          bodyStrong: { en: 'CBCT and treatment fees', fr: 'CBCT et de traitement' } as T,
          bodyAfter: { en: 'for this case.', fr: 'de ce cas.' } as T,
        },
        treatment: {
          bodyBefore: {
            en: 'To thank you for your trust, we are delighted to cover the',
            fr: 'Pour vous remercier de votre confiance, nous avons le plaisir de vous offrir les',
          } as T,
          bodyStrong: { en: 'treatment fee', fr: 'frais de traitement' } as T,
          bodyAfter: { en: 'for this case.', fr: 'de ce cas.' } as T,
        },
        closing: {
          en: 'Thank you for your trust and loyalty.',
          fr: 'Merci de votre confiance et de votre fidélité.',
        } as T,
      },
    },
    // welcome-gift-banner.tsx — dashboard + orders list, while the gift is unused
    banner: {
      title: {
        en: 'Your first Oralign gift is waiting for you!',
        fr: 'Votre premier cadeau Oralign vous attend !',
      } as T,
      bodyCbct: {
        en: 'For your first case, the CBCT and treatment fees are entirely on us.',
        fr: 'Pour votre premier cas, profitez des frais de CBCT et de traitement entièrement offerts.',
      } as T,
      bodyTreatment: {
        en: 'For your first case, the treatment fee is entirely on us.',
        fr: 'Pour votre premier cas, profitez des frais de traitement entièrement offerts.',
      } as T,
      // {total} is TTC: the fees the gift waives, TVA added (prices are HT).
      value: {
        en: 'An exclusive benefit worth {total} incl. VAT!',
        fr: "Un avantage exclusif d'une valeur de {total} TTC !",
      } as T,
      footnote: {
        en: 'The CBCT is included when you request it on this first case.',
        fr: "Le CBCT est offert s'il est demandé sur ce premier cas.",
      } as T,
      cta: { en: 'Create my first case', fr: 'Créer mon premier cas' } as T,
      // Practitioner who already submitted cases (status.firstCase false).
      // The value line stays the base key above.
      later: {
        title: {
          en: 'An Oralign gift is waiting for you!',
          fr: 'Un cadeau Oralign vous attend !',
        } as T,
        bodyCbct: {
          en: 'For your next case, the CBCT and treatment fees are entirely on us.',
          fr: 'Pour votre prochain cas, profitez des frais de CBCT et de traitement entièrement offerts.',
        } as T,
        bodyTreatment: {
          en: 'For your next case, the treatment fee is entirely on us.',
          fr: 'Pour votre prochain cas, profitez des frais de traitement entièrement offerts.',
        } as T,
        footnote: {
          en: 'The CBCT is included when you request it on this case.',
          fr: "Le CBCT est offert s'il est demandé sur ce cas.",
        } as T,
        cta: { en: 'Create a case', fr: 'Créer un cas' } as T,
      },
    },
    // welcome-gift-note.tsx — wizard review step
    note: {
      title: { en: 'Welcome gift', fr: 'Cadeau de bienvenue' } as T,
      text: {
        en: 'These fees are on us for this case: no payment will be requested.',
        fr: 'Ces frais vous sont offerts sur ce cas : aucun paiement ne vous sera demandé.',
      } as T,
      // Total row under the waived lines (always 0 under the gift)
      due: { en: 'Amount due', fr: 'Montant à régler' } as T,
      // Gift on a later case (firstCase false)
      later: {
        title: { en: 'Oralign gift', fr: 'Cadeau Oralign' } as T,
      },
    },
    // welcome-gift-note.tsx — files step, under the CBCT toggle.
    // {price} is the struck supplement.
    feeLine: {
      text: {
        en: 'CBCT supplement {price}, included free with your Oralign gift.',
        fr: 'Supplément CBCT {price} — offert avec votre cadeau Oralign.',
      } as T,
    },
    // welcome-gift-detail-card.tsx — order detail, replaces the fee gate
    detail: {
      title: { en: 'Welcome gift: fees covered', fr: 'Cadeau de bienvenue : frais offerts' } as T,
      textCbct: {
        en: 'The treatment and CBCT fees for this case are covered by Oralign. No payment is required.',
        fr: "Les frais de traitement et de CBCT de ce cas sont offerts par Oralign. Aucun paiement n'est requis.",
      } as T,
      textTreatment: {
        en: 'The treatment fee for this case is covered by Oralign. No payment is required.',
        fr: "Les frais de traitement de ce cas sont offerts par Oralign. Aucun paiement n'est requis.",
      } as T,
      total: { en: 'Total covered', fr: 'Total offert' } as T,
      // Gift on a later case (gift.firstCase false)
      later: {
        title: { en: 'Oralign gift: fees covered', fr: 'Cadeau Oralign : frais offerts' } as T,
      },
    },
    // Keyed by the backend errorCode
    errors: {
      nothingDue: {
        en: "Nothing to pay: this case's fees are covered by the welcome gift.",
        fr: 'Rien à régler : les frais de ce cas sont offerts (cadeau de bienvenue).',
      } as T,
    },
  },

  // ─── HT pricing (owner decision 2026-12-03) ─────────────────────
  // Catalogue and settings prices are HT; TVA is added per component at
  // payment (lib/billing/tax-split previewExclusiveSplit), then the stamp.
  // Amounts DUE stay « TTC ». Keys of dict.ts that said « TTC » are
  // superseded here (dict.ts is not edited).
  taxBasis: {
    /** "357,000 TND TTC" under an HT price. */
    ttcLine: { en: '{amount} incl. VAT', fr: '{amount} TTC' } as T,
    /** "300,000 TND HT". */
    htAmount: { en: '{amount} excl. VAT', fr: '{amount} HT' } as T,
    /** A label followed by its basis: "Supplément CBCT (HT)". */
    htLabel: { en: '{label} (excl. VAT)', fr: '{label} (HT)' } as T,
    ttcLabel: { en: '{label} (incl. VAT)', fr: '{label} (TTC)' } as T,
    tvaLine: { en: 'VAT ({rate} %)', fr: 'TVA ({rate} %)' } as T,
    totalTtc: { en: 'Total incl. VAT', fr: 'Total TTC' } as T,
    // /account/billing-settings — the « TVA et tarifs » card
    settings: {
      cardTitle: { en: 'VAT and tariffs', fr: 'TVA et tarifs' } as T,
      cardBody: {
        en: 'Tariffs are entered excl. VAT. VAT is added to every payment, then the stamp duty.',
        fr: 'Les tarifs sont saisis HT. La TVA s’ajoute à chaque paiement, puis le droit de timbre.',
      } as T,
      tvaRateLabel: { en: 'VAT rate (%)', fr: 'Taux de TVA (%)' } as T,
      tvaRateHelp: {
        en: 'Prices are excl. VAT: VAT is added to every payment (e.g. {ht} excl. VAT → {ttc} incl. VAT at {rate} %), then the stamp duty.',
        fr: 'Les prix sont HT : la TVA s’ajoute à chaque paiement (ex. {ht} HT → {ttc} TTC à {rate} %), puis le droit de timbre.',
      } as T,
      tariffsTitle: { en: 'Tariffs (excl. VAT)', fr: 'Tarifs (HT)' } as T,
      // The fee is priced live until paid or declared (orderChargeDue);
      // the CBCT is snapshotted on the order, a request keeps its price.
      tariffsBody: {
        en: 'The treatment fee, the CBCT supplement and the grille 2026 extras shown to practitioners. A new treatment fee applies to every case not yet paid or declared; the CBCT supplement and the grille extras apply to future cases only.',
        fr: 'Les honoraires, le supplément CBCT et les suppléments de la grille 2026 affichés aux praticiens. Les nouveaux honoraires s’appliquent à tous les dossiers pas encore réglés ni déclarés ; le supplément CBCT et les suppléments de la grille ne concernent que les cas futurs.',
      } as T,
      treatmentFeeLabel: {
        en: 'Treatment fee, excl. VAT ({currency})',
        fr: 'Honoraires de traitement HT ({currency})',
      } as T,
      cbctFeeLabel: { en: 'CBCT supplement, excl. VAT ({currency})', fr: 'Supplément CBCT HT ({currency})' } as T,
      refinementTwoLabel: {
        en: 'Extra refinement — two arches, excl. VAT ({currency})',
        fr: 'Finition supplémentaire — deux arcades, HT ({currency})',
      } as T,
      refinementOneLabel: {
        en: 'Extra refinement — one arch, excl. VAT ({currency})',
        fr: 'Finition supplémentaire — une arcade, HT ({currency})',
      } as T,
      replacementLabel: {
        en: 'Replacement aligner — one arch, excl. VAT ({currency})',
        fr: 'Gouttière de remplacement — une arcade, HT ({currency})',
      } as T,
      retainersLabel: {
        en: 'Retainers — 2 sets, excl. VAT ({currency})',
        fr: 'Contention — lot de 2 jeux, HT ({currency})',
      } as T,
      transferTemplateLabel: {
        en: 'Transfer template — one tray, one arch, excl. VAT ({currency})',
        fr: 'Gouttière de transfert — une gouttière, une arcade, HT ({currency})',
      } as T,
      /** Under a tariff: its TTC at the rate typed above. */
      ttcHint: { en: 'i.e. {ttc} incl. VAT', fr: 'soit {ttc} TTC' } as T,
      stampDutyHelp: {
        en: 'Fiscal stamp (“Droit de timbre”) added on top of each payment, after the VAT: every payment gets its own invoice, so a plan of 3 installments carries 3 stamps. Set to 0 to disable.',
        fr: 'Droit de timbre fiscal ajouté à chaque paiement, après la TVA : chaque paiement a sa propre facture, un échéancier en 3 fois porte donc 3 timbres. Mettez 0 pour le désactiver.',
      } as T,
    },
    // Packs pages (admin catalogue, pack form, beyond-pack card, doctor catalogue)
    packs: {
      colTwoArchesHt: { en: 'Two arches, excl. VAT', fr: 'Deux arcades HT' } as T,
      colSingleArchHt: { en: 'Single arch, excl. VAT', fr: 'Arcade unique HT' } as T,
      priceTwoArchesLabel: { en: 'Two-arch price, excl. VAT', fr: 'Prix deux arcades HT' } as T,
      priceSingleArchLabel: { en: 'Single-arch price, excl. VAT', fr: 'Prix arcade unique HT' } as T,
      /** Live under a pack price input. */
      ttcPreview: { en: 'i.e. {ttc} incl. VAT ({rate} % VAT)', fr: 'soit {ttc} TTC (TVA {rate} %)' } as T,
      beyondPackTitle: { en: 'Beyond the pack — prices excl. VAT', fr: 'Au-delà du forfait — tarifs HT' } as T,
      beyondPackIntro: {
        en: 'Tariffs excl. VAT applied outside the bundle; VAT ({rate} %) is added at payment. Edit them in Billing settings — new values apply to future cases only.',
        fr: 'Tarifs HT appliqués hors forfait ; la TVA ({rate} %) s’ajoute au paiement. Modifiables dans les Réglages de facturation — les nouvelles valeurs ne concernent que les cas futurs.',
      } as T,
      beyondPackIntroNoRate: {
        en: 'Tariffs excl. VAT applied outside the bundle; VAT is added at payment. Edit them in Billing settings — new values apply to future cases only.',
        fr: 'Tarifs HT appliqués hors forfait ; la TVA s’ajoute au paiement. Modifiables dans les Réglages de facturation — les nouvelles valeurs ne concernent que les cas futurs.',
      } as T,
      /** Above the pack form's price hint. */
      pricesHtHint: {
        en: 'Enter prices excl. VAT. VAT ({rate} %) is added, then the {stamp} stamp duty on each payment.',
        fr: 'Saisissez les prix HT. La TVA ({rate} %) s’y ajoute, puis le droit de timbre ({stamp}) à chaque paiement.',
      } as T,
      pricesHtHintNoStamp: {
        en: 'Enter prices excl. VAT. VAT ({rate} %) is added at payment.',
        fr: 'Saisissez les prix HT. La TVA ({rate} %) s’y ajoute au paiement.',
      } as T,
      transferTemplate: {
        en: 'Transfer template — one tray, one arch',
        fr: 'Gouttière de transfert — une gouttière, une arcade',
      } as T,
      // The doctor's « Tarifs hors forfait » card, under the catalogue.
      doctorTariffsTitle: { en: 'Tariffs outside the pack', fr: 'Tarifs hors forfait' } as T,
      doctorTariffsBody: {
        en: 'Prices excl. VAT for paid requests; VAT ({rate} %) and the stamp duty are added at payment. The Oralign team sets each request’s amount on approval.',
        fr: 'Prix HT des demandes payantes ; la TVA ({rate} %) et le droit de timbre s’ajoutent au paiement. L’équipe Oralign fixe le montant de chaque demande à l’acceptation.',
      } as T,
      doctorTariffsBodyNoRate: {
        en: 'Prices excl. VAT for paid requests; VAT and the stamp duty are added at payment. The Oralign team sets each request’s amount on approval.',
        fr: 'Prix HT des demandes payantes ; la TVA et le droit de timbre s’ajoutent au paiement. L’équipe Oralign fixe le montant de chaque demande à l’acceptation.',
      } as T,
    },
    // Doctor pack catalogue (components/dashboard/available-packs.tsx)
    catalogue: {
      pricesHt: { en: 'Prices excl. VAT · {rate} % VAT on top', fr: 'Prix HT · TVA {rate} % en sus' } as T,
      pricesHtNoRate: { en: 'Prices excl. VAT · VAT on top', fr: 'Prix HT · TVA en sus' } as T,
      stampHint: {
        en: 'A {stamp} stamp duty is added to each payment.',
        fr: 'Droit de timbre {stamp} ajouté à chaque paiement.',
      } as T,
    },
    // Treatment fee: order page banner, pay dialog, order wizard
    fee: {
      awaitingTitle: {
        en: 'Awaiting treatment fee — {amount} incl. VAT',
        fr: 'En attente des honoraires — {amount} TTC',
      } as T,
      awaitingHint: {
        en: 'The professional fee (VAT included, stamp duty added at payment) must be settled before the admin can send the treatment plan. One-time payment per order.',
        fr: 'Les honoraires (TVA comprise, droit de timbre ajouté au paiement) doivent être réglés avant que l’administrateur ne puisse envoyer le plan de traitement. Paiement unique par commande.',
      } as T,
      lineBase: { en: 'Treatment fee, excl. VAT', fr: 'Honoraires de traitement HT' } as T,
      lineCbct: { en: 'CBCT supplement, excl. VAT', fr: 'Supplément CBCT HT' } as T,
      cbctNote: {
        en: 'CBCT supplement: {price} excl. VAT ({ttc} incl. VAT) — added to the treatment fee.',
        fr: 'Supplément CBCT : {price} HT ({ttc} TTC) — ajouté aux honoraires.',
      } as T,
      stampNote: {
        en: 'A stamp duty of {stamp} is added at payment.',
        fr: 'Droit de timbre de {stamp} ajouté au paiement.',
      } as T,
      /** A supplemental request's line in the pay dialog: « Remplacement d'aligneurs (HT) ». */
      lineSupplemental: { en: '{kind} (excl. VAT)', fr: '{kind} (HT)' } as T,
    },
    // Invoice form (components/invoices/invoice-form.tsx)
    invoices: {
      ttcQuoteNeedsTtcMode: {
        en: 'This amount includes VAT: switch the invoice to “Prices incl. VAT”, then add the line.',
        fr: 'Ce montant est TTC : passez la facture en « Prix TTC », puis ajoutez la ligne.',
      } as T,
      packAddedTtcHint: {
        en: 'Pack price {price} excl. VAT + {rate} % VAT = {ttc} incl. VAT; the stamp duty is added to the total.',
        fr: 'Prix du forfait {price} HT + TVA {rate} % = {ttc} TTC ; le droit de timbre s’ajoute au total.',
      } as T,
    },
    // Quote editor and summary (HT quotes: pricesIncludeTax === false)
    quote: {
      adjustStepDesc: {
        en: 'Delivery fees and discount excl. VAT, applied to the pack price excl. VAT. VAT is added to the total.',
        fr: 'Frais de livraison et remise HT, appliqués au prix HT du pack. La TVA s’ajoute au total.',
      } as T,
    },
    // Order history (order-history.tsx): the quote money fields without a
    // basis suffix, since the history holds legacy TTC quotes and HT ones;
    // they supersede orderDetail.history.fields.* of dict.ts ("TTC").
    historyFields: {
      treatmentFees: { en: 'Treatment / pack price', fr: 'Prix du pack / traitement' } as T,
      fabricationFees: { en: 'Fabrication fees', fr: 'Frais de fabrication' } as T,
      deliveryFees: { en: 'Delivery fees', fr: 'Frais de livraison' } as T,
      discountAmount: { en: 'Discount', fr: 'Remise' } as T,
    },
    // Order history actions that dict.ts cannot hold (order-history-rules.ts
    // actionKeyOf; order-history.tsx tries these first).
    history: {
      actions: {
        quotation_updated_ht_switch: {
          en: 'Switch to prices excl. VAT',
          fr: 'Passage aux prix HT',
        } as T,
        supplemental_charge_set: {
          en: 'Request amount set',
          fr: 'Montant de la demande fixé',
        } as T,
        status_changed_charge_paid: {
          en: 'Payment received: moved to fabrication',
          fr: 'Paiement reçu : passage en fabrication',
        } as T,
      },
      /** The detail line of a supplemental_charge_set row. */
      chargeSet: {
        en: 'Amount set to {ht} excl. VAT',
        fr: 'Montant fixé à {ht} HT',
      } as T,
      chargeChanged: {
        en: 'Amount changed from {before} to {ht} excl. VAT',
        fr: 'Montant modifié de {before} à {ht} HT',
      } as T,
    },
  },
  // ─── Doctor pack page: the study ───────────────────────────────────
  // (app/dashboard/packs/packs-content.tsx DoctorPacksCatalogue,
  // components/dashboard/study-overview-card.tsx, lib/packs/pack-estimate.ts).
  // The study (the honoraires de traitement of the order, CBCT included) is
  // deducted from the pack price on the quote, even an offered one (owner
  // decision 2026-12-14, backend study-deduction.rules.ts). Never « s’ajoute ».
  packEstimate: {
    overview: {
      title: { en: 'Study and treatment packs', fr: 'Étude et forfaits de traitement' } as T,
      intro: {
        en: 'Every treatment starts with a study. You send us your digital impressions and we return a 3D treatment plan drawn up by an orthodontist. The pack is only ordered once the plan is approved.',
        fr: 'Chaque traitement commence par une étude. Vous nous transmettez vos empreintes numériques, nous vous remettons un plan de traitement 3D établi par un orthodontiste. Le forfait n’est commandé qu’après validation du plan.',
      } as T,
      recommended: { en: 'Recommended', fr: 'Recommandé' } as T,
      cbctLead: { en: 'Attach the cone beam (DICOM).', fr: 'Joignez le cone beam (DICOM).' } as T,
      cbctBody: {
        en: 'Registered on the intraoral scan, it brings the roots and the alveolar bone into the setup. Every movement is planned inside the bone envelope, between the cortical plates, which lowers the risk of dehiscence, fenestration and root resorption. A plan true to the patient’s anatomy, safe and predictable.',
        fr: 'Recalé sur le scan intra-oral, il intègre les racines et l’os alvéolaire au setup. Chaque déplacement est planifié dans l’enveloppe osseuse, entre les corticales, ce qui réduit le risque de déhiscence, de fenestration et de résorption radiculaire. Un plan fidèle à l’anatomie du patient, sûr et prévisible.',
      } as T,
      cbctMore: { en: 'Why?', fr: 'Pourquoi ?' } as T,
      cbctLess: { en: 'Hide', fr: 'Masquer' } as T,
      studySection: { en: 'The preliminary study', fr: 'L’étude préalable' } as T,
      studyRow: { en: 'Study and 3D treatment plan', fr: 'Étude et plan de traitement 3D' } as T,
      studyRowHint: {
        en: 'Treatment fee, paid on the order, deducted from the pack',
        fr: 'Honoraires de traitement, réglés sur la commande, déduits du forfait',
      } as T,
      dicomRow: { en: 'DICOM files supplement', fr: 'Supplément fichiers DICOM' } as T,
      dicomRowHint: {
        en: 'Cone beam, planning with the roots',
        fr: 'Cone beam, planification avec les racines',
      } as T,
      /** « + 50,000 TND HT » — {amount} is the whole amount with its basis. */
      plus: { en: '+ {amount}', fr: '+ {amount}' } as T,
      // The dark news-ticker band (owner's copy, 2026-12-14): the statement,
      // then the emphasis in gold italics.
      band: {
        en: 'The cost of the study is deducted in full from the pack price.',
        fr: 'Le coût de l’étude est intégralement déduit du prix du forfait.',
      } as T,
      bandEmphasis: {
        en: 'It costs you nothing once the case is approved.',
        fr: 'Il ne vous coûte rien dès lors que le cas est validé.',
      } as T,
      loadError: {
        en: 'The study fees could not be loaded.',
        fr: 'Impossible de charger le tarif de l’étude.',
      } as T,
      giftFirst: {
        en: 'Oralign gift: the study of your first case is on us.',
        fr: 'Cadeau Oralign : l’étude de votre premier cas vous est offerte.',
      } as T,
      giftNext: {
        en: 'Oralign gift: the study of your next case is on us.',
        fr: 'Cadeau Oralign : l’étude de votre prochain cas vous est offerte.',
      } as T,
      giftCbct: {
        en: 'So is the CBCT supplement, if you request it.',
        fr: 'Le supplément CBCT aussi, s’il est demandé.',
      } as T,
    },
  },
  // The dentist dashboard's slider (dashboard-promo-slider.tsx), owner's
  // request 2026-12-14: the gift (when there is one), the mid-treatment
  // monitoring (owner's copy, word for word), then the packs page. The
  // packs slide reuses packEstimate.overview.band / bandEmphasis.
  dashboardPromo: {
    label: { en: 'Oralign news', fr: 'Actualités Oralign' } as T,
    /** Screen readers: « 2 sur 3 ». */
    slideOf: { en: '{n} of {total}', fr: '{n} sur {total}' } as T,
    goTo: { en: 'Show slide {n}', fr: 'Afficher la diapositive {n}' } as T,
    previous: { en: 'Previous slide', fr: 'Diapositive précédente' } as T,
    next: { en: 'Next slide', fr: 'Diapositive suivante' } as T,
    pause: { en: 'Pause the slider', fr: 'Mettre le défilement en pause' } as T,
    play: { en: 'Resume the slider', fr: 'Reprendre le défilement' } as T,
    monitoring: {
      /** Upper-cased by the badge's style. */
      packs: { en: 'Moderate · Advanced · Integral', fr: 'Modéré · Avancé · Intégral' } as T,
      title: { en: 'Mid-treatment monitoring', fr: 'Monitoring à mi-traitement' } as T,
      step1: {
        en: 'We deliver the first half of the treatment.',
        fr: 'Nous livrons la première moitié du traitement.',
      } as T,
      step2: {
        en: 'Halfway through, you send us a scan.',
        fr: 'À mi-parcours, vous nous envoyez un scan.',
      } as T,
      step3: {
        en: 'Our orthodontist checks the progress, then we make the rest.',
        fr: 'Notre orthodontiste valide l’évolution, puis nous fabriquons la suite.',
      } as T,
      outro: {
        en: 'You stay in control of your case and secure the success of the treatment.',
        fr: 'Vous gardez le contrôle de votre cas et vous sécurisez la réussite du traitement.',
      } as T,
    },
    packs: {
      title: { en: 'Our treatment packs', fr: 'Nos forfaits de traitement' } as T,
      cta: { en: 'See the packs', fr: 'Voir les forfaits' } as T,
    },
  },
};
