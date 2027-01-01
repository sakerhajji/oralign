import type { Lang } from "../../_lib/i18n/dict";

/**
 * Copy of /praticiens, from the owner's own mockup (January 2027): the
 * support offered during the treatment, the fifteen reasons, planning,
 * manufacturing, delivery, the practice, its patients and the workflow.
 *
 * Study figures were read again in the published abstracts (Europe PMC)
 * before they were written here; each one is shown with its limits and
 * its reference. The Formlabs figures are Formlabs' own, with their link.
 * What only the owner can state (50 models in 2 hours, retention included,
 * guaranteed refinements) comes from the mockup as is.
 */

type T = Record<Lang, string>;
const t = (fr: string, en: string, ar: string): T => ({ fr, en, ar });

/** Hashed file names: public/showcase is served immutable for a year. */
export const PRO_IMAGES = {
  boxOpen: "/showcase/pro/oralign-box-open.960ceda1.webp",
  caseOpen: "/showcase/patient/aligner-in-case.1757deb6.webp",
  controlScan: "/showcase/pro/control-scan.f14e3699.webp",
  newPatient: "/showcase/pro/new-patient.c00a3784.webp",
  plannedArch: "/showcase/pro/planned-arch-mist.fabc2748.webp",
  dicomFront: "/showcase/pro/dicom-front-mist.158f2976.webp",
  dicomProfile: "/showcase/pro/dicom-profile-mist.b5575126.webp",
  simulationBefore: "/showcase/patient/simulation-before-mist.20d9ccaa.webp",
  simulationAfter: "/showcase/patient/simulation-after-mist.f2284f02.webp",
  printers: "/showcase/pro/formlabs-printers-mist.24deb3e2.webp",
  filmLayers: "/showcase/pro/film-three-layers.c7852f6d.webp",
  bondingBrackets: "/showcase/pro/bonding-brackets.b2b016ab.webp",
  shortCheckUp: "/showcase/pro/short-check-up.cdde5a63.webp",
  simulationPage: "/showcase/pro/simulation-page.f5b12bfe.webp",
  retainerCase: "/showcase/pro/retainer-case.2815dc2f.webp",
  boxes: "/showcase/pro/oralign-boxes.468e1413.webp",
} as const;

export const proHero = {
  title: t(
    "Votre partenaire technologique et industriel en aligneurs transparents",
    "Your technology and manufacturing partner for clear aligners",
    "شريكك التكنولوجي والصناعي في تقويم الأسنان الشفاف",
  ),
  intro: t(
    "Des spécialistes en orthodontie planifient vos cas sur OnyxCeph, nous fabriquons en Tunisie avec découpe laser et film tricouche, et nous vous livrons en 10 jours.",
    "Orthodontic specialists plan your cases on OnyxCeph, we manufacture in Tunisia with laser cutting and three-layer film, and we deliver to you in 10 days.",
    "يخطّط أخصائيون في تقويم الأسنان حالاتك على OnyxCeph، ونصنّع في تونس بالقصّ بالليزر وبفيلم ثلاثي الطبقات، ونسلّمك في 10 أيام.",
  ),
  ctaJoin: t("Créer mon compte praticien", "Create my practitioner account", "أنشئ حسابي كطبيب"),
  ctaLogin: t("Accéder à mon espace", "Sign in to my workspace", "الدخول إلى حسابي"),
  ctaLoginHint: t("Vos patients et vos plans 3D", "Your patients and 3D plans", "مرضاك وخططك ثلاثية الأبعاد"),
  gift: t("1er cas : étude et CBCT offerts", "First case: study and CBCT free", "أول حالة: الدراسة وCBCT مجاناً"),
} as const;

// ── Support during the treatment ───────────────────────────────────────

export const monitoringCopy = {
  title: t(
    "Rassurez-vous, on vous soutient tout au long du traitement",
    "Rest assured, we support you throughout the treatment",
    "اطمئن، نحن ندعمك طوال مدة العلاج",
  ),
  lead: t(
    "Vous débutez en aligneurs ? Nos spécialistes contrôlent votre cas au milieu du traitement, avant la livraison de la deuxième moitié du pack.",
    "New to aligners? Our specialists check your case in the middle of the treatment, before the second half of the pack is delivered.",
    "هل أنت جديد في التقويم الشفاف؟ يراجع مختصونا حالتك في منتصف العلاج، قبل تسليم النصف الثاني من الباقة.",
  ),
  steps: [
    t(
      "Vous recevez la première moitié du pack et démarrez le traitement.",
      "You receive the first half of the pack and start the treatment.",
      "تستلم النصف الأول من الباقة وتبدأ العلاج.",
    ),
    t(
      "Au milieu du traitement, vous nous envoyez un scan de contrôle. Nos spécialistes en orthodontie le vérifient.",
      "In the middle of the treatment, you send us a check-up scan. Our orthodontic specialists review it.",
      "في منتصف العلاج ترسل إلينا مسحاً للمراقبة، فيراجعه مختصونا في تقويم الأسنان.",
    ),
    t(
      "La deuxième moitié du pack est livrée après ce contrôle.",
      "The second half of the pack is delivered after this check.",
      "يُسلَّم النصف الثاني من الباقة بعد هذه المراجعة.",
    ),
  ],
  outro: t(
    "Moins de finitions, plus de prédictibilité.",
    "Fewer refinements, more predictability.",
    "تصحيحات نهائية أقل وقابلية توقّع أكبر.",
  ),
  imageAlt: t(
    "Scan intra-oral de contrôle au fauteuil",
    "Intraoral check scan in the chair",
    "مسح داخل الفم للمراقبة على الكرسي",
  ),
} as const;

// ── Fifteen reasons, each one a link to its part of the page ───────────

export const reasonsCopy = {
  title: t(
    "15 raisons de nous rejoindre, pour le meilleur sourire de votre patient",
    "15 reasons to join us, for your patient's best smile",
    "15 سبباً للانضمام إلينا، من أجل أجمل ابتسامة لمريضك",
  ),
  items: [
    { href: "#specialistes", label: t("Planifié par des spécialistes", "Planned by specialists", "تخطيط من أخصائيين") },
    { href: "#onyxceph", label: t("OnyxCeph, la référence", "OnyxCeph, the benchmark", "OnyxCeph، المرجع") },
    { href: "#dicom", label: t("DICOM : racines et os", "DICOM: roots and bone", "DICOM: الجذور والعظم") },
    { href: "#fabrication", label: t("Impression 3D Formlabs", "Formlabs 3D printing", "طباعة ثلاثية الأبعاد Formlabs") },
    { href: "#laser", label: t("Découpe laser automatisée", "Automated laser cutting", "قصّ آلي بالليزر") },
    { href: "#oraflex", label: t("Film 3 couches made in USA", "3-layer film made in USA", "فيلم من 3 طبقات صُنع في أمريكا") },
    { href: "#livraison", label: t("Livré en 10 jours", "Delivered in 10 days", "تسليم في 10 أيام") },
    { href: "#monitoring", label: t("Monitoring à mi-traitement", "Mid-treatment monitoring", "متابعة في منتصف العلاج") },
    { href: "#cabinet", label: t("Moins de temps au fauteuil", "Less chair time", "وقت أقل على الكرسي") },
    { href: "#prix", label: t("Des prix attractifs", "Attractive prices", "أسعار جذّابة") },
    { href: "#paiements", label: t("Des paiements facilités", "Easy payment terms", "تسهيلات في الدفع") },
    { href: "#nouveaux-patients", label: t("Des patients pour vous", "Patients for you", "مرضى لك") },
    { href: "#simulation", label: t("Une simulation qui convainc", "A simulation that convinces", "محاكاة مقنعة") },
    { href: "#contention", label: t("Contention offerte", "Retention included free", "تثبيت مجاني") },
    { href: "#finitions", label: t("Finitions garanties", "Refinements guaranteed", "تصحيحات نهائية مضمونة") },
  ],
} as const;

// ── Planning ───────────────────────────────────────────────────────────

export const planningCopy = {
  title: t(
    "Des spécialistes en orthodontie planifient le cas pour vous",
    "Orthodontic specialists plan the case for you",
    "أخصائيون في تقويم الأسنان يخطّطون الحالة لك",
  ),
  photos: [
    {
      id: "specialistes",
      image: "plannedArch",
      alt: t(
        "Arcade ORALIGN planifiée, vue occlusale avec taquets",
        "ORALIGN planned arch, occlusal view with attachments",
        "قوس مخطَّط من ORALIGN، منظر إطباقي مع المثبّتات",
      ),
      title: t("Planifié par des spécialistes", "Planned by specialists", "تخطيط من أخصائيين"),
      text: t(
        "Ancrage, séquence des mouvements, IPR, taquets.",
        "Anchorage, movement sequence, IPR, attachments.",
        "الإرساء، تسلسل الحركات، IPR، المثبّتات.",
      ),
    },
    {
      id: "onyxceph",
      image: "dicomFront",
      alt: t(
        "Cas réel dans le viewer ORALIGN, vue de face : dents, racines et os issus du cone beam, avec les taquets",
        "Real case in the ORALIGN viewer, front view: teeth, roots and bone from the cone beam, with the attachments",
        "حالة حقيقية في عارض ORALIGN، منظر أمامي: الأسنان والجذور والعظم من الكون بيم مع المثبّتات",
      ),
      title: t("Sur OnyxCeph", "On OnyxCeph", "على OnyxCeph"),
      text: t(
        "Le logiciel allemand de référence en planification 3D.",
        "The leading German software for 3D planning.",
        "البرنامج الألماني المرجعي في التخطيط ثلاثي الأبعاد.",
      ),
    },
    {
      id: "dicom",
      image: "dicomProfile",
      alt: t(
        "Cas réel dans le viewer ORALIGN, vue de profil : dents, racines et os issus du cone beam, avec les taquets",
        "Real case in the ORALIGN viewer, side view: teeth, roots and bone from the cone beam, with the attachments",
        "حالة حقيقية في عارض ORALIGN، منظر جانبي: الأسنان والجذور والعظم من الكون بيم مع المثبّتات",
      ),
      title: t("Avec le DICOM", "With DICOM", "مع DICOM"),
      text: t(
        "Le cone beam du patient entre dans le plan : vous contrôlez les racines et l'os, pas seulement les couronnes.",
        "The patient's cone beam is part of the plan: you control the roots and the bone, not just the crowns.",
        "تدخل صورة الكون بيم للمريض في الخطة: تتحكّم في الجذور والعظم، لا في التيجان فقط.",
      ),
    },
  ],
  caseTitle: t(
    "La simulation d'un vrai cas ORALIGN",
    "The simulation of a real ORALIGN case",
    "محاكاة لحالة ORALIGN حقيقية",
  ),
  caseText: t(
    "Vous voyez chaque étape dans le viewer et vous validez avant la fabrication.",
    "You see every step in the viewer and approve before manufacturing.",
    "ترى كل مرحلة في العارض وتصادق قبل التصنيع.",
  ),
  beforeAlt: t(
    "Simulation ORALIGN, arcade inférieure avant traitement : arcade étroite, incisives irrégulières",
    "ORALIGN simulation, lower arch before treatment: narrow arch, uneven incisors",
    "محاكاة ORALIGN للفك السفلي قبل العلاج: قوس ضيّق وقواطع غير منتظمة",
  ),
  afterAlt: t(
    "Simulation ORALIGN, arcade inférieure après traitement : les incisives sont alignées",
    "ORALIGN simulation, lower arch after treatment: the incisors are aligned",
    "محاكاة ORALIGN للفك السفلي بعد العلاج: القواطع مصطفّة",
  ),
  before: t("Avant", "Before", "قبل"),
  after: t("Après", "After", "بعد"),
  slider: t(
    "Comparer avant et après : déplacez le curseur",
    "Compare before and after: move the slider",
    "قارن بين قبل وبعد: حرّك المؤشر",
  ),
} as const;

// ── Manufacturing: printing, laser, film ───────────────────────────────

export const printingCopy = {
  title: t(
    "Des modèles fidèles au plan, imprimés en série",
    "Models true to the plan, printed in series",
    "نماذج مطابقة للخطة، مطبوعة بالسلسلة",
  ),
  text: t(
    "Un modèle fidèle au plan donne un aligneur qui s'ajuste. Et des séries entières imprimées d'un coup, pour tenir les 10 jours.",
    "A model true to the plan gives an aligner that fits. And whole series are printed in one go, to meet the 10 days.",
    "نموذج مطابق للخطة يعطي قالباً ملائماً. وسلاسل كاملة تُطبع دفعة واحدة، لاحترام أجل 10 أيام.",
  ),
  alt: t(
    "Imprimantes 3D Formlabs : une Form 4B de bureau et une Form 4L grand format, avec sa station de lavage et son four de polymérisation",
    "Formlabs 3D printers: a desktop Form 4B and a large-format Form 4L, with its washing station and curing oven",
    "طابعات Formlabs ثلاثية الأبعاد: Form 4B مكتبية وForm 4L كبيرة الحجم، مع محطة الغسل وفرن التصليب",
  ),
  figures: [
    {
      value: t("50", "50", "50"),
      label: t(
        "modèles imprimés en 2 heures dans notre atelier",
        "models printed in 2 hours in our workshop",
        "نموذجاً تُطبع في ساعتين في ورشتنا",
      ),
    },
    {
      value: t("±50 µm", "±50 µm", "±50 µm"),
      label: t(
        "sur plus de 95 % de la surface, partout sur le plateau",
        "over more than 95% of the surface, across the whole platform",
        "على أكثر من 95% من السطح، في كامل المنصّة",
      ),
    },
    {
      value: t("99 %", "99%", "99%"),
      label: t(
        "d'impressions réussies, lors de tests d'un laboratoire indépendant",
        "successful prints, in tests by an independent laboratory",
        "من الطبعات ناجحة، في اختبارات مخبر مستقل",
      ),
    },
    {
      value: t("9 min", "9 min", "9 دقائق"),
      label: t(
        "pour 11 modèles d'aligneurs sur une Form 4B",
        "for 11 aligner models on a Form 4B",
        "لطباعة 11 نموذج قوالب على Form 4B",
      ),
    },
  ],
  note: t(
    "Formlabs Form 4B et Form 4L, visuel Formlabs. Le premier chiffre est celui de notre atelier. Les trois autres sont des données publiées par Formlabs pour la Form 4B.",
    "Formlabs Form 4B and Form 4L, image by Formlabs. The first figure is from our workshop. The other three are data published by Formlabs for the Form 4B.",
    "Formlabs Form 4B وForm 4L، الصورة من Formlabs. الرقم الأول من ورشتنا. أما الأرقام الثلاثة الأخرى فهي بيانات نشرتها Formlabs حول Form 4B.",
  ),
  source: t("Source Formlabs", "Formlabs source", "مصدر Formlabs"),
  sourceUrl: "https://dental.formlabs.com/specialties/orthodontics",
} as const;

export const laserCopy = {
  title: t(
    "Découpe laser entièrement automatisée",
    "Fully automated laser cutting",
    "قصّ بالليزر آلي بالكامل",
  ),
  intro: t(
    "Rien ne se mélange : chaque aligneur est gravé au laser (arcade et numéro d'étape) et chaque sachet porte le nom du patient.",
    "Nothing gets mixed up: each aligner is laser-engraved (arch and step number) and each bag carries the patient's name.",
    "لا شيء يختلط: كل قالب محفور بالليزر (الفك ورقم المرحلة) وكل كيس يحمل اسم المريض.",
  ),
  filmLabel: t(
    "Découpe laser d'un aligneur ORALIGN",
    "Laser cutting of an ORALIGN aligner",
    "قص قالب ORALIGN بالليزر",
  ),
  items: [
    { title: t("Précision", "Accuracy", "الدقّة"), text: t("Un tracé qui respecte les gencives.", "A trim line that respects the gums.", "خط قصّ يحترم اللثة.") },
    { title: t("Finition", "Finish", "التشطيب"), text: t("Des bords lisses, sans aucune arête.", "Smooth edges, nothing sharp.", "حواف ملساء بلا أي نتوء.") },
    { title: t("Confort", "Comfort", "الراحة"), text: t("Confortable dès la première gouttière.", "Comfortable from the very first aligner.", "مريح منذ القالب الأول.") },
    { title: t("Contrôle qualité", "Quality control", "مراقبة الجودة"), text: t("Chaque gouttière contrôlée, une à une.", "Every aligner checked, one by one.", "كل قالب يُراقَب على حدة.") },
  ],
} as const;

export const filmCopy = {
  title: t(
    "ORAFLEX, un film tricouche de 0,75 mm",
    "ORAFLEX, a 0.75 mm three-layer film",
    "ORAFLEX، فيلم ثلاثي الطبقات بسُمك 0,75 مم",
  ),
  alt: t(
    "Vue éclatée d'un film tricouche : deux couches externes transparentes et un cœur ambré",
    "Exploded view of a three-layer film: two clear outer layers and an amber core",
    "منظر مفكّك لفيلم ثلاثي الطبقات: طبقتان خارجيتان شفافتان وقلب بلون العنبر",
  ),
  layers: [
    {
      title: t("Couche externe rigide", "Rigid outer layer", "طبقة خارجية صلبة"),
      text: t("Maintien et contrôle du mouvement.", "Hold and movement control.", "الثبات والتحكّم في الحركة."),
    },
    {
      title: t("Cœur élastomère", "Elastomer core", "قلب مرن"),
      text: t("Force continue, confort.", "Continuous force, comfort.", "قوة مستمرة وراحة."),
    },
    {
      title: t("Couche externe rigide", "Rigid outer layer", "طبقة خارجية صلبة"),
      text: t("Résistance à l'usure.", "Wear resistance.", "مقاومة التآكل."),
    },
    {
      title: t("Made in USA", "Made in USA", "Made in USA"),
      text: t(
        "Des plaques fabriquées aux États-Unis, pour une qualité constante d'un aligneur à l'autre.",
        "Sheets made in the United States, for consistent quality from one aligner to the next.",
        "صفائح مصنوعة في الولايات المتحدة، لجودة ثابتة من قالب إلى آخر.",
      ),
    },
  ],
  note: t(
    "Illustration du principe tricouche.",
    "Illustration of the three-layer principle.",
    "رسم توضيحي لمبدأ الطبقات الثلاث.",
  ),
} as const;

export const studyCopy = {
  title: t(
    "Après 48 heures, le film utilisé pour ORAFLEX garde les deux tiers de sa force",
    "After 48 hours, the film used for ORAFLEX keeps two thirds of its force",
    "بعد 48 ساعة، يحتفظ الفيلم المستعمل في ORAFLEX بثلثي قوته",
  ),
  lead: t(
    "Dans la même étude, publiée en 2024, les films à une couche n'en gardent que 21 %.",
    "In the same study, published in 2024, single-layer films keep only 21% of it.",
    "في الدراسة نفسها، المنشورة سنة 2024، لا تحتفظ الأفلام أحادية الطبقة إلا بنسبة 21%.",
  ),
  chart: t(
    "Force conservée après 48 h, à 37 °C sous charge, mesurée dans le sens lingual. Quatre films de 0,75 mm, 10 aligneurs par film.",
    "Force retained after 48 h, at 37 °C under load, measured in the lingual direction. Four 0.75 mm films, 10 aligners per film.",
    "القوة المحفوظة بعد 48 ساعة، في 37 درجة مئوية تحت الحمل، مقيسة في الاتجاه اللساني. أربعة أفلام بسُمك 0,75 مم، 10 قوالب لكل فيلم.",
  ),
  films: [
    { ours: true, kept: 66.8, drop: t("33,2 % (n.s.)", "33.2% (n.s.)", "33,2% (n.s.)"), label: t("Film ORAFLEX, 3 couches", "ORAFLEX film, 3 layers", "فيلم ORAFLEX ثلاثي الطبقات"), value: t("66,8 %", "66.8%", "66,8%") },
    { ours: false, kept: 21, drop: t("79 %", "79%", "79%"), label: t("Autre film, 3 couches", "Other film, 3 layers", "فيلم آخر ثلاثي الطبقات"), value: t("21 %", "21%", "21%") },
    { ours: false, kept: 21, drop: t("79 %", "79%", "79%"), label: t("Film 1 couche, TPU", "1-layer film, TPU", "فيلم أحادي الطبقة، TPU"), value: t("21 %", "21%", "21%") },
    { ours: false, kept: 21, drop: t("79 %", "79%", "79%"), label: t("Film 1 couche, PET-G", "1-layer film, PET-G", "فيلم أحادي الطبقة، PET-G"), value: t("21 %", "21%", "21%") },
  ],
  findings: [
    {
      title: t("Une force plus légère au départ", "A lighter force at the start", "قوة أخفّ في البداية"),
      text: t(
        "Moins de force initiale que les films à une couche, de façon significative en vestibulaire.",
        "Less initial force than single-layer films, significantly so on the facial side.",
        "قوة ابتدائية أقل من الأفلام أحادية الطبقة، وبشكل دال من الجهة الدهليزية.",
      ),
    },
    {
      title: t("Une rigidité stable dans le temps", "Rigidity stable over time", "صلابة مستقرة مع الوقت"),
      text: t(
        "Dans une seconde étude, la rigidité reste stable après un vieillissement équivalant à 14 jours. Réf. 4.",
        "In a second study, rigidity stays stable after ageing equivalent to 14 days. Ref. 4.",
        "في دراسة ثانية، تبقى الصلابة مستقرة بعد تقادم يعادل 14 يوماً. المرجع 4.",
      ),
    },
    {
      title: t("Un film choisi, pas un film quelconque", "A chosen film, not just any film", "فيلم مختار، لا أي فيلم"),
      text: t(
        "L'autre film 3 couches de 0,75 mm chute autant que les films à une couche.",
        "The other 0.75 mm three-layer film drops as much as the single-layer films.",
        "الفيلم الآخر ثلاثي الطبقات بسُمك 0,75 مم ينخفض بقدر الأفلام أحادية الطبقة.",
      ),
    },
  ],
  dataToggle: t("Voir les données et les limites", "See the data and the limits", "عرض البيانات والحدود"),
  head: {
    film: t("Film de 0,75 mm", "0.75 mm film", "فيلم 0,75 مم"),
    drop: t("Baisse à 48 h", "Drop at 48 h", "الانخفاض بعد 48 ساعة"),
    kept: t("Force conservée", "Force retained", "القوة المحفوظة"),
  },
  limits: [
    t(
      "n.s. : baisse statistiquement non significative. Force conservée = 100 % moins la baisse. Pour les trois derniers films, l'étude donne une seule valeur, 79 %.",
      "n.s.: drop not statistically significant. Force retained = 100% minus the drop. For the last three films, the study gives a single value, 79%.",
      "n.s.: انخفاض غير دال إحصائياً. القوة المحفوظة = 100% ناقص الانخفاض. بالنسبة إلى الأفلام الثلاثة الأخيرة، تعطي الدراسة قيمة واحدة، 79%.",
    ),
    t(
      "Mesure sur une incisive centrale, pour un déplacement lingual de 0,2 mm. L'étude ne retrouve pas cette baisse dans le sens vestibulaire, et avec sa seconde méthode, un film sensible à la pression, tous les films perdent environ la moitié de leur force. Un cinquième film 3 couches, de 0,89 mm, garde 83,6 %.",
      "Measured on a central incisor, for a 0.2 mm lingual displacement. The study does not find this drop in the facial direction, and with its second method, a pressure-sensitive film, all films lose about half of their force. A fifth three-layer film, 0.89 mm thick, keeps 83.6%.",
      "القياس على قاطعة مركزية، لإزاحة لسانية بمقدار 0,2 مم. لا تجد الدراسة هذا الانخفاض في الاتجاه الدهليزي، وبطريقتها الثانية (فيلم حسّاس للضغط) تفقد كل الأفلام نحو نصف قوتها. فيلم خامس ثلاثي الطبقات بسُمك 0,89 مم يحتفظ بنسبة 83,6%.",
    ),
    t(
      "Aligneurs thermoformés par les chercheurs, pas par ORALIGN. Étude en partie financée par Straumann AG, groupe auquel appartient le fabricant de ce film. Réf. 3.",
      "Aligners thermoformed by the researchers, not by ORALIGN. Study partly funded by Straumann AG, the group that owns the maker of this film. Ref. 3.",
      "قوالب شكّلها الباحثون حرارياً، لا ORALIGN. دراسة ممولة جزئياً من Straumann AG، المجموعة التي تنتمي إليها الشركة المصنّعة لهذا الفيلم. المرجع 3.",
    ),
  ],
} as const;

export const rhythmCopy = {
  title: t(
    "Un aligneur tous les 10 jours, pas tous les 14",
    "A new aligner every 10 days, not every 14",
    "قالب كل 10 أيام، لا كل 14 يوماً",
  ),
  lead: t(
    "Sur un cas de 24 aligneurs, votre patient gagne 96 jours.",
    "On a 24-aligner case, your patient gains 96 days.",
    "في حالة من 24 قالباً، يربح مريضك 96 يوماً.",
  ),
  bars: [
    { ours: true, days: 240, label: t("Changement tous les 10 jours", "Change every 10 days", "تغيير كل 10 أيام"), value: t("240 jours", "240 days", "240 يوماً") },
    { ours: false, days: 336, label: t("Changement tous les 14 jours", "Change every 14 days", "تغيير كل 14 يوماً"), value: t("336 jours", "336 days", "336 يوماً") },
  ],
  note: t(
    "Calcul : nombre d'aligneurs × rythme de changement. Dans un essai randomisé de 80 patients, mené avec un autre système d'aligneurs, la précision est restée cliniquement comparable entre 7, 10 et 14 jours. Les auteurs conseillent 14 jours pour les mouvements postérieurs difficiles. Réf. 5.",
    "Calculation: number of aligners × change interval. In a randomised trial of 80 patients, run with another aligner system, accuracy remained clinically comparable at 7, 10 and 14 days. The authors recommend 14 days for difficult posterior movements. Ref. 5.",
    "الحساب: عدد القوالب × وتيرة التغيير. في تجربة عشوائية على 80 مريضاً، أُجريت بنظام قوالب آخر، بقيت الدقّة متقاربة سريرياً بين 7 و10 و14 يوماً. ويوصي المؤلفون بـ14 يوماً للحركات الخلفية الصعبة. المرجع 5.",
  ),
} as const;

// ── Delivery ───────────────────────────────────────────────────────────

export const deliveryCopy = {
  title: t("Livré en 10 jours, suivi jusqu'au bout", "Delivered in 10 days, followed to the end", "تسليم في 10 أيام ومتابعة حتى النهاية"),
  imageAlt: t("Coffret ORALIGN ouvert avec son étui", "Open ORALIGN box with its case", "علبة ORALIGN مفتوحة مع علبة القوالب"),
  steps: [
    { mark: t("Jour 0", "Day 0", "اليوم 0"), text: t("Vous validez le plan.", "You approve the plan.", "تصادق على الخطة.") },
    {
      mark: t("En atelier", "In the workshop", "في الورشة"),
      text: t(
        "Impression 3D Formlabs, thermoformage, découpe laser.",
        "Formlabs 3D printing, thermoforming, laser cutting.",
        "طباعة ثلاثية الأبعاد Formlabs، تشكيل حراري، قصّ بالليزر.",
      ),
    },
    {
      mark: t("Jour 10", "Day 10", "اليوم 10"),
      text: t(
        "Les aligneurs sont livrés à votre cabinet, dans le coffret remis à votre patient.",
        "The aligners reach your practice, in the box your patient receives.",
        "تصل القوالب إلى عيادتك، في العلبة التي تُسلَّم لمريضك.",
      ),
    },
  ],
  outro: t(
    "Fabrication en Tunisie : ni importation, ni attente en douane.",
    "Made in Tunisia: no importing, no waiting at customs.",
    "صناعة في تونس: لا استيراد ولا انتظار في الديوانة.",
  ),
} as const;

// ── The practice ───────────────────────────────────────────────────────

export const practiceCopy = {
  title: t(
    "Plus vous posez d'aligneurs, plus votre planning se libère",
    "The more aligner cases you treat, the more your schedule opens up",
    "كلما زادت حالات القوالب لديك، تحرّر جدولك أكثر",
  ),
  photos: [
    {
      image: "bondingBrackets",
      alt: t(
        "Un praticien colle des attaches, assisté d'une lampe à polymériser",
        "A practitioner bonds brackets with a curing light",
        "طبيب يلصق الحاصرات بمساعدة ضوء التصليب",
      ),
      title: t("Multi-attaches", "Fixed braces", "التقويم الثابت"),
      text: t(
        "Collage long, arcs à changer, urgences.",
        "Long bonding, wires to change, emergencies.",
        "لصق طويل، أسلاك للتغيير، حالات طارئة.",
      ),
    },
    {
      image: "shortCheckUp",
      alt: t(
        "Une praticienne échange avec une patiente souriante lors d'un contrôle rapide",
        "A practitioner talks with a smiling patient during a quick check",
        "طبيبة تتحدث مع مريضة مبتسمة أثناء مراقبة سريعة",
      ),
      title: t("Aligneurs", "Aligners", "القوالب الشفافة"),
      text: t("Des contrôles courts et espacés.", "Short, widely spaced check-ups.", "مراقبات قصيرة ومتباعدة."),
    },
    {
      image: "newPatient",
      alt: t(
        "Une praticienne accueille un nouveau patient",
        "A practitioner welcomes a new patient",
        "طبيبة تستقبل مريضاً جديداً",
      ),
      title: t("Votre planning", "Your schedule", "جدولك"),
      text: t(
        "Des créneaux pour de nouvelles consultations.",
        "Slots for new consultations.",
        "مواعيد متاحة لاستشارات جديدة.",
      ),
    },
  ],
  figuresTitle: t(
    "Moins de temps au fauteuil avec les aligneurs",
    "Less chair time with aligners",
    "وقت أقل على الكرسي مع القوالب الشفافة",
  ),
  figures: [
    { value: t("93 min", "93 min", "93 دقيقة"), label: t("de fauteuil en moins par patient", "less chair time per patient", "أقل على الكرسي لكل مريض") },
    { value: t("4", "4", "4"), label: t("rendez-vous en moins, environ", "fewer appointments, approximately", "مواعيد أقل تقريباً") },
    { value: t("1", "1", "1"), label: t("urgence en moins", "fewer emergency", "حالة طارئة أقل") },
    { value: t("5,5 mois", "5.5 months", "5,5 أشهر"), label: t("de traitement en moins", "less treatment time", "أقل من العلاج") },
  ],
  note: t(
    "Étude rétrospective : 150 patients sous aligneurs comparés à 150 patients en multi-attaches, classe I, encombrement léger à modéré, sans extraction, un seul cabinet. Elle relève aussi, avec les aligneurs, plus de temps praticien et un coût de matériel plus élevé ; chez ORALIGN, la planification est préparée pour vous. Étude en partie financée par Align Technology. Une revue systématique retrouve l'avantage sur le temps au fauteuil et la durée dans les cas légers à modérés. Réf. 1 et 2.",
    "Retrospective study: 150 aligner patients compared with 150 patients in fixed braces, Class I, mild to moderate crowding, no extractions, a single practice. With aligners, it also finds more doctor time and a higher material cost; at ORALIGN, the planning is prepared for you. Study partly funded by Align Technology. A systematic review finds the same advantage in chair time and duration for mild to moderate cases. Refs. 1 and 2.",
    "دراسة استرجاعية: 150 مريضاً بالقوالب الشفافة مقارنةً بـ150 مريضاً بالتقويم الثابت، الصنف الأول، تزاحم خفيف إلى متوسط، دون قلع، في عيادة واحدة. وتسجّل أيضاً مع القوالب وقتاً أطول للطبيب وكلفة مواد أعلى؛ لدى ORALIGN، يُعدّ التخطيط لك. دراسة ممولة جزئياً من Align Technology. وتجد مراجعة منهجية الأفضلية نفسها في وقت الكرسي والمدة في الحالات الخفيفة إلى المتوسطة. المرجعان 1 و2.",
  ),
  terms: [
    {
      id: "prix",
      title: t("Des prix attractifs", "Attractive prices", "أسعار جذّابة"),
      text: t(
        "Des forfaits selon la complexité du cas, consultables dans votre espace praticien. L'étude 3D est déduite du prix du forfait. Et plus vous traitez de cas dans le trimestre, plus votre remise est élevée.",
        "Packages based on case complexity, available in your practitioner account. The 3D study is deducted from the package price. And the more cases you treat in a quarter, the higher your discount.",
        "باقات حسب تعقيد الحالة، تجدها في حسابك المهني. تُخصم الدراسة ثلاثية الأبعاد من سعر الباقة. وكلما عالجت حالات أكثر في الثلاثية، ارتفع خصمك.",
      ),
    },
    {
      id: "paiements",
      title: t("Des paiements facilités", "Easy payment terms", "تسهيلات في الدفع"),
      text: t(
        "Devis, échéanciers et factures se gèrent en ligne depuis votre espace.",
        "Quotes, instalments and invoices are managed online from your account.",
        "تُدار العروض وجداول الدفع والفواتير عبر الإنترنت من حسابك.",
      ),
    },
  ],
  prices: t("Recevoir les tarifs", "Get the price list", "احصل على الأسعار"),
  pricesMessage: t(
    "Bonjour, je suis praticien et je souhaite recevoir les tarifs ORALIGN.",
    "Hello, I am a practitioner and I would like to receive the ORALIGN price list.",
    "مرحباً، أنا طبيب أسنان وأرغب في الحصول على أسعار ORALIGN.",
  ),
} as const;

// ── What the practice gains on top: patients, simulation, retention ────

export const mapCopy = {
  title: t("Des patients pour votre cabinet", "Patients for your practice", "مرضى لعيادتك"),
  lead: t(
    "Un patient qui cherche un praticien ORALIGN près de chez lui ouvre notre carte « Trouver un praticien ». Dès que votre compte est vérifié, elle le dirige vers vous : il vous appelle, lance l'itinéraire ou demande un rendez-vous.",
    "A patient looking for an ORALIGN practitioner nearby opens our “Find a practitioner” map. As soon as your account is verified, it directs them to you: they call you, open directions or request an appointment.",
    "المريض الذي يبحث عن طبيب ORALIGN قريب منه يفتح خريطة « ابحث عن طبيب ». بمجرد توثيق حسابك، توجّهه إليك: يتصل بك، أو يفتح الطريق إليك، أو يطلب موعداً.",
  ),
  first: (cities: string): T => ({
    fr: `Soyez le premier dans votre ville : ${cities} attendent encore leur praticien ORALIGN.`,
    en: `Be the first in your city: ${cities} are still waiting for their ORALIGN practitioner.`,
    ar: `كن الأول في مدينتك: ${cities} ما زالت تنتظر طبيب ORALIGN.`,
  }),
  card: {
    name: t("Votre nom", "Your name", "اسمك"),
    clinic: t("Votre cabinet · Votre ville", "Your practice · Your city", "عيادتك · مدينتك"),
    call: t("Appeler", "Call", "اتصال"),
    directions: t("Itinéraire", "Directions", "الطريق"),
    book: t("Rendez-vous", "Appointment", "موعد"),
    caption: t("Aperçu de votre fiche sur la carte", "Preview of your profile on the map", "معاينة صفحتك على الخريطة"),
  },
  cta: t("Voir la carte", "See the map", "شاهد الخريطة"),
} as const;

export const extrasCopy = {
  title: t("Ce que vous gagnez en plus", "What else you gain", "ما تكسبه إضافةً إلى ذلك"),
  photos: [
    {
      id: "simulation",
      image: "simulationPage",
      position: "50% 0%",
      alt: t(
        "Capture réelle de la page personnalisée que reçoit le patient : un message à son nom, le nom de son praticien et son plan de traitement en 3D. Les noms sont masqués.",
        "Real screenshot of the personalised page the patient receives: a message with their name, their practitioner's name and their 3D treatment plan. The names are hidden.",
        "لقطة حقيقية للصفحة الشخصية التي يتلقاها المريض: رسالة باسمه، واسم طبيبه، وخطة علاجه ثلاثية الأبعاد. الأسماء محجوبة.",
      ),
      title: t("Une simulation qui convainc", "A simulation that convinces", "محاكاة مقنعة"),
      text: t(
        "Votre patient reçoit par WhatsApp une page à son nom et au vôtre : il voit son futur sourire avant de s'engager.",
        "By WhatsApp, your patient receives a page with their name and yours: they see their future smile before committing.",
        "يتلقى مريضك عبر واتساب صفحة باسمه واسمك: يرى ابتسامته المستقبلية قبل أن يلتزم.",
      ),
    },
    {
      id: "contention",
      image: "retainerCase",
      alt: t(
        "Boîtier ORALIGN ouvert, avec son miroir et les gouttières à l'intérieur",
        "Open ORALIGN case with its mirror and the aligners inside",
        "علبة ORALIGN مفتوحة مع مرآتها والقوالب بداخلها",
      ),
      title: t("Contention offerte", "Retention included free", "تثبيت مجاني"),
      text: t(
        "Un jeu de gouttières de contention en fin de traitement.",
        "One set of retainers at the end of treatment.",
        "مجموعة قوالب تثبيت في نهاية العلاج.",
      ),
    },
    {
      id: "finitions",
      image: "boxes",
      alt: t(
        "Boîte jaune ORALIGN, coffret noir ouvert et boîtier",
        "Yellow ORALIGN box, open black box and case",
        "علبة ORALIGN الصفراء، والعلبة السوداء المفتوحة، وعلبة القوالب",
      ),
      title: t("Finitions garanties", "Refinements guaranteed", "تصحيحات نهائية مضمونة"),
      text: t(
        "Quand les consignes cliniques sont suivies.",
        "When the clinical instructions are followed.",
        "عند احترام التعليمات السريرية.",
      ),
    },
  ],
} as const;

// ── The workflow ───────────────────────────────────────────────────────

export const workflowCopy = {
  title: t("Quatre étapes, tout en ligne", "Four steps, all online", "أربع مراحل، كلها عبر الإنترنت"),
  lead: t(
    "Compatible avec votre scanner intra-oral comme avec des empreintes classiques.",
    "Works with your intraoral scanner as well as with conventional impressions.",
    "متوافق مع ماسحك داخل الفم وكذلك مع الطبعات التقليدية.",
  ),
  steps: [
    {
      title: t("Empreinte", "Impression", "الطبعة"),
      text: t(
        "Scan intra-oral ou empreintes, photos cliniques, CBCT si nécessaire.",
        "Intraoral scan or impressions, clinical photos, CBCT if needed.",
        "مسح داخل الفم أو طبعات، صور سريرية، CBCT عند الحاجة.",
      ),
    },
    {
      title: t("Dossier en ligne", "Online case file", "الملف عبر الإنترنت"),
      text: t(
        "Vous créez la commande sur la plateforme en quelques minutes.",
        "You create the order on the platform in a few minutes.",
        "تنشئ الطلب على المنصّة في بضع دقائق.",
      ),
    },
    {
      title: t("Plan 3D", "3D plan", "الخطة ثلاثية الأبعاد"),
      text: t(
        "Des spécialistes en orthodontie planifient le cas. Vous le validez dans le viewer.",
        "Orthodontic specialists plan the case. You approve it in the viewer.",
        "يخطّط أخصائيون في التقويم الحالة. وتصادق عليها في العارض.",
      ),
    },
    {
      title: t("Fabrication", "Manufacturing", "التصنيع"),
      text: t(
        "Nous produisons et livrons au cabinet en 10 jours.",
        "We manufacture and deliver to your practice in 10 days.",
        "نصنّع ونسلّم إلى العيادة في 10 أيام.",
      ),
    },
  ],
  outro: t(
    "Commandes, plans 3D à valider, suivi de fabrication, devis et factures : tout votre laboratoire est en ligne.",
    "Orders, 3D plans to approve, production tracking, quotes and invoices: your whole laboratory is online.",
    "طلبات، خطط ثلاثية الأبعاد للمصادقة، متابعة التصنيع، عروض وفواتير: مخبرك بالكامل عبر الإنترنت.",
  ),
} as const;

// ── The published studies ──────────────────────────────────────────────

export const referencesCopy = {
  title: t("Références", "References", "المراجع"),
  read: t("Lire", "Read", "قراءة"),
  /** Titles and journals stay in their own language, as published. */
  items: [
    {
      text: "Buschang P, Shaw S, Ross M, Crosby D, Campbell P. Comparative time efficiency of aligner therapy and conventional edgewise braces. Angle Orthod. 2014;84(3):391-396.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8667515",
    },
    {
      text: "Efficiency, effectiveness and treatment stability of clear aligners: a systematic review and meta-analysis. Orthod Craniofac Res. 2017;20(3):127-133.",
      url: "https://pubmed.ncbi.nlm.nih.gov/28547915/",
    },
    {
      text: "Elshazly TM, Bourauel C, Ismail AM, et al. Effect of thermomechanical ageing on force transmission by orthodontic aligners made of different thermoformed materials: an experimental study. Orthod Craniofac Res. 2024;27(Suppl 2):113-119.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11654358",
    },
    {
      text: "Šimunović L, Jurela A, Sudarević K, Bačić I, Meštrović S. Differential stability of one-layer and three-layer orthodontic aligner blends under thermocycling: implications for clinical durability. Acta Stomatol Croat. 2023;57(4):286-299.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10812913/",
    },
    {
      text: "Effect of clear aligner wear protocol on the efficacy of tooth movement. Angle Orthod. 2021;91(2):157-163.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8028485",
    },
  ],
  note: t(
    "Ces études n'ont pas été menées sur des aligneurs fabriqués par ORALIGN : elles éclairent des principes.",
    "These studies were not carried out on aligners made by ORALIGN: they shed light on principles.",
    "لم تُجرَ هذه الدراسات على قوالب من صنع ORALIGN: بل توضّح مبادئ.",
  ),
} as const;

// ── The closing call ───────────────────────────────────────────────────

export const joinCopy = {
  title: t(
    "Chaque patient avec le meilleur sourire, et un praticien satisfait",
    "Every patient with the best smile, and a satisfied practitioner",
    "كل مريض بأجمل ابتسامة، وطبيب راضٍ",
  ),
  text: t(
    "Notre équipe valide votre profil, puis vous accompagne dès votre premier cas.",
    "Our team approves your profile, then supports you from your very first case.",
    "يصادق فريقنا على ملفك، ثم يرافقك منذ أول حالة.",
  ),
  cta: t("Devenir praticien partenaire", "Become a partner practitioner", "كن طبيباً شريكاً"),
  whatsapp: t("Une question ? Écrivez-nous sur WhatsApp", "A question? Message us on WhatsApp", "لديك سؤال؟ راسلنا على واتساب"),
  contact: t("Nous contacter", "Contact us", "اتصل بنا"),
  imageAlt: t(
    "Aligneur transparent ORALIGN dans son étui jaune ouvert",
    "Clear ORALIGN aligner in its open yellow case",
    "قالب ORALIGN شفاف في علبته الصفراء المفتوحة",
  ),
} as const;
