import type { Lang } from './dict';

type T = Record<Lang, string>;

/** Auth, onboarding and public patient-viewer strings — spread into dict. */
export const authDomainDict = {
  // ─── Authentication pages (login / signup / forgot / reset / verify) ─
  authPages: {
    // login-form.tsx
    login: {
      title: { en: 'Login to your account', fr: 'Connectez-vous à votre compte' } as T,
      subtitle: {
        en: 'Enter your email below to login to your account',
        fr: 'Saisissez votre e-mail ci-dessous pour vous connecter à votre compte',
      } as T,
      backendDownTitle: {
        en: 'Connection to the server is unstable',
        fr: 'Connexion au serveur difficile',
      } as T,
      backendDownDesc: {
        en: 'The app has not been able to reach the server for the last few seconds. Check your internet connection, then try again — you can still attempt to sign in.',
        fr: 'L’application ne parvient pas à joindre le serveur depuis quelques secondes. Vérifiez votre connexion internet, puis réessayez — vous pouvez quand même tenter de vous connecter.',
      } as T,
      failedTitle: { en: 'Login failed', fr: 'Échec de la connexion' } as T,
      failedFallback: {
        en: 'Email or password is incorrect.',
        fr: 'L’e-mail ou le mot de passe est incorrect.',
      } as T,
      emailLabel: { en: 'Email', fr: 'E-mail' } as T,
      passwordLabel: { en: 'Password', fr: 'Mot de passe' } as T,
      forgotLink: { en: 'Forgot your password?', fr: 'Mot de passe oublié ?' } as T,
      submit: { en: 'Login', fr: 'Se connecter' } as T,
      submitting: { en: 'Logging in...', fr: 'Connexion en cours...' } as T,
      noAccount: { en: 'Don’t have an account?', fr: 'Vous n’avez pas de compte ?' } as T,
      signUpLink: { en: 'Sign up', fr: 'Créer un compte' } as T,
    },

    // login/page.tsx + signup/page.tsx: logo + the brand film panel
    common: {
      logoAlt: { en: 'Oralign Logo', fr: 'Logo Oralign' } as T,
      // Email typo hint (lib/email-typos.ts), signup + verify-email.
      didYouMean: { en: 'Did you mean {email}?', fr: 'Vouliez-vous dire {email} ?' } as T,
      useSuggestion: { en: 'Use it', fr: 'Corriger' } as T,
      // SpamHint (components/auth/spam-hint.tsx): verify-email + forgot-password.
      spamTitle: {
        en: 'Can’t find the email? Check your spam folder.',
        fr: 'Vous ne trouvez pas l’e-mail ? Vérifiez vos spams.',
      } as T,
      spamBody: {
        en: 'It can take a minute to arrive, and it may be in your Spam (Junk) or Promotions folder. If it is there, mark it as “Not spam” so our next emails reach your inbox.',
        fr: 'Il peut mettre une minute à arriver et se trouver dans le dossier Spam (Courrier indésirable) ou Promotions. Si c’est le cas, marquez-le comme « Non spam » pour recevoir nos prochains e-mails dans votre boîte de réception.',
      } as T,
      filmAlt: {
        en: 'The black ORALIGN case opens above the yellow one to reveal the aligner',
        fr: 'L’étui noir ORALIGN s’ouvre au-dessus de l’étui jaune et dévoile l’aligneur',
      } as T,
      playFilm: { en: 'Play the video', fr: 'Lire la vidéo' } as T,
      pauseFilm: { en: 'Pause the video', fr: 'Mettre la vidéo en pause' } as T,
    },

    // signup-form.tsx
    signup: {
      title: { en: 'Create your account', fr: 'Créez votre compte' } as T,
      subtitleBefore: {
        en: 'Oralign is for dental professionals.',
        fr: 'Oralign est destiné aux professionnels dentaires.',
      } as T,
      subtitleEmphasis: { en: 'Dentists only.', fr: 'Praticiens uniquement.' } as T,
      fullNameLabel: { en: 'Full Name', fr: 'Nom complet' } as T,
      fullNamePlaceholder: { en: 'Dr. Jane Smith', fr: 'Dr. Jane Smith' } as T,
      fullNameHelp: {
        en: '“Dr.” will be added automatically if not included.',
        fr: '« Dr. » sera ajouté automatiquement s’il n’est pas indiqué.',
      } as T,
      // A clinic signs up under its own name, without the « Dr. » title.
      clinicAccountLabel: {
        en: 'This is a clinic (no “Dr.”)',
        fr: 'C’est une clinique (sans « Dr. »)',
      } as T,
      clinicNameLabel: { en: 'Clinic name', fr: 'Nom de la clinique' } as T,
      clinicNamePlaceholder: { en: 'Les Pins Clinic', fr: 'Clinique Les Pins' } as T,
      clinicNameHelp: {
        en: 'Saved exactly as you type it.',
        fr: 'Enregistré tel que vous l’écrivez.',
      } as T,
      emailLabel: { en: 'Email', fr: 'E-mail' } as T,
      emailPlaceholder: { en: 'jane@clinic.com', fr: 'jane@cabinet.com' } as T,
      passwordLabel: { en: 'Password', fr: 'Mot de passe' } as T,
      passwordHelp: {
        en: 'Must be at least 8 characters.',
        fr: 'Doit comporter au moins 8 caractères.',
      } as T,
      phoneLabel: { en: 'Phone', fr: 'Téléphone' } as T,
      submit: { en: 'Create account', fr: 'Créer un compte' } as T,
      submitting: { en: 'Creating account…', fr: 'Création du compte…' } as T,
      hasAccount: { en: 'Already have an account?', fr: 'Vous avez déjà un compte ?' } as T,
      signInLink: { en: 'Sign in', fr: 'Se connecter' } as T,
    },

    // Shared password show/hide toggle aria-labels
    password: {
      show: { en: 'Show password', fr: 'Afficher le mot de passe' } as T,
      hide: { en: 'Hide password', fr: 'Masquer le mot de passe' } as T,
    },

    // forgot-password/page.tsx
    forgot: {
      title: { en: 'Forgot Password', fr: 'Mot de passe oublié' } as T,
      desc: {
        en: 'Enter your email address and we’ll send you a link to reset your password.',
        fr: 'Saisissez votre adresse e-mail et nous vous enverrons un lien pour réinitialiser votre mot de passe.',
      } as T,
      successTitle: { en: 'Check Your Email', fr: 'Vérifiez votre e-mail' } as T,
      successDesc: {
        en: 'We’ve sent you a password reset link. Please check your email and follow the instructions.',
        fr: 'Nous vous avons envoyé un lien de réinitialisation du mot de passe. Veuillez consulter votre e-mail et suivre les instructions.',
      } as T,
      backToLogin: { en: 'Back to Login', fr: 'Retour à la connexion' } as T,
      emailLabel: { en: 'Email', fr: 'E-mail' } as T,
      submit: { en: 'Send Reset Link', fr: 'Envoyer le lien de réinitialisation' } as T,
      submitting: { en: 'Sending...', fr: 'Envoi en cours...' } as T,
      rememberPassword: {
        en: 'Remember your password?',
        fr: 'Vous vous souvenez de votre mot de passe ?',
      } as T,
      loginLink: { en: 'Login', fr: 'Se connecter' } as T,
    },

    // reset-password/page.tsx
    reset: {
      title: { en: 'Reset Password', fr: 'Réinitialiser le mot de passe' } as T,
      desc: { en: 'Enter your new password below.', fr: 'Saisissez votre nouveau mot de passe ci-dessous.' } as T,
      newPasswordLabel: { en: 'New Password', fr: 'Nouveau mot de passe' } as T,
      newPasswordHelp: {
        en: 'Must be at least 8 characters long.',
        fr: 'Doit comporter au moins 8 caractères.',
      } as T,
      confirmPasswordLabel: { en: 'Confirm Password', fr: 'Confirmer le mot de passe' } as T,
      submit: { en: 'Reset Password', fr: 'Réinitialiser le mot de passe' } as T,
      submitting: { en: 'Resetting...', fr: 'Réinitialisation en cours...' } as T,
      rememberPassword: {
        en: 'Remember your password?',
        fr: 'Vous vous souvenez de votre mot de passe ?',
      } as T,
      loginLink: { en: 'Login', fr: 'Se connecter' } as T,
    },

    // verify-email-card.tsx
    verify: {
      title: { en: 'Check your inbox', fr: 'Consultez votre boîte de réception' } as T,
      descBefore: {
        en: 'We sent a 6-digit verification code to',
        fr: 'Nous avons envoyé un code de vérification à 6 chiffres à',
      } as T,
      descFallbackEmail: { en: 'your email address', fr: 'votre adresse e-mail' } as T,
      descAfter: {
        en: '. Enter it below to continue.',
        fr: '. Saisissez-le ci-dessous pour continuer.',
      } as T,
      changeEmail: { en: 'Wrong address? Change it', fr: 'Pas la bonne adresse ? Modifiez-la' } as T,
      notFound: {
        en: 'No account uses {email}. Check the address for a typo, correct it above, then enter your code again.',
        fr: 'Aucun compte n’utilise l’adresse {email}. Vérifiez-la (faute de frappe ?), corrigez-la ci-dessus, puis saisissez à nouveau votre code.',
      } as T,
      emailLabel: { en: 'Email', fr: 'E-mail' } as T,
      emailPlaceholder: { en: 'you@example.com', fr: 'vous@exemple.com' } as T,
      codeLabel: { en: 'Verification code', fr: 'Code de vérification' } as T,
      codePlaceholder: { en: '123456', fr: '123456' } as T,
      submit: { en: 'Verify email', fr: 'Vérifier l’e-mail' } as T,
      submitting: { en: 'Verifying…', fr: 'Vérification…' } as T,
      errorHint: {
        en: 'If your code expired or you can’t find the email, click “Resend code” below to get a fresh one.',
        fr: 'Si votre code a expiré ou si vous ne trouvez pas l’e-mail, cliquez sur « Renvoyer le code » ci-dessous pour en obtenir un nouveau.',
      } as T,
      noCode: { en: 'Didn’t receive the code?', fr: 'Vous n’avez pas reçu le code ?' } as T,
      resend: { en: 'Resend code', fr: 'Renvoyer le code' } as T,
      resending: { en: 'Sending…', fr: 'Envoi…' } as T,
      resendIn: { en: 'Resend in {n}s', fr: 'Renvoyer dans {n} s' } as T,
      emailRequiredToast: {
        en: 'Please enter your email address first.',
        fr: 'Veuillez d’abord saisir votre adresse e-mail.',
      } as T,
      verifyFailedFallback: {
        en: 'Failed to verify email',
        fr: 'Échec de la vérification de l’e-mail',
      } as T,
    },

    // Server error codes of the auth screens (getApiErrorMessage in
    // lib/hooks/use-auth.ts): the server's own sentence is English.
    apiErrors: {
      invalidCredentials: {
        en: 'Invalid email or password.',
        fr: 'E-mail ou mot de passe incorrect.',
      } as T,
      accountInactive: {
        en: 'This account is deactivated. Please contact support.',
        fr: 'Ce compte est désactivé. Contactez le support.',
      } as T,
      accountLocked: {
        en: 'This account is temporarily locked after too many failed attempts.',
        fr: 'Ce compte est temporairement bloqué après trop de tentatives échouées.',
      } as T,
      // {minutes}: the server's retryAfterMinutes (≥ 1); "min" needs no plural.
      accountLockedFor: {
        en: 'This account is locked after too many failed attempts. Try again in {minutes} min.',
        fr: 'Ce compte est bloqué après trop de tentatives échouées. Réessayez dans {minutes} min.',
      } as T,
      invalidCode: {
        en: 'Invalid verification code.',
        fr: 'Code de vérification incorrect.',
      } as T,
      codeExpired: {
        en: 'This verification code has expired. Request a new one.',
        fr: 'Ce code de vérification a expiré. Demandez-en un nouveau.',
      } as T,
      codeInvalidated: {
        en: 'Too many incorrect attempts. Request a new verification code.',
        fr: 'Trop de tentatives incorrectes. Demandez un nouveau code de vérification.',
      } as T,
      noVerificationCode: {
        en: 'No verification code is pending. Request a new one.',
        fr: 'Aucun code de vérification en attente. Demandez-en un nouveau.',
      } as T,
      alreadyVerified: {
        en: 'This email address is already verified.',
        fr: 'Cette adresse e-mail est déjà vérifiée.',
      } as T,
    },

    // Validation messages (zod factories) for auth forms
    validation: {
      emailInvalid: { en: 'Invalid email address', fr: 'Adresse e-mail invalide' } as T,
      passwordRequired: { en: 'Password is required', fr: 'Le mot de passe est obligatoire' } as T,
      passwordMin8: {
        en: 'Password must be at least 8 characters',
        fr: 'Le mot de passe doit comporter au moins 8 caractères',
      } as T,
      fullNameMin2: {
        en: 'Full name must be at least 2 characters',
        fr: 'Le nom complet doit comporter au moins 2 caractères',
      } as T,
      fullNameMax120: {
        en: 'Full name must be at most 120 characters',
        fr: 'Le nom complet doit comporter au plus 120 caractères',
      } as T,
      phoneRequired: { en: 'Phone number is required', fr: 'Le numéro de téléphone est obligatoire' } as T,
      phoneFormat: {
        en: 'Phone must be in international format (e.g. +21612345678)',
        fr: 'Le téléphone doit être au format international (ex. +21612345678)',
      } as T,
      countryRequired: { en: 'Country is required', fr: 'Le pays est obligatoire' } as T,
      countryFormat: {
        en: 'Country must be a 2-letter ISO code (e.g. TN)',
        fr: 'Le pays doit être un code ISO à 2 lettres (ex. TN)',
      } as T,
      codeRequired: {
        en: 'Verification code is required',
        fr: 'Le code de vérification est obligatoire',
      } as T,
      tokenRequired: { en: 'Token is required', fr: 'Le jeton est obligatoire' } as T,
      passwordsMismatch: {
        en: 'Passwords do not match',
        fr: 'Les mots de passe ne correspondent pas',
      } as T,
    },
  },

  // ─── Onboarding flow (profile / clinic / pending + shell + guard) ───
  onboardingPages: {
    // onboarding-shell.tsx
    shell: {
      homeAria: { en: 'Oralign home', fr: 'Accueil Oralign' } as T,
      logoAlt: { en: 'Oralign', fr: 'Oralign' } as T,
      stepsAria: { en: 'Onboarding steps', fr: 'Étapes d’inscription' } as T,
      signOut: { en: 'Sign out', fr: 'Se déconnecter' } as T,
      stepVerify: { en: 'Verify email', fr: 'Vérifier l’e-mail' } as T,
      stepProfile: { en: 'Profile', fr: 'Profil' } as T,
      stepClinic: { en: 'Clinic', fr: 'Cabinet' } as T,
      stepApproval: { en: 'Approval', fr: 'Approbation' } as T,
    },

    // onboarding/password/page.tsx — first sign-in on a temporary password
    password: {
      title: { en: 'Choose your password', fr: 'Choisissez votre mot de passe' } as T,
      desc: {
        en: 'Your account was opened with a temporary password. Replace it with one of your own to continue.',
        fr: 'Votre compte a été ouvert avec un mot de passe temporaire. Remplacez-le par un mot de passe personnel pour continuer.',
      } as T,
      account: { en: 'Account: {email}', fr: 'Compte : {email}' } as T,
      loading: { en: 'Loading your account…', fr: 'Chargement de votre compte…' } as T,
      loadError: {
        en: 'Your account could not be loaded. Sign in again to continue.',
        fr: 'Votre compte n’a pas pu être chargé. Reconnectez-vous pour continuer.',
      } as T,
      signInAgain: { en: 'Sign in again', fr: 'Se reconnecter' } as T,
      showPasswords: { en: 'Show the passwords', fr: 'Afficher les mots de passe' } as T,
      currentLabel: { en: 'Temporary password', fr: 'Mot de passe temporaire' } as T,
      currentHint: {
        en: 'The one your administrator gave you.',
        fr: 'Celui que l’administrateur vous a remis.',
      } as T,
      newLabel: { en: 'New password', fr: 'Nouveau mot de passe' } as T,
      newHint: {
        en: 'At least 8 characters. Do not reuse a password from another site.',
        fr: 'Au moins 8 caractères. Ne reprenez pas un mot de passe utilisé ailleurs.',
      } as T,
      confirmLabel: { en: 'Confirm the new password', fr: 'Confirmez le nouveau mot de passe' } as T,
      submit: { en: 'Save and continue', fr: 'Enregistrer et continuer' } as T,
      submitting: { en: 'Saving…', fr: 'Enregistrement…' } as T,
      failedTitle: {
        en: 'Your password was not changed',
        fr: 'Le mot de passe n’a pas été changé',
      } as T,
      failedFallback: {
        en: 'Something went wrong. Please try again.',
        fr: 'Une erreur est survenue. Veuillez réessayer.',
      } as T,
      errors: {
        currentRequired: {
          en: 'Enter the temporary password.',
          fr: 'Saisissez le mot de passe temporaire.',
        } as T,
        min8: { en: 'At least 8 characters.', fr: 'Au moins 8 caractères.' } as T,
        mismatch: {
          en: 'The two passwords do not match.',
          fr: 'Les deux mots de passe ne correspondent pas.',
        } as T,
        sameAsCurrent: {
          en: 'Choose a password different from the temporary one.',
          fr: 'Choisissez un mot de passe différent du mot de passe temporaire.',
        } as T,
        wrongCurrent: {
          en: 'This temporary password is not the right one.',
          fr: 'Ce mot de passe temporaire n’est pas le bon.',
        } as T,
      },
    },

    // onboarding/profile/page.tsx
    profile: {
      title: { en: 'Complete your profile', fr: 'Complétez votre profil' } as T,
      description: {
        en: 'Add your photo (optional): it is shown on the practitioner map. Then check your details.',
        fr: 'Ajoutez votre photo (facultatif) : elle apparaît sur la carte des praticiens. Vérifiez ensuite vos coordonnées.',
      } as T,
    },

    // onboarding/clinic/page.tsx
    clinic: {
      title: { en: 'Set up your clinic', fr: 'Configurez votre cabinet' } as T,
      description: {
        en: 'Tell us about your clinic and when it’s open. Everything is saved in one step — click Save & continue when you’re done.',
        fr: 'Parlez-nous de votre cabinet et de ses horaires d’ouverture. Tout est enregistré en une seule étape — cliquez sur Enregistrer et continuer une fois terminé.',
      } as T,
      dentistOnly: {
        en: 'Clinic setup is only required for dentist accounts.',
        fr: 'La configuration du cabinet n’est requise que pour les comptes praticiens.',
      } as T,
    },

    // onboarding-clinic-form.tsx
    clinicForm: {
      savedToast: { en: 'Clinic setup saved.', fr: 'Configuration du cabinet enregistrée.' } as T,
      mapSectionTitle: { en: 'Map location', fr: 'Emplacement sur la carte' } as T,
      mapSectionDesc: {
        en: 'Drop a pin on the map (or tap “Use My Location”) — we’ll auto-fill the address, city, and country below.',
        fr: 'Placez un repère sur la carte (ou appuyez sur « Utiliser ma position ») — nous remplirons automatiquement l’adresse, la ville et le pays ci-dessous.',
      } as T,
      detailsSectionTitle: { en: 'Clinic details', fr: 'Détails du cabinet' } as T,
      detailsSectionDesc: {
        en: 'Information patients will see when they look up your clinic. Address, city, and country are pre-filled from the map above — edit them if anything needs to be more precise.',
        fr: 'Informations que les patients verront lorsqu’ils consulteront votre cabinet. L’adresse, la ville et le pays sont préremplis à partir de la carte ci-dessus — modifiez-les si quelque chose doit être plus précis.',
      } as T,
      clinicNameLabel: { en: 'Clinic name', fr: 'Nom du cabinet' } as T,
      clinicNamePlaceholder: {
        en: 'Bright Smiles Dental Clinic',
        fr: 'Cabinet dentaire Sourires Éclatants',
      } as T,
      clinicPhoneLabel: { en: 'Clinic phone', fr: 'Téléphone du cabinet' } as T,
      clinicAddressLabel: { en: 'Clinic address', fr: 'Adresse du cabinet' } as T,
      clinicAddressPlaceholder: {
        en: '123 Main Street, suite 4',
        fr: '123 rue Principale, bureau 4',
      } as T,
      descriptionLabel: { en: 'Short description', fr: 'Brève description' } as T,
      descriptionOptional: { en: '(optional)', fr: '(facultatif)' } as T,
      descriptionPlaceholder: {
        en: 'A few words patients will see in your profile',
        fr: 'Quelques mots que les patients verront sur votre profil',
      } as T,
      // Clinic "Matricule fiscal" (doctor tax id) — printed on invoices.
      taxIdLabel: { en: 'Tax registration number', fr: 'Matricule fiscal' } as T,
      taxIdOptional: { en: '(optional)', fr: '(facultatif)' } as T,
      taxIdPlaceholder: { en: '1234567/A/M/000', fr: '1234567/A/M/000' } as T,
      taxIdHelp: {
        en: 'Your clinic tax id (“Matricule fiscal”). Shown on invoices issued to your clinic.',
        fr: 'Le matricule fiscal de votre cabinet. Affiché sur les factures émises à votre cabinet.',
      } as T,
      hoursSectionTitle: { en: 'Working hours', fr: 'Horaires d’ouverture' } as T,
      hoursSectionDesc: {
        en: 'Toggle each day on or off. At least one open day is required.',
        fr: 'Activez ou désactivez chaque jour. Au moins un jour d’ouverture est requis.',
      } as T,
      submit: { en: 'Save & continue', fr: 'Enregistrer et continuer' } as T,
      submitting: { en: 'Saving…', fr: 'Enregistrement…' } as T,
      // Validation (factory)
      vClinicNameRequired: { en: 'Clinic name is required', fr: 'Le nom du cabinet est obligatoire' } as T,
      vClinicAddressRequired: { en: 'Clinic address is required', fr: 'L’adresse du cabinet est obligatoire' } as T,
      vClinicPhoneFormat: {
        en: 'Phone number must be in international format',
        fr: 'Le numéro de téléphone doit être au format international',
      } as T,
      vCityRequired: { en: 'City is required', fr: 'La ville est obligatoire' } as T,
      vCountryRequired: { en: 'Country is required', fr: 'Le pays est obligatoire' } as T,
      vPickLocation: {
        en: 'Pick the clinic location on the map',
        fr: 'Sélectionnez l’emplacement du cabinet sur la carte',
      } as T,
      vTaxIdMax: {
        en: 'Tax id must be 60 characters or fewer',
        fr: 'Le matricule fiscal doit comporter au maximum 60 caractères',
      } as T,
      vTimeFormat: { en: 'Time must be HH:mm', fr: 'L’heure doit être au format HH:mm' } as T,
      vSetAtLeastOneDay: { en: 'Set at least one day', fr: 'Définissez au moins un jour' } as T,
      vOneOpenDay: {
        en: 'At least one day of the week must be open',
        fr: 'Au moins un jour de la semaine doit être ouvert',
      } as T,
      vOpenBeforeClose: {
        en: 'Opening time must be before closing time on every open day',
        fr: 'L’heure d’ouverture doit précéder l’heure de fermeture chaque jour d’ouverture',
      } as T,
    },

    // onboarding/pending/page.tsx
    pending: {
      titleRejected: { en: 'Account not approved', fr: 'Compte non approuvé' } as T,
      titleReview: {
        en: 'Thank you — your data is in review',
        fr: 'Merci — vos informations sont en cours d’examen',
      } as T,
      descRejected: {
        en: 'Your account has been flagged for review. Please contact support so we can sort this out together.',
        fr: 'Votre compte a été signalé pour examen. Veuillez contacter le support afin que nous puissions résoudre cela ensemble.',
      } as T,
      descReview: {
        en: 'Thank you for completing your profile. An admin will confirm your account shortly — you’ll receive an email the moment it’s approved.',
        fr: 'Merci d’avoir complété votre profil. Un administrateur confirmera votre compte sous peu — vous recevrez un e-mail dès qu’il sera approuvé.',
      } as T,
      emailVerified: { en: 'Email verified', fr: 'E-mail vérifié' } as T,
      profileCompleted: { en: 'Profile completed', fr: 'Profil complété' } as T,
      clinicSaved: { en: 'Clinic information saved', fr: 'Informations du cabinet enregistrées' } as T,
      approvalDenied: { en: 'Approval denied', fr: 'Approbation refusée' } as T,
      waitingApproval: { en: 'Waiting for admin approval', fr: 'En attente de l’approbation de l’administrateur' } as T,
      contactSupportNext: {
        en: 'Please contact support for the next steps.',
        fr: 'Veuillez contacter le support pour les étapes suivantes.',
      } as T,
      keepSpot: {
        en: 'We’ll email you the moment your account is activated. You can close this page — we’ll keep your spot.',
        fr: 'Nous vous enverrons un e-mail dès l’activation de votre compte. Vous pouvez fermer cette page — nous conservons votre place.',
      } as T,
      emailNoticeTitle: {
        en: 'You’ll receive an email when approved',
        fr: 'Vous recevrez un e-mail une fois approuvé',
      } as T,
      // Notice body is split around the bold email address.
      emailNoticeBefore: {
        en: 'Once an admin approves your account, we’ll send a confirmation to',
        fr: 'Dès qu’un administrateur approuve votre compte, nous enverrons une confirmation à',
      } as T,
      emailNoticeAfter: {
        en: '. Open the email and click “Open dashboard” to sign in.',
        fr: '. Ouvrez l’e-mail et cliquez sur « Ouvrir le tableau de bord » pour vous connecter.',
      } as T,
      checkNow: { en: 'Check status now', fr: 'Vérifier le statut maintenant' } as T,
      lastChecked: { en: 'Last checked at {time}', fr: 'Dernière vérification à {time}' } as T,
      autoRefresh: {
        en: 'This page auto-refreshes every 30 seconds.',
        fr: 'Cette page s’actualise automatiquement toutes les 30 secondes.',
      } as T,
      contactSupport: { en: 'Contact support', fr: 'Contacter le support' } as T,
    },
  },
};
