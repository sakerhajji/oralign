import type { Lang } from './dict';
type T = Record<Lang, string>;

/** Treatment review + treatment chat strings — spread into dict. */
export const treatmentDomainDict = {
  // ════════════════════════════════════════════════════════════════════
  // treatment-plan-review.tsx — admin / planner / doctor review screen
  // ════════════════════════════════════════════════════════════════════
  treatmentReview: {
    // ─── Top-level loading / error ───────────────────────────────────
    loadFailed: {
      en: 'Failed to load treatment plan.',
      fr: 'Échec du chargement du plan de traitement.',
    } as T,
    loading: { en: 'Loading…', fr: 'Chargement…' } as T,
    odontogramLoading: {
      en: 'Loading odontogram…',
      fr: 'Chargement de l’odontogramme…',
    } as T,

    // ─── Approved celebration banner ─────────────────────────────────
    approvedBanner: {
      title: {
        en: 'Treatment plan approved',
        fr: 'Plan de traitement approuvé',
      } as T,
      // Composed as: "<approvedPrefix>[ on <date>]. <inManufacturing>"
      approvedPrefix: { en: 'Approved', fr: 'Approuvé' } as T,
      approvedOn: { en: 'on {date}', fr: 'le {date}' } as T,
      inManufacturing: {
        en: 'The order is now in manufacturing.',
        fr: 'La commande est désormais en fabrication.',
      } as T,
    },

    // ─── Ready-for-review action card ────────────────────────────────
    ready: {
      resendTitle: {
        en: 'Renew treatment plan',
        fr: 'Renouveler le plan de traitement',
      } as T,
      sendTitle: {
        en: 'Send for doctor review',
        fr: 'Envoyer pour examen du praticien',
      } as T,
      // Composed: "<resendDescBefore> (v{n}) <resendDescAfter>"
      resendDescBefore: {
        en: 'The doctor rejected this version. Clicking below creates an editable draft',
        fr: 'Le praticien a rejeté cette version. Le bouton ci-dessous crée un brouillon modifiable',
      } as T,
      resendDescAfter: {
        en: 'from the old plan. Edit it, then mark it ready when it is correct.',
        fr: 'à partir de l’ancien plan. Modifiez-le, puis marquez-le comme prêt quand il est corrigé.',
      } as T,
      sendDesc: {
        en: 'Mark this plan as ready once the viewer URL, movement table, and any result files are in place. The doctor is then unblocked to approve or reject.',
        fr: 'Marquez ce plan comme prêt une fois l’URL du visualiseur, le tableau des mouvements et les fichiers de résultats en place. Le praticien pourra alors l’approuver ou le rejeter.',
      } as T,
      createNewVersion: {
        en: 'Create editable new version',
        fr: 'Créer une nouvelle version modifiable',
      } as T,
      markReady: {
        en: 'Mark as ready for review',
        fr: 'Marquer comme prêt pour examen',
      } as T,
      // Per-arch aligner totals, required before the send (the lab's
      // production tracking counts against them).
      totals: {
        title: { en: 'Number of aligners', fr: 'Nombre d’aligneurs' } as T,
        hint: {
          en: 'Required for each treated arch before sending: the lab tracks its production against these totals.',
          fr: 'Obligatoire pour chaque arcade traitée avant l’envoi : le laboratoire suit sa production sur ces totaux.',
        } as T,
        upper: { en: 'Upper arch', fr: 'Arcade supérieure' } as T,
        lower: { en: 'Lower arch', fr: 'Arcade inférieure' } as T,
        unit: { en: 'aligners', fr: 'aligneurs' } as T,
        notTreated: { en: '{arch}: not treated', fr: '{arch} : non traitée' } as T,
        required: {
          en: 'Enter the number of aligners for this arch.',
          fr: 'Indiquez le nombre d’aligneurs de cette arcade.',
        } as T,
        invalid: {
          en: 'A whole number from 1 to 200.',
          fr: 'Un nombre entier entre 1 et 200.',
        } as T,
        belowIpr: {
          en: 'The IPR goes up to step {step} on this arch: the total cannot be lower. Change those IPR steps first.',
          fr: 'L’IPR va jusqu’à l’étape {step} sur cette arcade : le total ne peut pas être inférieur. Modifiez d’abord ces étapes d’IPR.',
        } as T,
        missing: {
          en: 'Enter the number of aligners of each treated arch before sending the plan.',
          fr: 'Renseignez le nombre d’aligneurs de chaque arcade traitée avant d’envoyer le plan.',
        } as T,
        save: { en: 'Save totals', fr: 'Enregistrer les totaux' } as T,
        saving: { en: 'Saving…', fr: 'Enregistrement…' } as T,
        saved: {
          en: 'Aligner totals saved.',
          fr: 'Nombre d’aligneurs enregistré.',
        } as T,
      },
    },

    // ─── Plan header (title + dates + public link) ───────────────────
    header: {
      // Composed: "<createdLabel> {date}"
      createdLabel: { en: 'Created', fr: 'Créé le' } as T,
      approvedLabel: { en: 'Approved', fr: 'Approuvé le' } as T,
      rejectedLabel: { en: 'Rejected', fr: 'Rejeté le' } as T,
      patientLinkField: { en: 'Patient link', fr: 'Lien patient' } as T,
      patientLinkHint: {
        en: 'The patient sees the treatment plan without creating an account. The link stays valid for {days} days.',
        fr: 'Le patient consulte son plan de traitement sans créer de compte. Le lien reste valable {days} jours.',
      } as T,
      copyLink: { en: 'Copy link', fr: 'Copier le lien' } as T,
      linkCopied: { en: 'Copied', fr: 'Copié' } as T,
      patientLinkCopyFailed: {
        en: 'The link could not be copied. It is selected: copy it by hand.',
        fr: 'Le lien n’a pas pu être copié. Il est sélectionné : copiez-le manuellement.',
      } as T,
      openPatientLink: { en: 'Open the patient page', fr: 'Ouvrir la page du patient' } as T,
      patientLinkCopied: {
        en: 'Patient link copied.',
        fr: 'Lien patient copié.',
      } as T,
      patientLinkActive: {
        en: 'Patient link active',
        fr: 'Lien patient actif',
      } as T,
      patientLinkExpired: {
        en: 'Patient link expired',
        fr: 'Lien patient expiré',
      } as T,
      expiresOn: {
        en: 'Expires {date}',
        fr: 'Expire le {date}',
      } as T,
      expiredOn: { en: 'Expired {date}', fr: 'Expiré le {date}' } as T,
      rotatePatientLink: {
        en: 'Renew patient link',
        fr: 'Renouveler le lien patient',
      } as T,
      renewLink: { en: 'Renew', fr: 'Renouveler' } as T,
      renewConfirmTitle: {
        en: 'Renew the patient link?',
        fr: 'Renouveler le lien patient ?',
      } as T,
      renewConfirmBody: {
        en: 'The current link stops working immediately. The new link is valid for {days} days: remember to send it to the patient.',
        fr: 'Le lien actuel cessera de fonctionner immédiatement. Le nouveau lien sera valable {days} jours : pensez à l’envoyer au patient.',
      } as T,
      generatePatientLink: {
        en: 'Generate patient link',
        fr: 'Générer le lien patient',
      } as T,
    },

    // ─── Status badge labels ─────────────────────────────────────────
    status: {
      pending: { en: 'Pending', fr: 'En attente' } as T,
      ready: { en: 'Ready for review', fr: 'Prêt pour examen' } as T,
      approved: { en: 'Approved', fr: 'Approuvé' } as T,
      rejected: { en: 'Rejected', fr: 'Rejeté' } as T,
    },

    // ─── Treatment viewer card ───────────────────────────────────────
    viewer: {
      title: { en: 'Treatment Viewer', fr: 'Visualiseur du traitement' } as T,
      iframeTitle: {
        en: 'Treatment Viewer',
        fr: 'Visualiseur du traitement',
      } as T,
      externalBadge: { en: 'External viewer', fr: 'Visualiseur externe' } as T,
      internalBadge: { en: 'Internal viewer', fr: 'Visualiseur interne' } as T,
      cannotEmbed: {
        en: 'The viewer cannot be embedded.',
        fr: 'Le visualiseur ne peut pas être intégré.',
      } as T,
      notAvailable: {
        en: 'Treatment viewer is not available yet.',
        fr: 'Le visualiseur du traitement n’est pas encore disponible.',
      } as T,
      urlLabel: { en: 'Viewer URL', fr: 'URL du visualiseur' } as T,
      typeLabel: { en: 'Viewer type', fr: 'Type de visualiseur' } as T,
      internalTitle: { en: 'Internal viewer', fr: 'Visualiseur interne' } as T,
      internalDesc: {
        en: 'Trusted viewer hosted by you. Plain iframe, no logo injection.',
        fr: 'Visualiseur de confiance hébergé par vos soins. Iframe simple, sans insertion de logo.',
      } as T,
      externalTitle: { en: 'External viewer', fr: 'Visualiseur externe' } as T,
      externalDesc: {
        en: 'Wrap in Oralign-branded shell with smart logo injection. Use for Hirsch and other third-party 3D viewers.',
        fr: 'Encadrer dans une coque aux couleurs d’Oralign avec insertion intelligente du logo. À utiliser pour Hirsch et autres visualiseurs 3D tiers.',
      } as T,
      saveViewer: { en: 'Save viewer', fr: 'Enregistrer le visualiseur' } as T,
    },

    // ─── Treatment odontogram & IPR section ──────────────────────────
    odontogram: {
      cardTitle: {
        en: 'Treatment odontogram & IPR',
        fr: 'Odontogramme de traitement et IPR',
      } as T,
      selectorTitle: {
        en: 'Treatment odontogram',
        fr: 'Odontogramme de traitement',
      } as T,
      selectorSubtitle: {
        en: "The doctor's order colours are shown as a background reference. Add pink ATTACHMENT marks on individual teeth, and click the dotted contacts between teeth to record IPR by aligner step.",
        fr: 'Les couleurs de la prescription du praticien sont affichées en arrière-plan comme référence. Ajoutez des marques de TAQUET roses sur chaque dent, et cliquez sur les contacts pointillés entre les dents pour saisir l’IPR par étape d’aligneur.',
      } as T,
      perToothTitle: {
        en: 'IPR by aligner step',
        fr: 'IPR par étape d’aligneur',
      } as T,
      perToothDesc: {
        en: 'Tap a contact between two teeth to record its IPR: one amount in mm per aligner step. A contact can carry several steps; the chart shows each step and the contact total. Every change is saved at once.',
        fr: 'Touchez un contact entre deux dents pour saisir son IPR : une quantité en mm par étape d’aligneur. Un contact peut porter plusieurs étapes ; le schéma affiche chaque étape et le total du contact. Chaque modification est enregistrée aussitôt.',
      } as T,
    },

    // ─── IPR by aligner step: contact editor, chart, chair list ──────
    iprSteps: {
      contactTitle: { en: 'Contact {contact}', fr: 'Contact {contact}' } as T,
      archUpper: { en: 'Upper arch', fr: 'Arcade maxillaire' } as T,
      archLower: { en: 'Lower arch', fr: 'Arcade mandibulaire' } as T,
      upperShort: { en: 'Upper', fr: 'Maxillaire' } as T,
      lowerShort: { en: 'Lower', fr: 'Mandibule' } as T,
      totalMm: { en: 'Total {mm} mm', fr: 'Total {mm} mm' } as T,
      mm: { en: '{mm} mm', fr: '{mm} mm' } as T,
      emptyContact: {
        en: 'No IPR on this contact yet.',
        fr: 'Aucune IPR sur ce contact pour l’instant.',
      } as T,
      stepBadge: { en: 'Step {step}', fr: 'Étape {step}' } as T,
      noStep: { en: 'No step', fr: 'Sans étape' } as T,
      legacyNote: { en: 'Note: {note}', fr: 'Note : {note}' } as T,
      legacyHint: {
        en: 'Entered before steps existed. Give it a step, or leave it as it is.',
        fr: 'Saisie avant l’ajout des étapes. Donnez-lui une étape, ou laissez-la telle quelle.',
      } as T,
      useStep: { en: 'Set step {step}', fr: 'Mettre l’étape {step}' } as T,
      editEntry: {
        en: 'Edit step {step}, {mm} mm',
        fr: 'Modifier l’étape {step}, {mm} mm',
      } as T,
      removeEntry: {
        en: 'Remove step {step}, {mm} mm',
        fr: 'Retirer l’étape {step}, {mm} mm',
      } as T,
      editLegacy: {
        en: 'Give a step to the entry of {mm} mm',
        fr: 'Donner une étape à la saisie de {mm} mm',
      } as T,
      removeLegacy: {
        en: 'Remove the entry without a step, {mm} mm',
        fr: 'Retirer la saisie sans étape, {mm} mm',
      } as T,
      newEntry: { en: 'New entry', fr: 'Nouvelle saisie' } as T,
      beyondTotal: {
        en: 'Past the {max} aligners of this arch: change the step.',
        fr: 'Au-delà des {max} aligneurs de l’arcade : modifiez l’étape.',
      } as T,
      editingStep: { en: 'Edit step {step}', fr: 'Modifier l’étape {step}' } as T,
      editingLegacy: {
        en: 'Give this entry a step',
        fr: 'Donner une étape à cette saisie',
      } as T,
      stepLabel: { en: 'Aligner step', fr: 'Étape d’aligneur' } as T,
      stepOf: { en: 'of {max}', fr: 'sur {max}' } as T,
      stepRangeHint: { en: '1 to {max}', fr: 'de 1 à {max}' } as T,
      stepDown: { en: 'Previous step', fr: 'Étape précédente' } as T,
      stepUp: { en: 'Next step', fr: 'Étape suivante' } as T,
      mmLabel: { en: 'Amount (mm)', fr: 'Quantité (mm)' } as T,
      mmChip: { en: '{mm} mm', fr: '{mm} mm' } as T,
      mmOther: { en: 'Other', fr: 'Autre' } as T,
      mmOtherAria: { en: 'Other amount, in mm', fr: 'Autre quantité, en mm' } as T,
      add: { en: 'Add', fr: 'Ajouter' } as T,
      save: { en: 'Save', fr: 'Enregistrer' } as T,
      cancelEdit: { en: 'Cancel', fr: 'Annuler' } as T,
      done: { en: 'Done', fr: 'Terminé' } as T,
      saving: { en: 'Saving…', fr: 'Enregistrement…' } as T,
      saved: { en: 'Saved', fr: 'Enregistré' } as T,
      errors: {
        stepRequired: {
          en: 'Enter the aligner step.',
          fr: 'Indiquez l’étape d’aligneur.',
        } as T,
        stepRange: {
          en: 'The step must be between 1 and {max}.',
          fr: 'L’étape doit être comprise entre 1 et {max}.',
        } as T,
        stepTaken: {
          en: 'Step {step} already has an amount on this contact: edit it instead.',
          fr: 'L’étape {step} a déjà une quantité sur ce contact : modifiez-la plutôt.',
        } as T,
        empty: {
          en: 'Choose or type an amount.',
          fr: 'Choisissez ou saisissez une quantité.',
        } as T,
        format: {
          en: 'Type a number, for example 0.25.',
          fr: 'Saisissez un nombre, par exemple 0,25.',
        } as T,
        precision: {
          en: 'Two decimals at most, for example 0.25.',
          fr: 'Deux décimales au maximum, par exemple 0,25.',
        } as T,
        zero: {
          en: 'The amount must be more than 0.',
          fr: 'La quantité doit être supérieure à 0.',
        } as T,
        tooLarge: {
          en: 'At most 1 mm per entry.',
          fr: '1 mm au maximum par saisie.',
        } as T,
        contact: {
          en: 'These two teeth are not in contact.',
          fr: 'Ces deux dents ne sont pas en contact.',
        } as T,
        unstaged: {
          en: 'Only one entry without a step is possible per contact.',
          fr: 'Une seule saisie sans étape est possible par contact.',
        } as T,
      },
      a11yEntry: { en: 'step {step}: {mm} mm', fr: 'étape {step} : {mm} mm' } as T,
      a11yLegacy: { en: 'no step: {mm} mm', fr: 'sans étape : {mm} mm' } as T,
      a11yTotal: { en: 'total {mm} mm', fr: 'total {mm} mm' } as T,
      chartTotals: { en: 'IPR total', fr: 'Total IPR' } as T,
      summaryTitle: { en: 'IPR by step', fr: 'IPR par étape' } as T,
      summaryHint: {
        en: 'Each aligner step with its contacts and amounts.',
        fr: 'Chaque étape d’aligneur avec ses contacts et ses quantités.',
      } as T,
      stepHeading: { en: 'Step {step}', fr: 'Étape {step}' } as T,
      noStepHeading: { en: 'Step not specified', fr: 'Étape non précisée' } as T,
      noStepHint: {
        en: 'Entered before steps existed; the note is shown as typed.',
        fr: 'Saisies avant l’ajout des étapes ; la note est affichée telle quelle.',
      } as T,
      stepTotal: { en: '{mm} mm in total', fr: '{mm} mm au total' } as T,
      stepTotalShort: { en: 'Total {mm} mm', fr: 'Total {mm} mm' } as T,
      archTotals: { en: 'Total per arch', fr: 'Total par arcade' } as T,
      emptyPlanner: {
        en: 'No IPR yet. Tap a contact on the chart, or add one here.',
        fr: 'Aucune IPR pour l’instant. Touchez un contact sur le schéma, ou ajoutez-en une ici.',
      } as T,
      emptyReader: {
        en: 'No IPR on this plan.',
        fr: 'Aucune IPR dans ce plan.',
      } as T,
      addIpr: { en: 'Add IPR', fr: 'Ajouter une IPR' } as T,
      pickContact: { en: 'Contact', fr: 'Contact' } as T,
      pickContactPlaceholder: {
        en: 'Choose a contact',
        fr: 'Choisir un contact',
      } as T,
      openContact: { en: 'Open', fr: 'Ouvrir' } as T,
      editContactAria: {
        en: 'Edit the IPR of contact {contact}',
        fr: 'Modifier l’IPR du contact {contact}',
      } as T,
    },

    // ─── IPR by step on the odontogram (odontogram-selector.tsx) ─────
    // Legend of the staged chart, and the quadrant label of each
    // half-strip when a narrow screen splits the arches (patient's side).
    iprChart: {
      legendHeading: {
        en: 'Between teeth · IPR by step',
        fr: 'Entre les dents · IPR par étape',
      } as T,
      legendStep: {
        en: 'Aligner step and amount (mm)',
        fr: 'Étape d’aligneur et quantité (mm)',
      } as T,
      legendTotal: { en: 'Contact total (mm)', fr: 'Total du contact (mm)' } as T,
      stepsNone: { en: 'No step yet', fr: 'Aucune étape' } as T,
      stepsOne: { en: '{count} step', fr: '{count} étape' } as T,
      stepsMany: { en: '{count} steps', fr: '{count} étapes' } as T,
      stripQ1: { en: 'Q1 · upper right', fr: 'Q1 · haut droit' } as T,
      stripQ2: { en: 'Q2 · upper left', fr: 'Q2 · haut gauche' } as T,
      stripQ3: { en: 'Q3 · lower left', fr: 'Q3 · bas gauche' } as T,
      stripQ4: { en: 'Q4 · lower right', fr: 'Q4 · bas droit' } as T,
    },

    // ─── The doctor's reading of the plan ────────────────────────────
    // The planner's page explains how to fill the plan; the doctor only
    // reads it: short words, and nothing that asks for an upload.
    reader: {
      chartTitle: { en: 'IPR and attachments', fr: 'IPR et taquets' } as T,
      keyBar: { en: 'Contact to reduce', fr: 'Contact à réduire' } as T,
      keyStep: { en: 'Step and mm', fr: 'Étape et mm' } as T,
      keyTotal: { en: 'Contact total', fr: 'Total du contact' } as T,
      mark: {
        attachment: { en: 'Attachment', fr: 'Taquet' } as T,
        no_attachments: { en: 'No attachment', fr: 'Pas de taquet' } as T,
        do_not_move: { en: 'Do not move', fr: 'Ne pas bouger' } as T,
        no_ipr: { en: 'No IPR', fr: 'Pas d’IPR' } as T,
        extract: { en: 'Extraction', fr: 'Extraction' } as T,
        precision_cut: { en: 'Cutout', fr: 'Découpe' } as T,
      },
      tableDesc: {
        en: 'Restorations, root canals and extractions, tooth by tooth.',
        fr: 'Soins, traitements de canal et extractions, dent par dent.',
      } as T,
      notAddedYet: {
        en: 'Not added by the lab yet.',
        fr: 'Pas encore ajouté par le laboratoire.',
      } as T,
      noPhotos: {
        en: 'No photo was sent with this case.',
        fr: 'Aucune photo envoyée avec ce dossier.',
      } as T,
      missingPhotos: { en: 'Not sent: {list}', fr: 'Non envoyées : {list}' } as T,
    },

    // ─── IPR mode toggle (segmented control) ─────────────────────────
    iprToggle: {
      ariaLabel: { en: 'IPR input mode', fr: 'Mode de saisie de l’IPR' } as T,
      perTooth: { en: 'Per-tooth', fr: 'Par dent' } as T,
      byImage: { en: 'By image', fr: 'Par image' } as T,
    },

    // ─── IPR reference image block ───────────────────────────────────
    iprImage: {
      title: { en: 'IPR reference image', fr: 'Image de référence IPR' } as T,
      desc: {
        en: 'Upload an IPR map exported from your CAD software. The doctor and public viewer will see this image alongside the odontogram.',
        fr: 'Téléversez une carte d’IPR exportée depuis votre logiciel de CAO. Le praticien et le visualiseur public la verront aux côtés de l’odontogramme.',
      } as T,
      replaceImage: { en: 'Replace image', fr: 'Remplacer l’image' } as T,
      uploadImage: { en: 'Upload image', fr: 'Téléverser l’image' } as T,
      remove: { en: 'Remove', fr: 'Supprimer' } as T,
      loadingImage: { en: 'Loading image…', fr: 'Chargement de l’image…' } as T,
      alt: { en: 'IPR reference image', fr: 'Image de référence IPR' } as T,
      loadError: {
        en: 'Unable to load image preview.',
        fr: 'Impossible de charger l’aperçu de l’image.',
      } as T,
      viewFullSize: {
        en: 'View full size',
        fr: 'Afficher en taille réelle',
      } as T,
      noImage: {
        en: 'No IPR image uploaded.',
        fr: 'Aucune image IPR téléversée.',
      } as T,
      lightboxAlt: {
        en: 'IPR reference image — full size',
        fr: 'Image de référence IPR — taille réelle',
      } as T,
      lightboxCaption: {
        en: 'IPR reference image',
        fr: 'Image de référence IPR',
      } as T,
    },

    // ─── Clinical image gallery ──────────────────────────────────────
    clinical: {
      // Slot labels — resolved with t() inside the component (no t at module scope).
      slots: {
        leftLateral: { en: 'Right lateral view', fr: 'Vue latérale droite' } as T,
        frontalOcclusion: {
          en: 'Frontal occlusion view',
          fr: 'Vue d’occlusion frontale',
        } as T,
        rightLateral: {
          en: 'Left lateral view',
          fr: 'Vue latérale gauche',
        } as T,
        upperOcclusal: {
          en: 'Upper occlusal view',
          fr: 'Vue occlusale supérieure',
        } as T,
        lowerOcclusal: {
          en: 'Lower occlusal view',
          fr: 'Vue occlusale inférieure',
        } as T,
      },
      galleryTitle: {
        en: 'Clinical image views',
        fr: 'Vues des images cliniques',
      } as T,
      galleryDesc: {
        en: 'Order photos sent with the case, shown here for treatment review.',
        fr: 'Photos de la commande envoyées avec le dossier, affichées ici pour l’examen du traitement.',
      } as T,
      uploadedBadge: { en: '{n}/{total} uploaded', fr: '{n}/{total} téléversées' } as T,
      loading: { en: 'Loading…', fr: 'Chargement…' } as T,
      view: { en: 'View', fr: 'Afficher' } as T,
      loadError: {
        en: 'Unable to load preview.',
        fr: 'Impossible de charger l’aperçu.',
      } as T,
      notUploaded: { en: 'Not uploaded', fr: 'Non téléversée' } as T,
      fallbackAlt: { en: 'Clinical image', fr: 'Image clinique' } as T,
    },

    // ─── Dental treatment table section ──────────────────────────────
    dentalTable: {
      cardTitle: {
        en: 'Dental treatment table',
        fr: 'Tableau de traitement dentaire',
      } as T,
      cardSubtitle: {
        en: '(Traitement dentaire)',
        fr: '(Traitement dentaire)',
      } as T,
      replace: { en: 'Replace', fr: 'Remplacer' } as T,
      paste: { en: 'Paste', fr: 'Coller' } as T,
      remove: { en: 'Remove', fr: 'Supprimer' } as T,
      desc: {
        en: 'Per-tooth restorative / endodontic / extraction plan. Separate from the orthodontic movement table above — upload it as an image (PNG, JPG or WebP, max 10 MB) so the doctor sees the full plan alongside the odontogram.',
        fr: 'Plan de soins conservateurs / endodontiques / d’extraction par dent. Distinct du tableau des mouvements orthodontiques ci-dessus — téléversez-le sous forme d’image (PNG, JPG ou WebP, max. 10 Mo) afin que le praticien voie le plan complet aux côtés de l’odontogramme.',
      } as T,
      pasteAriaExisting: {
        en: 'Dental treatment table — click then press Ctrl-V to paste a new image',
        fr: 'Tableau de traitement dentaire — cliquez puis appuyez sur Ctrl-V pour coller une nouvelle image',
      } as T,
      loadingImage: { en: 'Loading image…', fr: 'Chargement de l’image…' } as T,
      viewFullAria: {
        en: 'View dental treatment table full size',
        fr: 'Afficher le tableau de traitement dentaire en taille réelle',
      } as T,
      imageAlt: {
        en: 'Dental treatment table',
        fr: 'Tableau de traitement dentaire',
      } as T,
      openFullView: { en: 'Open full view', fr: 'Ouvrir en plein écran' } as T,
      dropzoneAria: {
        en: 'Dental treatment table upload dropzone — click then press Ctrl-V to paste an image',
        fr: 'Zone de dépôt du tableau de traitement dentaire — cliquez puis appuyez sur Ctrl-V pour coller une image',
      } as T,
      noImageYet: {
        en: 'No image uploaded yet',
        fr: 'Aucune image téléversée pour le moment',
      } as T,
      // Composed: "<dropHintBefore> Ctrl + V <dropHintAfter>"
      dropHintBefore: {
        en: 'Upload the dental treatment table as PNG, JPG or WebP, or click this area and press',
        fr: 'Téléversez le tableau de traitement dentaire en PNG, JPG ou WebP, ou cliquez sur cette zone et appuyez sur',
      } as T,
      dropHintAfter: {
        en: 'to paste a screenshot.',
        fr: 'pour coller une capture d’écran.',
      } as T,
      uploadImage: { en: 'Upload image', fr: 'Téléverser l’image' } as T,
      pasteFromClipboard: {
        en: 'Paste from clipboard',
        fr: 'Coller depuis le presse-papiers',
      } as T,
      lightboxAlt: {
        en: 'Dental treatment table — full view',
        fr: 'Tableau de traitement dentaire — plein écran',
      } as T,
      lightboxCaption: {
        en: 'Dental treatment table',
        fr: 'Tableau de traitement dentaire',
      } as T,
      // toast.* messages (paste-from-clipboard flow)
      toasts: {
        notImage: {
          en: 'Pasted content is not an image.',
          fr: 'Le contenu collé n’est pas une image.',
        } as T,
        tooLarge: {
          en: 'Image must be 10 MB or smaller.',
          fr: 'L’image ne doit pas dépasser 10 Mo.',
        } as T,
        noImageOnClipboard: {
          en: 'No image found on the clipboard.',
          fr: 'Aucune image trouvée dans le presse-papiers.',
        } as T,
        // Composed: "<message>. <clipboardReadTip>"
        clipboardReadFailed: {
          en: 'Clipboard read failed',
          fr: 'Échec de la lecture du presse-papiers',
        } as T,
        clipboardReadTip: {
          en: 'Tip: click the upload area and press Ctrl-V.',
          fr: 'Astuce : cliquez sur la zone de téléversement et appuyez sur Ctrl-V.',
        } as T,
        noProgrammaticRead: {
          en: 'Your browser does not allow programmatic clipboard reads. Click the upload area and press Ctrl-V instead.',
          fr: 'Votre navigateur n’autorise pas la lecture automatique du presse-papiers. Cliquez plutôt sur la zone de téléversement et appuyez sur Ctrl-V.',
        } as T,
      },
    },

    // ─── Analyses: CBCT + cephalometric PDFs (treatment-plan-documents.tsx)
    analyses: {
      cardTitle: { en: 'Analyses', fr: 'Analyses' } as T,
      cardSubtitle: {
        en: '(CBCT · Cephalometric)',
        fr: '(CBCT · Céphalométrie)',
      } as T,
      descPlanner: {
        en: 'Add the CBCT and cephalometric analysis reports of this plan as PDF files: drop each one on its slot or choose it. The doctor reads them here.',
        fr: 'Ajoutez les rapports d’analyse CBCT et céphalométrique de ce plan en PDF : déposez chacun sur son emplacement ou choisissez-le. Le praticien les consulte ici.',
      } as T,
      descReader: {
        en: 'The CBCT and cephalometric analysis reports of this plan.',
        fr: 'Les rapports d’analyse CBCT et céphalométrique de ce plan.',
      } as T,
      kinds: {
        cbct_analysis: {
          title: { en: 'CBCT analysis', fr: 'Analyse CBCT' } as T,
          removeTitle: {
            en: 'Remove the CBCT analysis?',
            fr: 'Supprimer l’analyse CBCT ?',
          } as T,
        },
        cephalometric_analysis: {
          title: {
            en: 'Cephalometric analysis',
            fr: 'Analyse céphalométrique',
          } as T,
          removeTitle: {
            en: 'Remove the cephalometric analysis?',
            fr: 'Supprimer l’analyse céphalométrique ?',
          } as T,
        },
      },
      empty: { en: 'No PDF yet', fr: 'Aucun PDF pour le moment' } as T,
      dropHint: {
        en: 'Drag and drop the PDF here, or',
        fr: 'Glissez-déposez le PDF ici, ou',
      } as T,
      choose: { en: 'Choose a PDF', fr: 'Choisir un PDF' } as T,
      limits: { en: 'PDF · 25 MB max', fr: 'PDF · 25 Mo max.' } as T,
      dropzoneAria: {
        en: '{title}: choose a PDF, or drop one here',
        fr: '{title} : choisir un PDF, ou en déposer un ici',
      } as T,
      dropToUpload: { en: 'Drop to add it', fr: 'Déposez pour l’ajouter' } as T,
      dropToReplace: { en: 'Drop to replace', fr: 'Déposer pour remplacer' } as T,
      uploading: {
        en: 'Uploading… {percent} %',
        fr: 'Envoi… {percent} %',
      } as T,
      checking: { en: 'Checking the file…', fr: 'Vérification du fichier…' } as T,
      progressAria: { en: 'Upload progress', fr: 'Progression de l’envoi' } as T,
      loadingPreview: { en: 'Loading the PDF…', fr: 'Chargement du PDF…' } as T,
      loadFailed: {
        en: 'The PDF could not be loaded.',
        fr: 'Le PDF n’a pas pu être chargé.',
      } as T,
      retry: { en: 'Try again', fr: 'Réessayer' } as T,
      previewFailed: {
        en: 'No preview: the file looks damaged. You can still download it.',
        fr: 'Pas d’aperçu : le fichier semble endommagé. Vous pouvez quand même le télécharger.',
      } as T,
      previewProtected: {
        en: 'This PDF is password-protected: download it to open it.',
        fr: 'Ce PDF est protégé par un mot de passe : téléchargez-le pour l’ouvrir.',
      } as T,
      pageFailed: {
        en: 'This page could not be displayed.',
        fr: 'Cette page n’a pas pu être affichée.',
      } as T,
      openAria: {
        en: 'Open the {title} in full view',
        fr: 'Ouvrir « {title} » en plein écran',
      } as T,
      openFull: { en: 'Open full view', fr: 'Ouvrir en plein écran' } as T,
      open: { en: 'Open', fr: 'Ouvrir' } as T,
      download: { en: 'Download', fr: 'Télécharger' } as T,
      replace: { en: 'Replace', fr: 'Remplacer' } as T,
      remove: { en: 'Remove', fr: 'Supprimer' } as T,
      removeDesc: {
        en: 'The PDF “{name}” will be removed from this treatment plan.',
        fr: 'Le PDF « {name} » sera retiré de ce plan de traitement.',
      } as T,
      pagesOne: { en: '1 page', fr: '1 page' } as T,
      pagesMany: { en: '{count} pages', fr: '{count} pages' } as T,
      pageOf: { en: 'Page {page} of {count}', fr: 'Page {page} sur {count}' } as T,
      pageAria: { en: 'Page {page}', fr: 'Page {page}' } as T,
      addedOn: { en: 'Added on {date}', fr: 'Ajouté le {date}' } as T,
      addedOnBy: {
        en: 'Added on {date} by {name}',
        fr: 'Ajouté le {date} par {name}',
      } as T,
      toasts: {
        uploaded: { en: '{title} uploaded.', fr: '{title} ajoutée.' } as T,
        removed: { en: '{title} removed.', fr: '{title} supprimée.' } as T,
      },
      errors: {
        notPdf: {
          en: 'Only PDF files are accepted.',
          fr: 'Seuls les fichiers PDF sont acceptés.',
        } as T,
        tooLarge: {
          en: 'The PDF must be 25 MB or smaller.',
          fr: 'Le PDF ne doit pas dépasser 25 Mo.',
        } as T,
        empty: { en: 'This file is empty.', fr: 'Ce fichier est vide.' } as T,
        fileRequired: {
          en: 'No file was received. Choose the PDF again.',
          fr: 'Aucun fichier reçu. Choisissez à nouveau le PDF.',
        } as T,
        activeContent: {
          en: 'This PDF contains active content (JavaScript). Save it again with Print → PDF, then retry.',
          fr: 'Ce PDF contient du contenu actif (JavaScript). Réenregistrez-le avec Imprimer → PDF, puis réessayez.',
        } as T,
        unsafe: {
          en: 'This file was refused by the security check.',
          fr: 'Ce fichier a été refusé par le contrôle de sécurité.',
        } as T,
        oneFile: {
          en: 'Drop one PDF at a time.',
          fr: 'Déposez un seul PDF à la fois.',
        } as T,
        busy: {
          en: 'Wait until the current upload finishes.',
          fr: 'Attendez la fin de l’envoi en cours.',
        } as T,
        downloadFailed: {
          en: 'The download failed.',
          fr: 'Le téléchargement a échoué.',
        } as T,
      },
    },

    // ─── Treatment conversation card wrapper ─────────────────────────
    conversationCardTitle: {
      en: 'Treatment Conversation',
      fr: 'Conversation du traitement',
    } as T,

    // ─── Approve / Reject decision bar ───────────────────────────────
    approval: {
      approvedTitle: {
        en: 'Plan approved',
        fr: 'Plan approuvé',
      } as T,
      alreadyApproved: {
        en: 'This plan has already been approved.',
        fr: 'Ce plan a déjà été approuvé.',
      } as T,
      approvedDate: {
        en: 'Approved on {date}',
        fr: 'Approuvé le {date}',
      } as T,
      rejectedTitle: {
        en: 'Plan rejected',
        fr: 'Plan rejeté',
      } as T,
      wasRejected: {
        en: 'This plan was rejected — the designer will send a new version.',
        fr: 'Ce plan a été rejeté — le concepteur enverra une nouvelle version.',
      } as T,
      rejectedDate: {
        en: 'Rejected on {date}',
        fr: 'Rejeté le {date}',
      } as T,
      awaitingTitle: {
        en: 'Awaiting designer',
        fr: 'En attente du concepteur',
      } as T,
      awaitingDesigner: {
        en: 'Awaiting the designer — buttons unlock once the plan is marked ready.',
        fr: 'En attente du concepteur — les boutons se débloquent une fois le plan marqué comme prêt.',
      } as T,
      rejectDialogTitle: {
        en: 'Reject treatment plan',
        fr: 'Rejeter le plan de traitement',
      } as T,
      rejectDialogDesc: {
        en: 'Explain clearly what must be corrected. Your reason will be posted in the treatment conversation for the designer.',
        fr: 'Expliquez clairement ce qui doit être corrigé. Votre raison sera publiée dans la conversation du traitement pour le concepteur.',
      } as T,
      rejectReasonLabel: {
        en: 'Reason for rejection',
        fr: 'Raison du rejet',
      } as T,
      rejectReasonPlaceholder: {
        en: 'Example: reduce proclination on the upper incisors, avoid IPR between 12/11, and review midline correction.',
        fr: 'Exemple : réduire la proclinaison des incisives supérieures, éviter l’IPR entre 12/11 et revoir la correction de la ligne médiane.',
      } as T,
      rejectReasonHelp: {
        en: 'This note becomes a rejection message in the chat and stays in the case history.',
        fr: 'Cette note devient un message de rejet dans le chat et reste dans l’historique du cas.',
      } as T,
      cancelReject: { en: 'Cancel', fr: 'Annuler' } as T,
      confirmReject: {
        en: 'Reject and send reason',
        fr: 'Rejeter et envoyer la raison',
      } as T,
      reject: { en: 'Reject', fr: 'Rejeter' } as T,
      approve: { en: 'Approve', fr: 'Approuver' } as T,
    },

    // ─── Closed supplemental request (canceled, cancelled, rejected) ──
    // lib/orders/closed-request.ts: the read-only card shown instead of
    // the plan actions; lib/hooks/plan-approval-refusal.ts: the toast of
    // each step the API refuses with 409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED.
    // FR: a no-break space before « : », so a wrapped line (the card on a
    // phone, a toast) never starts with the colon.
    closedRequest: {
      title: { en: 'Request closed', fr: 'Demande clôturée' } as T,
      body: {
        en: 'This request was canceled or rejected: its treatment plan can no longer be sent, approved or rejected, and no new plan can be created.',
        fr: 'Cette demande a été annulée ou refusée\u00a0: son plan de traitement ne peut plus être envoyé, approuvé ni rejeté, et aucun nouveau plan ne peut être créé.',
      } as T,
      refusals: {
        create: {
          en: 'This request is closed: no treatment plan can be created.',
          fr: 'Cette demande est clôturée\u00a0: aucun plan ne peut être créé.',
        } as T,
        send: {
          en: 'This request is closed: its plan can no longer be sent.',
          fr: 'Cette demande est clôturée\u00a0: son plan ne peut plus être envoyé.',
        } as T,
        renew: {
          en: 'This request is closed: no new plan version can be created.',
          fr: 'Cette demande est clôturée\u00a0: aucune nouvelle version du plan ne peut être créée.',
        } as T,
        approve: {
          en: 'This request is closed: its plan can no longer be approved.',
          fr: 'Cette demande est clôturée\u00a0: son plan ne peut plus être approuvé.',
        } as T,
        reject: {
          en: 'This request is closed: its plan can no longer be rejected.',
          fr: 'Cette demande est clôturée\u00a0: son plan ne peut plus être rejeté.',
        } as T,
      },
    },
  },

  // ════════════════════════════════════════════════════════════════════
  // treatment-conversation.tsx — order-scoped chat thread
  // ════════════════════════════════════════════════════════════════════
  treatmentChat: {
    // ─── Connection chip ─────────────────────────────────────────────
    conversation: { en: 'Conversation', fr: 'Conversation' } as T,
    liveConnected: {
      en: 'Live updates connected',
      fr: 'Mises à jour en direct connectées',
    } as T,
    reconnecting: { en: 'Reconnecting…', fr: 'Reconnexion…' } as T,
    live: { en: 'Live', fr: 'En direct' } as T,
    offline: { en: 'Offline', fr: 'Hors ligne' } as T,

    // ─── Empty / timeline states ─────────────────────────────────────
    emptyState: {
      en: 'No messages yet. Start the conversation below.',
      fr: 'Aucun message pour le moment. Démarrez la conversation ci-dessous.',
    } as T,

    // The server writes these lines in English; the page says them in the
    // reader's language (treatment-conversation.tsx).
    system: {
      planReady: { en: 'Plan ready for review', fr: 'Plan prêt pour examen' } as T,
      planApproved: { en: 'Plan approved', fr: 'Plan approuvé' } as T,
      planRejected: { en: 'Plan rejected', fr: 'Plan rejeté' } as T,
      reason: { en: 'Reason: {reason}', fr: 'Motif : {reason}' } as T,
      replacement: {
        en: 'Replacement plan created: {name}',
        fr: 'Plan de remplacement créé : {name}',
      } as T,
      draftFromRejected: {
        en: '{name}: draft created from the rejected plan.',
        fr: '{name} : brouillon créé à partir du plan rejeté.',
      } as T,
    },

    // ─── Composer ────────────────────────────────────────────────────
    messagePlaceholder: {
      en: 'Write a message…',
      fr: 'Écrivez un message…',
    } as T,
    attachFiles: { en: 'Attach files', fr: 'Joindre des fichiers' } as T,
    sendTooltip: { en: 'Send (Enter)', fr: 'Envoyer (Entrée)' } as T,
    categoryLabel: {
      en: 'Category for attached files:',
      fr: 'Catégorie des fichiers joints :',
    } as T,
    autoDetect: { en: 'Auto-detect', fr: 'Détection automatique' } as T,

    // ─── Attachments / lightbox ──────────────────────────────────────
    fallbackAttachmentName: { en: 'attachment', fr: 'pièce jointe' } as T,
    couldNotLoadImage: {
      en: 'Could not load image',
      fr: 'Impossible de charger l’image',
    } as T,
    openInFullView: {
      en: 'Open {name} in full view',
      fr: 'Ouvrir {name} en plein écran',
    } as T,
    failedToOpenAttachment: {
      en: 'Failed to open attachment',
      fr: 'Échec de l’ouverture de la pièce jointe',
    } as T,
  },
  // ════════════════════════════════════════════════════════════════════
  // aligner-deliveries-panel.tsx — aligners handed to the patient
  // ════════════════════════════════════════════════════════════════════
  alignerDeliveries: {
    sectionTitle: { en: 'Aligner deliveries', fr: 'Livraison des aligneurs' } as T,
    deliveredLabel: { en: 'Delivered aligners', fr: 'Aligneurs livrés' } as T,
    progressLabel: { en: 'Progress', fr: 'Avancement' } as T,
    nextLabel: { en: 'Next aligner', fr: 'Prochain aligneur' } as T,
    progress: {
      en: '{delivered} / {total} aligners delivered',
      fr: '{delivered} / {total} aligneurs livrés',
    } as T,
    progressNoTotal: {
      en: '{delivered} aligners delivered',
      fr: '{delivered} aligneurs livrés',
    } as T,
    remaining: { en: 'Remaining: {count}', fr: 'Restants : {count}' } as T,
    complete: { en: 'Series complete', fr: 'Série complète' } as T,
    none: { en: 'None yet', fr: 'Aucun pour l’instant' } as T,
    totalUnknown: {
      en: 'The total number of aligners is entered with the first delivery.',
      fr: 'Le nombre total d’aligneurs est saisi lors de la première livraison.',
    } as T,
    notDeliverable: {
      en: 'Deliveries cannot be recorded for an order in this status.',
      fr: 'Aucune livraison ne peut être enregistrée pour une commande dans ce statut.',
    } as T,
    viewHistory: { en: 'History ({count})', fr: 'Historique ({count})' } as T,
    openHistory: {
      en: 'Show the delivery history',
      fr: 'Afficher l’historique des livraisons',
    } as T,
    recordAction: { en: 'Record a delivery', fr: 'Enregistrer une livraison' } as T,
    editTotal: { en: 'Edit total', fr: 'Modifier le total' } as T,
    loadError: {
      en: 'Could not load the aligner deliveries.',
      fr: 'Impossible de charger les livraisons d’aligneurs.',
    } as T,
    retry: { en: 'Retry', fr: 'Réessayer' } as T,
    history: {
      title: { en: 'Delivery history', fr: 'Historique des livraisons' } as T,
      description: {
        en: 'Every batch of aligners handed to the patient, oldest first.',
        fr: 'Chaque lot d’aligneurs remis au patient, du plus ancien au plus récent.',
      } as T,
      empty: { en: 'No delivery recorded yet.', fr: 'Aucune livraison enregistrée.' } as T,
      date: { en: 'Delivery date', fr: 'Date de livraison' } as T,
      from: { en: 'From', fr: 'Du n°' } as T,
      to: { en: 'To', fr: 'Au n°' } as T,
      quantity: { en: 'Quantity', fr: 'Quantité' } as T,
      recordedBy: { en: 'Recorded by', fr: 'Enregistré par' } as T,
      total: { en: 'Total delivered', fr: 'Total livré' } as T,
      close: { en: 'Close', fr: 'Fermer' } as T,
    },
    form: {
      title: { en: 'Record a delivery', fr: 'Enregistrer une livraison' } as T,
      description: {
        en: 'Enter the aligners handed to the patient. An aligner already delivered cannot be delivered again.',
        fr: 'Indiquez les aligneurs remis au patient. Un aligneur déjà livré ne peut pas l’être une seconde fois.',
      } as T,
      date: { en: 'Delivery date', fr: 'Date de livraison' } as T,
      from: { en: 'From aligner', fr: 'Du n°' } as T,
      to: { en: 'To aligner', fr: 'Au n°' } as T,
      total: { en: 'Total aligners in the series', fr: 'Nombre total d’aligneurs de la série' } as T,
      totalHint: {
        en: 'Asked once, on the first delivery.',
        fr: 'Demandé une seule fois, à la première livraison.',
      } as T,
      quantity: { en: 'Quantity: {count}', fr: 'Quantité : {count}' } as T,
      submit: { en: 'Record delivery', fr: 'Enregistrer' } as T,
      cancel: { en: 'Cancel', fr: 'Annuler' } as T,
    },
    validation: {
      required: { en: 'Required.', fr: 'Obligatoire.' } as T,
      order: {
        en: '“From” cannot be greater than “To”.',
        fr: 'Le n° de départ ne peut pas dépasser le n° d’arrivée.',
      } as T,
      total: {
        en: 'Enter the total number of aligners (1 to {max}).',
        fr: 'Indiquez le nombre total d’aligneurs (1 à {max}).',
      } as T,
      beyondTotal: {
        en: 'The series has only {total} aligners.',
        fr: 'La série ne compte que {total} aligneurs.',
      } as T,
      overlap: {
        en: 'Aligners {from} → {to} were already delivered on {date}.',
        fr: 'Les aligneurs {from} → {to} ont déjà été livrés le {date}.',
      } as T,
      future: {
        en: 'The delivery date cannot be in the future.',
        fr: 'La date de livraison ne peut pas être dans le futur.',
      } as T,
      beforeOrder: {
        en: 'The delivery cannot be dated before the order was created ({date}).',
        fr: 'La livraison ne peut pas être antérieure à la création de la commande ({date}).',
      } as T,
      min: {
        en: 'Aligner numbers start at 1.',
        fr: 'La numérotation des aligneurs commence à 1.',
      } as T,
      totalBelow: {
        en: 'Cannot be below {min}: aligner {min} has already been delivered.',
        fr: 'Impossible sous {min} : l’aligneur {min} a déjà été livré.',
      } as T,
    },
    totalForm: {
      title: { en: 'Edit the series size', fr: 'Modifier le nombre total d’aligneurs' } as T,
      description: {
        en: 'Correct the total if it was entered wrongly. It can never be lower than the highest aligner already delivered.',
        fr: 'Corrigez le total s’il a été mal saisi. Il ne peut jamais être inférieur au dernier aligneur livré.',
      } as T,
      label: { en: 'Total aligners', fr: 'Nombre total d’aligneurs' } as T,
      submit: { en: 'Save', fr: 'Enregistrer' } as T,
    },
    toasts: {
      recorded: {
        en: 'Aligners {from} → {to} recorded as delivered.',
        fr: 'Aligneurs {from} → {to} enregistrés comme livrés.',
      } as T,
      totalUpdated: {
        en: 'Series size set to {total} aligners.',
        fr: 'Nombre total d’aligneurs fixé à {total}.',
      } as T,
    },
    // Keyed by the backend errorCode (AlignerDeliveryErrorCode).
    errors: {
      ALIGNER_RANGE_INVALID: {
        en: 'Invalid range: “from” must be at least 1 and not greater than “to”.',
        fr: 'Plage invalide : le n° de départ doit être au moins 1 et ne pas dépasser le n° d’arrivée.',
      } as T,
      ALIGNER_RANGE_OUT_OF_BOUNDS: {
        en: 'This range goes beyond the aligners of the series.',
        fr: 'Cette plage dépasse le nombre d’aligneurs de la série.',
      } as T,
      ALIGNER_TOTAL_REQUIRED: {
        en: 'Enter the total number of aligners for this first delivery.',
        fr: 'Indiquez le nombre total d’aligneurs pour cette première livraison.',
      } as T,
      ALIGNER_TOTAL_ALREADY_SET: {
        en: 'The series size is already set — use “Edit total” to correct it.',
        fr: 'Le nombre total est déjà défini — utilisez « Modifier le total » pour le corriger.',
      } as T,
      ALIGNER_TOTAL_BELOW_DELIVERED: {
        en: 'The total cannot be lower than an aligner already delivered.',
        fr: 'Le total ne peut pas être inférieur à un aligneur déjà livré.',
      } as T,
      ALIGNER_DELIVERY_DUPLICATE: {
        en: 'These aligners have already been delivered.',
        fr: 'Ces aligneurs ont déjà été livrés.',
      } as T,
      ALIGNER_DELIVERY_OVERLAP: {
        en: 'Some of these aligners have already been delivered.',
        fr: 'Certains de ces aligneurs ont déjà été livrés.',
      } as T,
      ALIGNER_DELIVERY_DATE_INVALID: {
        en: 'Invalid delivery date.',
        fr: 'Date de livraison invalide.',
      } as T,
      ALIGNER_DELIVERY_DATE_IN_FUTURE: {
        en: 'A delivery cannot be dated in the future.',
        fr: 'Une livraison ne peut pas être datée dans le futur.',
      } as T,
      ALIGNER_DELIVERY_DATE_BEFORE_ORDER: {
        en: 'A delivery cannot be dated before its order was created.',
        fr: 'Une livraison ne peut pas être antérieure à la création de sa commande.',
      } as T,
      ORDER_NOT_DELIVERABLE: {
        en: 'Deliveries cannot be recorded for this order in its current status.',
        fr: 'Aucune livraison ne peut être enregistrée pour cette commande dans son statut actuel.',
      } as T,
    },
  },
};
