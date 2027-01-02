/**
 * The six patient articles the blog starts with, in French and English.
 * blog.seed.ts turns them into ordinary CMS blocks.
 *
 * How the text is written:
 *   ## Heading / ### Smaller heading
 *   - a list line
 *   [label](/page)            a link, inside the site or to an https address
 *   {{rossini}} {{a, b}}      the sources behind the sentence. They become
 *                             [1], [2, 3]… in order of appearance, and the
 *                             list « Références » is written from them.
 *   => label | /page          the closing link
 *
 * Every medical statement or figure carries a source that was opened and
 * read before it was cited. To add one, read it first, then say what it
 * found AND what it does not prove, in the same paragraph.
 */

export type ArticleLang = 'fr' | 'en';
type Both = Record<ArticleLang, string>;

export type SeedArticle = {
  slug: string;
  category: string;
  title: Both;
  excerpt: Both;
  seoTitle: Both;
  seoDescription: Both;
  seoKeywords: Record<ArticleLang, string[]>;
  /** A file of assets/blog. */
  cover: { file: string; width: number; height: number; alt: Both };
  body: Both;
};

/** Journal articles are quoted in their own language in both versions. */
const same = (text: string): Both => ({ fr: text, en: text });

export const REFERENCES: Record<string, Both> = {
  rossini: same(
    'Rossini G, Parrini S, Castroflorio T et al. Efficacy of clear aligners in controlling orthodontic tooth movement: a systematic review. Angle Orthod. 2015;85(5):881-889. https://doi.org/10.2319/061614-436.1',
  ),
  oikonomou: same(
    'Oikonomou E, Foros P, Tagkli A et al. Impact of Aligners and Fixed Appliances on Oral Health during Orthodontic Treatment: A Systematic Review and Meta-Analysis. Oral Health Prev Dent. 2021;19:659-672. https://doi.org/10.3290/j.ohpd.b2403661',
  ),
  macey: same(
    "Macey R, Thiruvenkatachari B, O'Brien K et al. Do malocclusion and orthodontic treatment impact oral health? A systematic review and meta-analysis. Am J Orthod Dentofacial Orthop. 2020;157(6):738-744. https://doi.org/10.1016/j.ajodo.2020.01.015",
  ),
  hafez: same(
    'Hafez HS, Shaarawy SM, Al-Sakiti AA et al. Dental crowding as a caries risk factor: a systematic review. Am J Orthod Dentofacial Orthop. 2012;142(4):443-450. https://doi.org/10.1016/j.ajodo.2012.04.018',
  ),
  alfawal: same(
    'Alfawal AMH, Burhan AS, Mahmoud G et al. The impact of non-extraction orthodontic treatment on oral health-related quality of life: clear aligners versus fixed appliances, a randomized controlled trial. Eur J Orthod. 2022;44(6):595-602. https://doi.org/10.1093/ejo/cjac012',
  ),
  martin: same(
    'Martin C, Littlewood SJ, Millett DT et al. Retention procedures for stabilising tooth position after treatment with orthodontic braces. Cochrane Database Syst Rev. 2023;5:CD002283. https://doi.org/10.1002/14651858.CD002283.pub5',
  ),
  cardoso: same(
    'Cardoso PC, Espinosa DG, Mecenas P et al. Pain level between clear aligners and fixed appliances: a systematic review. Prog Orthod. 2020;21:3. https://doi.org/10.1186/s40510-019-0303-z',
  ),
  alhafi: same(
    'Alhafi ZM, Hajeer MY, Alam MK et al. Quality and stability of orthodontic treatment outcomes with clear aligners versus fixed appliances: a systematic review and meta-analysis. Eur J Orthod. 2025;47(6):cjaf091. https://doi.org/10.1093/ejo/cjaf091',
  ),
  danto: same(
    "D'Antò V, Oliva G, Nieri M et al. Indications and limits of clear aligner therapy: an international modified Delphi consensus study. Prog Orthod. 2025;26:28. https://doi.org/10.1186/s40510-025-00575-1",
  ),
  align: {
    fr: "Align Technology, Inc. À propos de l'entreprise (page officielle, en anglais, consultée en janvier 2027). https://www.aligntech.com/about",
    en: 'Align Technology, Inc. About the company (official page, read in January 2027). https://www.aligntech.com/about',
  },
  invisalign: {
    fr: 'Invisalign. What to expect in your first two weeks with Invisalign clear aligners (page officielle, en anglais, consultée en janvier 2027). https://www.invisalign.com/resources/living-with-invisalign/invisalign-week-1-vs-week-2',
    en: 'Invisalign. What to expect in your first two weeks with Invisalign clear aligners (official page, read in January 2027). https://www.invisalign.com/resources/living-with-invisalign/invisalign-week-1-vs-week-2',
  },
  bos: {
    fr: 'Enquête de la British Orthodontic Society auprès de ses membres, rapportée par Dentistry, 9 mai 2018 (en anglais). https://www.dentistry.co.uk/2018/05/09/orthodontic-treatment-increases-popularity-amongst-adults/',
    en: 'British Orthodontic Society survey of its members, reported by Dentistry, 9 May 2018. https://www.dentistry.co.uk/2018/05/09/orthodontic-treatment-increases-popularity-amongst-adults/',
  },
  jedlinski: same(
    'Jedliński M, Belfus J, Milona M et al. Orthodontic treatment demand for fixed treatment and aligners among young adults in middle Europe and South America: a questionnaire study. BMC Oral Health. 2024;24:292. https://doi.org/10.1186/s12903-024-04023-0',
  ),
  alansari: same(
    'Alansari RA, Faydhi DA, Ashour BS et al. Adult Perceptions of Different Orthodontic Appliances. Patient Prefer Adherence. 2019;13:2119-2128. https://doi.org/10.2147/PPA.S234449',
  ),
  ke: same(
    'Ke Y, Zhu Y, Zhu M. A comparison of treatment effectiveness between clear aligner and fixed appliance therapies. BMC Oral Health. 2019;19:24. https://doi.org/10.1186/s12903-018-0695-z',
  ),
  hussain: same(
    'Hussain U, Kunwar SS, Khan UW et al. Can vacuum-formed retainers maintain arch dimensions and alignment compared to Hawley and fixed bonded retainers after treatment with fixed appliances? A systematic review and meta-analysis. Eur J Orthod. 2024;46(5):cjae040. https://doi.org/10.1093/ejo/cjae040',
  ),
  lobbezoo: same(
    'Lobbezoo F, Ahlberg J, Raphael KG et al. International consensus on the assessment of bruxism: Report of a work in progress. J Oral Rehabil. 2018;45(11):837-844. https://doi.org/10.1111/joor.12663',
  ),
  riley: same(
    'Riley P, Glenny AM, Worthington HV et al. Oral splints for patients with temporomandibular disorders or bruxism: a systematic review and economic evaluation. Health Technol Assess. 2020;24(7):1-224. https://doi.org/10.3310/hta24070',
  ),
  ainoosah: same(
    'Ainoosah S, Farghal AE, Alzemei MS et al. Comparative analysis of different types of occlusal splints for the management of sleep bruxism: a systematic review. BMC Oral Health. 2024;24:29. https://doi.org/10.1186/s12903-023-03782-6',
  ),
  eachempati: same(
    'Eachempati P, Kumbargere Nagraj S, Kiran Kumar Krishanappa S et al. Home-based chemically-induced whitening (bleaching) of teeth in adults. Cochrane Database Syst Rev. 2018;12:CD006202. https://doi.org/10.1002/14651858.CD006202.pub2',
  ),
  tsichlaki: same(
    'Tsichlaki A, Chin SY, Pandis N et al. How long does treatment with fixed orthodontic appliances last? A systematic review. Am J Orthod Dentofacial Orthop. 2016;149(3):308-318. https://doi.org/10.1016/j.ajodo.2015.09.020',
  ),
  kravitz: same(
    'Kravitz ND, Dalloul B, Zaid YA et al. What percentage of patients switch from Invisalign to braces? A retrospective study evaluating the conversion rate, number of refinement scans, and length of treatment. Am J Orthod Dentofacial Orthop. 2023;163(4):526-530. https://doi.org/10.1016/j.ajodo.2022.03.016',
  ),
  timm: same(
    'Timm LH, Farrag G, Baxmann M et al. Factors Influencing Patient Compliance during Clear Aligner Therapy: A Retrospective Cohort Study. J Clin Med. 2021;10(14):3103. https://doi.org/10.3390/jcm10143103',
  ),
  monisha: same(
    'Monisha J, Peter E. Efficacy of clear aligner wear protocols in orthodontic tooth movement: a systematic review. Eur J Orthod. 2024;46(3):cjae020. https://doi.org/10.1093/ejo/cjae020',
  ),
  jiang: same(
    'Jiang Q, Li J, Mei L et al. Periodontal health during orthodontic treatment with clear aligners and fixed appliances: A meta-analysis. J Am Dent Assoc. 2018;149(8):712-720. https://doi.org/10.1016/j.adaj.2018.04.010',
  ),
  dispirito: same(
    "Di Spirito F, D'Ambrosio F, Cannatà D et al. Impact of Clear Aligners versus Fixed Appliances on Periodontal Status of Patients Undergoing Orthodontic Treatment: A Systematic Review of Systematic Reviews. Healthcare (Basel). 2023;11(9):1340. https://doi.org/10.3390/healthcare11091340",
  ),
  bollen: same(
    'Bollen AM, Cunha-Cruz J, Bakko DW et al. The effects of orthodontic therapy on periodontal health: a systematic review of controlled evidence. J Am Dent Assoc. 2008;139(4):413-422. https://doi.org/10.14219/jada.archive.2008.0184',
  ),
  mariotti: same(
    'Mariotti A. Dental plaque-induced gingival diseases. Ann Periodontol. 1999;4(1):7-19. https://doi.org/10.1902/annals.1999.4.1.7',
  ),
};

/** The line under every list of references. */
export const CLOSING_NOTE: Both = {
  fr: "Cet article donne une information générale et ne remplace pas une consultation. La photo d'ouverture est une image d'illustration.",
  en: 'This article gives general information and does not replace a consultation. The opening photo is an illustration.',
};

export const BLOG_ARTICLES: SeedArticle[] = [
  // ───────────────────────────────────────────────────────── 1
  {
    slug: 'a-quoi-servent-les-gouttieres-dentaires',
    category: 'Comprendre',
    title: {
      fr: "Gouttières d'alignement : à quoi servent-elles vraiment ?",
      en: 'What are clear aligners really for?',
    },
    excerpt: {
      fr: 'Aligner les dents, mieux les brosser, sourire sans y penser : ce que les aligneurs transparents changent au quotidien, et ce que les études ne prouvent pas encore.',
      en: 'Straighter teeth, easier brushing, a smile you stop thinking about: what clear aligners change day to day, and what studies have not proved yet.',
    },
    seoTitle: {
      fr: "À quoi servent les gouttières d'alignement ? | ORALIGN®",
      en: 'What are clear aligners for? | ORALIGN®',
    },
    seoDescription: {
      fr: "Aligner les dents, garder un brossage simple : l'utilité réelle des aligneurs transparents, avec les études et leurs limites.",
      en: 'Straighter teeth and simpler brushing: what clear aligners really do, with the studies behind it and their limits.',
    },
    seoKeywords: {
      fr: [
        'gouttière dentaire',
        'aligneurs transparents',
        'alignement des dents',
        'utilité des aligneurs',
      ],
      en: ['clear aligners', 'what are aligners for', 'straighten teeth'],
    },
    cover: {
      file: 'brossage-gouttiere.webp',
      width: 1200,
      height: 900,
      alt: {
        fr: "Une femme se brosse les dents, sa gouttière transparente dans l'autre main",
        en: 'A woman brushing her teeth, her clear aligner in the other hand',
      },
    },
    body: {
      fr: `
Une gouttière d'alignement est une coque fine et transparente, fabriquée à la forme de vos dents. Vous la portez jour et nuit, vous la retirez pour manger et pour vous brosser les dents, puis vous passez à la suivante quand votre praticien l'a prévu.

L'objet est simple. Les promesses qui l'entourent le sont moins. Voici ce qu'il fait, ce qu'il facilite, et ce que personne ne peut honnêtement vous garantir.

## Elle déplace les dents, petit à petit

Chaque gouttière est légèrement en avance sur la position de vos dents. Elle appuie là où il faut bouger, puis la suivante prend le relais. Avant la fabrication, le praticien a vu et validé toutes ces étapes sur un plan en 3D.

Est-ce que cela marche ? Une revue de onze études répond oui pour l'alignement des dents, mais elle montre aussi que certains mouvements résistent : faire sortir davantage une dent de devant, ou faire tourner une dent de forme arrondie {{rossini}}. Ses auteurs demandent de lire ces résultats avec prudence, car les études étaient peu nombreuses et de qualité inégale.

C'est pour cela qu'un traitement se décide à l'examen, et pas sur une photo.

## Elle laisse la place à la brosse

L'avantage le plus concret se voit devant le lavabo. La gouttière s'enlève, et vous retrouvez vos dents nues : pas de bagues à contourner, pas de fil à éviter.

Les études vont dans ce sens, mais modestement. Chez l'adulte, la plaque dentaire est un peu plus basse avec des aligneurs qu'avec des bagues pendant les six à douze premières semaines. Pour l'inflammation des gencives, la même revue ne trouve pas de différence, et elle juge ses propres preuves faibles à très faibles {{oikonomou}}. Nous avons détaillé ces travaux dans [un article sur les gencives](/blog/aligneurs-et-gencives-ce-que-disent-les-etudes).

Il faut quand même brosser. Les dents doivent être propres avant de remettre la gouttière : [notre guide](/guide) montre les gestes un par un.

## Des dents alignées, une bouche en meilleure santé ?

C'est la phrase que l'on entend partout. C'est aussi celle que la recherche confirme le moins.

Prenons les caries. Parmi huit études qui ont cherché un lien entre dents serrées et caries, quatre n'en trouvent aucun, et les autres se contredisent {{hafez}}. Une revue plus large, publiée en 2020, a réuni 87 études sur les défauts d'alignement et 7 sur les effets du traitement. Sa conclusion tient en une phrase : les preuves publiées manquent {{macey}}.

Que retenir ? Des dents moins serrées vous paraîtront peut-être plus simples à nettoyer, et c'est déjà un confort. Mais la gouttière ne remplace ni le brossage, ni le nettoyage entre les dents, ni les contrôles chez le dentiste. Si quelqu'un vous promet le contraire, demandez-lui l'étude.

## Ce que vous vivez au quotidien

Un essai mené auprès de 44 adultes, avec des dents légèrement ou modérément serrées, a comparé aligneurs et bagues. Pendant les six premiers mois, les patients sous aligneurs déclaraient moins de gêne dans leur vie de tous les jours. À la fin du traitement, l'écart avait disparu {{alfawal}}.

L'étude est petite et ne concerne pas les cas difficiles. Elle dit pourtant une chose utile : entre les deux méthodes, le choix joue beaucoup sur la façon de vivre le traitement.

Dans la journée, cela donne des gestes simples. Vous retirez la gouttière avant le repas, vous la rangez dans sa boîte, vous vous brossez les dents, vous la remettez. Le reste est une question d'organisation : où garder la boîte, comment faire au bureau ou en voyage.

## Ce qu'elle ne fera pas à votre place

- Travailler dans sa boîte. Une gouttière n'agit que lorsqu'elle est en bouche, environ 22 heures par jour, ou selon la consigne de votre praticien.
- Remplacer un soin. Votre praticien vérifie vos dents et vos gencives avant de commencer.
- Garder le résultat toute seule. Après un traitement, les dents ont tendance à reprendre leur ancienne place. Une contention est donc prévue, même si la recherche, menée surtout après des bagues, ne dit pas encore clairement laquelle est la meilleure {{martin}}.

## Alors, est-ce pour vous ?

Si vos dents vous gênent, pour sourire ou pour les brosser, la question mérite d'être posée. Vouloir un sourire qui vous plaît est une raison suffisante.

La réponse, elle, ne se trouve pas dans un article. Un praticien doit examiner vos dents, vos gencives et votre façon de mordre, puis vous dire si les aligneurs conviennent, ou si une autre solution serait meilleure pour vous.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
An aligner is a thin, clear shell made to the shape of your teeth. You wear it day and night, take it out to eat and to brush, then move on to the next one when your practitioner has planned it.

The object is simple. The promises around it are less so. Here is what it does, what it makes easier, and what nobody can honestly guarantee you.

## It moves teeth, little by little

Each aligner is slightly ahead of where your teeth are now. It presses where movement is needed, then the next one takes over. Before anything is made, the practitioner has seen and approved every step on a 3D plan.

Does it work? A review of eleven studies says yes for lining teeth up, but it also shows that some movements resist: bringing a front tooth further out of the gum, or turning a rounded tooth {{rossini}}. Its authors ask readers to be careful with these results, because the studies were few and uneven in quality.

That is why treatment is decided at an examination, not from a photo.

## It gets out of the way of your toothbrush

The most practical advantage shows at the bathroom sink. The aligner comes out and your teeth are bare again: no brackets to work around, no wire to avoid.

Studies point the same way, but modestly. In adults, plaque is slightly lower with aligners than with braces during the first six to twelve weeks. For gum inflammation, the same review finds no difference, and it rates its own evidence as low to very low {{oikonomou}}. We go through this work in [an article about gums](/blog/aligneurs-et-gencives-ce-que-disent-les-etudes).

You still have to brush. Teeth should be clean before the aligner goes back in: [our guide](/en/guide) shows each step.

## Straight teeth, a healthier mouth?

You hear it everywhere. It is also the claim research supports least.

Take tooth decay. Among eight studies that looked for a link between crowded teeth and decay, four found none, and the others contradict each other {{hafez}}. A wider review, published in 2020, gathered 87 studies on misaligned teeth and 7 on the effects of treatment. Its conclusion fits in one line: published evidence is missing {{macey}}.

What should you keep in mind? Less crowded teeth may well feel simpler to clean, and that is already a comfort. But an aligner does not replace brushing, cleaning between your teeth, or check-ups at the dentist. If someone promises otherwise, ask them for the study.

## What daily life feels like

A trial in 44 adults with mildly or moderately crowded teeth compared aligners with braces. For the first six months, the aligner patients reported less disruption to their everyday life. By the end of treatment, the gap had closed {{alfawal}}.

The study is small and leaves out difficult cases. It still tells us something useful: between the two methods, the choice has a lot to do with how you live through the treatment.

Over a day, that means a few simple habits. You take the aligner out before a meal, put it in its case, brush, and put it back. The rest is organisation: where to keep the case, what to do at work or while travelling.

## What it will not do for you

- Work from inside its case. An aligner only acts when it is in your mouth, about 22 hours a day, or as your practitioner tells you.
- Replace dental care. Your practitioner checks your teeth and gums before starting.
- Hold the result by itself. After treatment, teeth tend to drift back. A retainer is therefore planned, even though research, mostly done after braces, does not yet clearly say which kind is best {{martin}}.

## So, is it for you?

If your teeth bother you, when you smile or when you brush, the question is worth asking. Wanting a smile you like is reason enough.

The answer is not in an article. A practitioner needs to examine your teeth, your gums and your bite, then tell you whether aligners suit you or whether something else would serve you better.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },

  // ───────────────────────────────────────────────────────── 2
  {
    slug: 'oralign-et-invisalign-ce-qui-change',
    category: 'Comparer',
    title: {
      fr: 'ORALIGN et Invisalign : ce qui est pareil, ce qui change',
      en: 'ORALIGN and Invisalign: what is the same, what differs',
    },
    excerpt: {
      fr: 'Même principe, même discipline de port. Ce qui change : qui fabrique, où, et par qui vous passez. Des faits vérifiables, et ce que personne ne peut affirmer.',
      en: 'Same principle, same wearing discipline. What differs is who makes them, where, and who you go through. Facts you can check, and what nobody can claim.',
    },
    seoTitle: {
      fr: 'ORALIGN et Invisalign : ce qui change vraiment | ORALIGN®',
      en: 'ORALIGN and Invisalign: what really differs | ORALIGN®',
    },
    seoDescription: {
      fr: "Principe, fabrication, praticien, temps de port : les différences réelles entre ORALIGN et Invisalign, sans gagnant annoncé d'avance.",
      en: 'Principle, manufacturing, practitioner, wear time: the real differences between ORALIGN and Invisalign, with no winner declared in advance.',
    },
    seoKeywords: {
      fr: [
        'oralign',
        'invisalign tunisie',
        'différence aligneurs',
        'aligneurs transparents',
      ],
      en: [
        'oralign',
        'invisalign',
        'aligner differences',
        'clear aligners tunisia',
      ],
    },
    cover: {
      file: 'gouttiere-boite-oralign.webp',
      width: 1920,
      height: 1080,
      alt: {
        fr: 'Une gouttière transparente au-dessus de sa boîte jaune et noire',
        en: 'A clear aligner above its yellow and black case',
      },
    },
    body: {
      fr: `
Vous avez entendu parler d'Invisalign, puis de gouttières fabriquées en Tunisie, et vous vous demandez ce qui change. Voici des faits que vous pouvez vérifier, sans gagnant annoncé d'avance.

D'abord, sachez qui vous parle. Cet article est publié par ORALIGN. Invisalign® est une marque déposée d'Align Technology, Inc. ORALIGN n'est ni affilié à cette société ni partenaire de celle-ci. Nous n'avons pas accès à ses dossiers, et nous ne jugeons pas ses produits.

## Ce qui est pareil

Dans les deux cas, vous recevez une série de gouttières transparentes que l'on met et que l'on retire soi-même. Chacune déplace un peu les dents, puis laisse la place à la suivante. Tout part d'un examen, d'un plan en 3D et d'un praticien qui valide ce plan.

La discipline se ressemble aussi. Le site officiel d'Invisalign demande de porter les gouttières 20 à 22 heures par jour et de les retirer pour manger, pour boire autre chose que de l'eau et pour se brosser les dents {{invisalign}}. [Notre guide](/guide) demande 22 heures. Dans les deux cas, c'est la consigne de votre praticien qui compte.

Et dans les deux cas, une contention suit le traitement, pour que les dents gardent leur nouvelle place.

## Ce qui change

### Qui fabrique, et où

Invisalign est le système d'Align Technology, une entreprise fondée en Californie en 1997, qui a commencé à le vendre en 1999 {{align}}.

ORALIGN est conçu en Allemagne et fabriqué en Tunisie. Le laboratoire se trouve dans le même pays que nos praticiens partenaires et leurs patients. Quand une question se pose sur un plan, un ajustement ou une gouttière perdue, l'échange se fait sur place, dans le même fuseau horaire.

### Le recul

Invisalign est ancien et connu, et des études lui sont consacrées. Une revue scientifique sur la douleur, par exemple, n'a trouvé que des travaux menés avec Invisalign, et aucun avec une autre marque {{cardoso}}. C'est un fait, et il mérite d'être dit.

Il a une conséquence que l'on oublie souvent : un résultat obtenu avec une marque ne peut pas être recopié tel quel pour une autre, la nôtre comprise. À notre connaissance, aucune étude publiée ne compare directement ORALIGN et Invisalign. Personne ne peut donc vous affirmer, preuve en main, que l'un soigne mieux que l'autre.

### Par qui vous passez

ORALIGN ne se vend pas directement au public. Un dentiste ou un orthodontiste établit le diagnostic, valide le plan et vous suit jusqu'à la contention. Les praticiens qui travaillent avec nous sont dans [l'annuaire](/trouver-un-praticien), classés par ville. Pour Invisalign, il faut de la même façon un praticien qui propose ce système.

### La langue

Nos documents, notre assistance et l'interface de suivi existent en arabe, en français et en anglais. Cela paraît secondaire, jusqu'au jour où l'on a une question un peu précise à poser.

## Ce qu'aucune marque ne décide

En 2025, un groupe de 23 experts internationaux s'est prononcé, en trois tours, sur les usages et les limites des aligneurs. Ils les jugent efficaces pour certains défauts, par exemple des dents légèrement ou modérément serrées, et reconnaissent qu'ils ont des limites mécaniques {{danto}}. Une revue de quinze essais, qui compare aligneurs et bagues, conclut que la complexité du cas et la régularité du patient devraient guider le choix de l'appareil {{alhafi}}.

Ces deux travaux parlent des aligneurs en général, pas d'une marque. Ils rappellent l'essentiel. Pour nous, trois choses pèsent plus que le nom écrit sur la boîte : la qualité de l'examen, la personne qui vous suit, et les heures où vous portez vraiment vos gouttières.

## Cinq questions à poser, quelle que soit la marque

- Mon cas se traite-t-il bien avec des aligneurs, et pourquoi ?
- Qui prépare le plan, et qui le valide avant la fabrication ?
- Qui me reverra, et à quel rythme ?
- Que se passe-t-il si une dent ne suit pas le plan, ou si je perds une gouttière ?
- Quelle contention est prévue à la fin, et pour combien de temps ?

Un praticien à l'aise avec ces questions vous répondra simplement. S'il vous explique aussi ce qu'il ne peut pas promettre, c'est bon signe. Notre page [ORALIGN ou Invisalign](/oralign-ou-invisalign) reprend la comparaison point par point, si vous voulez la relire avant votre rendez-vous.

## Comment choisir

Ne partez pas de la marque. Partez de votre bouche. Un praticien doit examiner vos dents avant que l'on puisse parler de système, de durée ou de résultat. Il arrive que la bonne réponse soit ORALIGN. Il arrive aussi que ce soit un autre système, des bagues, ou un soin à faire avant.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
You have heard of Invisalign, then of aligners made in Tunisia, and you wonder what the difference is. Here are facts you can check, with no winner declared in advance.

First, know who is talking. This article is published by ORALIGN. Invisalign® is a registered trademark of Align Technology, Inc. ORALIGN is neither affiliated with that company nor a partner of it. We have no access to its records, and we do not judge its products.

## What is the same

In both cases you receive a series of clear aligners that you put in and take out yourself. Each one moves the teeth a little, then makes way for the next. Everything starts with an examination, a 3D plan and a practitioner who approves that plan.

The discipline is similar too. Invisalign's official site asks people to wear their aligners 20 to 22 hours a day, and to take them out to eat, to drink anything but water, and to brush {{invisalign}}. [Our guide](/en/guide) asks for 22 hours. Either way, your practitioner's instructions are the ones that count.

And in both cases a retainer follows the treatment, so the teeth keep their new position.

## What differs

### Who makes them, and where

Invisalign is the system of Align Technology, a company founded in California in 1997, which began selling it in 1999 {{align}}.

ORALIGN is designed in Germany and made in Tunisia. The laboratory is in the same country as our partner practitioners and their patients. When a question comes up about a plan, an adjustment or a lost aligner, it is handled locally, in the same time zone.

### How much has been studied

Invisalign is long established and well known, and studies have been devoted to it. One scientific review on pain, for instance, found only work done with Invisalign, and none with any other brand {{cardoso}}. That is a fact, and it deserves to be said.

It has a consequence people often forget: a result obtained with one brand cannot simply be copied to another, ours included. To our knowledge, no published study compares ORALIGN and Invisalign directly. So nobody can tell you, evidence in hand, that one treats better than the other.

### Who you go through

ORALIGN is not sold directly to the public. A dentist or orthodontist makes the diagnosis, approves the plan and follows you through to the retainer. The practitioners who work with us are in [the directory](/en/find-a-practitioner), listed by city. Invisalign likewise goes through a practitioner who offers that system.

### Language

Our documents, our support and the follow-up interface exist in Arabic, French and English. It sounds minor, until the day you have a fairly precise question to ask.

## What no brand decides

In 2025, a panel of 23 international experts gave its view, over three rounds, on the uses and limits of aligners. They consider them effective for some problems, such as mildly or moderately crowded teeth, and agree that they have mechanical limits {{danto}}. A review of fifteen trials comparing aligners with braces concludes that the complexity of the case and the patient's consistency should guide the choice of appliance {{alhafi}}.

Both are about aligners in general, not about a brand. They bring us back to what matters. In our view, three things weigh more than the name on the box: the quality of the examination, the person who follows you, and the hours you actually wear your aligners.

## Five questions to ask, whatever the brand

- Is my case a good one for aligners, and why?
- Who prepares the plan, and who approves it before anything is made?
- Who will see me again, and how often?
- What happens if a tooth does not follow the plan, or if I lose an aligner?
- Which retainer is planned at the end, and for how long?

A practitioner who is comfortable with these questions will answer them simply. If they also explain what they cannot promise, that is a good sign. Our page [ORALIGN vs Invisalign](/en/oralign-vs-invisalign) goes through the comparison point by point, if you want to read it again before your appointment.

## How to choose

Do not start from the brand. Start from your mouth. A practitioner has to examine your teeth before anyone can talk about a system, a duration or a result. Sometimes the right answer is ORALIGN. Sometimes it is another system, braces, or some dental care to do first.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },

  // ───────────────────────────────────────────────────────── 3
  {
    slug: 'aligneurs-plutot-que-bagues',
    category: 'Comparer',
    title: {
      fr: 'Pourquoi tant de patients préfèrent les gouttières aux bagues',
      en: 'Why so many patients prefer aligners to braces',
    },
    excerpt: {
      fr: 'Discrétion, repas, premiers jours plus doux : ce qui attire vers les aligneurs transparents. Et les cas où les bagues restent le meilleur choix.',
      en: 'Discretion, meals, gentler first days: what draws people to clear aligners. And the cases where braces remain the better choice.',
    },
    seoTitle: {
      fr: 'Gouttières ou bagues : pourquoi ce choix | ORALIGN®',
      en: 'Aligners or braces: why people choose | ORALIGN®',
    },
    seoDescription: {
      fr: 'Ce que disent les enquêtes et les études sur le choix entre gouttières et bagues, et quand les bagues font mieux.',
      en: 'What surveys and studies say about choosing between aligners and braces, and when braces do better.',
    },
    seoKeywords: {
      fr: [
        'gouttière ou bague',
        'aligneurs ou bagues',
        'appareil dentaire adulte',
        'aligneurs transparents',
      ],
      en: ['aligners or braces', 'adult orthodontics', 'clear aligners'],
    },
    cover: {
      file: 'gouttiere-au-quotidien.webp',
      width: 1672,
      height: 941,
      alt: {
        fr: 'Une femme souriante tient sa gouttière transparente à une terrasse en bord de mer',
        en: 'A smiling woman holding her clear aligner on a terrace by the sea',
      },
    },
    body: {
      fr: `
Vous voulez redresser vos dents, et l'idée des bagues vous freine. D'autres y pensent comme vous. Voici ce que montrent les enquêtes et les études : pourquoi les gouttières attirent, et dans quels cas les bagues restent le meilleur choix.

## Est-ce une vraie tendance ?

Au Royaume-Uni, la British Orthodontic Society a interrogé ses membres en 2018. Quatre sur cinq voyaient davantage d'adultes en traitement privé, contre trois sur quatre deux ans plus tôt. Plus des trois quarts proposaient des aligneurs, et 98 % des bagues fixes {{bos}}. C'est l'impression des orthodontistes, pas un comptage de patients, mais elle est nette : les gouttières se sont ajoutées aux bagues, elles ne les ont pas remplacées.

Une enquête plus récente a recueilli les réponses de 1 092 jeunes adultes en Pologne et au Chili. Un peu plus de la moitié avaient déjà entendu parler des aligneurs, et 14,7 % ne voulaient que cela. La plupart refusaient l'idée d'un traitement vendu sans médecin {{jedlinski}}. Seules 2 % des personnes contactées ont répondu. C'est donc un indice, pas une photographie de toute une génération.

Nous n'avons pas trouvé d'étude équivalente sur les patients tunisiens. Nous préférons le dire plutôt que de donner un chiffre.

## Ce qui attire vers les gouttières

### On les remarque peu

Des chercheurs ont montré des photos de plusieurs appareils à 199 adultes. Les aligneurs et les bagues collées derrière les dents ont été jugés les plus beaux, et 86,9 % des participants se disaient prêts à porter des aligneurs {{alansari}}. Juger une photo n'est pas suivre un traitement. Mais quand on travaille avec du public ou que l'on sourit beaucoup, l'apparence compte dans la décision, et il n'y a rien de futile à cela.

### On les enlève

On retire la gouttière pour manger, puis pour se brosser les dents. Rien n'est collé, donc rien ne se décolle au milieu d'un repas. C'est un vrai confort. C'est aussi le piège : une gouttière oubliée dans sa boîte ne déplace rien.

Pensez à votre journée habituelle. Combien de repas, de cafés, de petites faims ? La gouttière se retire à chaque fois, sauf pour un verre d'eau. Certains s'y font vite, d'autres découvrent qu'ils grignotent beaucoup.

### Les premiers jours sont souvent plus doux

Une revue de sept études a comparé la douleur avec les deux méthodes. Elle est plus faible avec des aligneurs pendant les premiers jours, puis la différence disparaît {{cardoso}}. Il faut ajouter que ces études portaient sur une seule marque, Invisalign, et sur des cas simples.

## Quand les bagues restent le meilleur choix

Un article honnête doit avoir cette partie.

- Quand il faut extraire des dents. Une revue de quinze essais, avec 1 084 patients, ne trouve pas de différence nette de qualité dans les cas sans extraction. Avec extractions, les bagues donnent un meilleur résultat, parce qu'elles contrôlent mieux les mouvements {{alhafi}}.
- Quand la précision est la priorité. Une autre revue, sur huit études, conclut que les bagues font mieux pour l'inclinaison des dents et pour les contacts entre les dents du haut et du bas {{ke}}.
- Quand on se connaît. Si vous savez que vous oublierez vos gouttières, des bagues collées travailleront sans vous demander votre avis.

Pour un adolescent, la question se pose encore autrement. [Notre page pour les adolescents](/aligneurs-adolescents) l'aborde avec les parents.

## Trois questions à se poser chez soi

Avant le rendez-vous, prenez cinq minutes.

- Est-ce que je porterai mes gouttières environ 22 heures par jour, y compris en vacances et les jours de fête ?
- Est-ce que l'apparence de l'appareil compte pour moi, au travail ou en famille ?
- Est-ce que je préfère gérer moi-même, ou ne rien avoir à gérer ?

Il n'y a pas de mauvaise réponse. Quelqu'un de très organisé sera souvent à l'aise avec des gouttières. Quelqu'un qui veut ne plus y penser préférera peut-être des bagues. Votre praticien a besoin de le savoir autant que de voir vos dents.

## Et maintenant ?

Le goût vous appartient. La partie médicale, elle, ne se devine pas. Un praticien doit examiner vos dents, vos gencives et votre façon de mordre pour vous dire ce que chaque méthode peut faire dans votre cas, et ce qu'elle ne peut pas faire.

Posez-lui la question franchement : « Si c'était votre bouche, que choisiriez-vous, et pourquoi ? » La réponse vaut mieux que n'importe quel comparatif.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
You want straighter teeth, and the idea of braces holds you back. Others feel the same. Here is what surveys and studies show: why aligners appeal, and in which cases braces remain the better choice.

## Is it a real trend?

In the United Kingdom, the British Orthodontic Society surveyed its members in 2018. Four out of five were seeing more adults in private treatment, compared with three out of four two years earlier. More than three quarters offered aligners, and 98% offered fixed braces {{bos}}. This is what orthodontists felt, not a count of patients, but it is clear enough: aligners were added to braces, they did not replace them.

A more recent survey collected answers from 1,092 young adults in Poland and Chile. A little over half had already heard of aligners, and 14.7% wanted nothing else. Most rejected the idea of treatment sold without a doctor {{jedlinski}}. Only 2% of the people contacted answered. Take it as a clue, not as a portrait of a generation.

We found no equivalent study of patients in Tunisia. We would rather say so than give you a number.

## What draws people to aligners

### People hardly notice them

Researchers showed photos of several appliances to 199 adults. Aligners and braces fixed behind the teeth were rated the most attractive, and 86.9% of participants said they would accept aligners for themselves {{alansari}}. Judging a photo is not going through a treatment. But when you work with the public, or simply smile a lot, appearance counts in the decision, and there is nothing shallow about that.

### They come out

You take the aligner out to eat, then to brush. Nothing is glued on, so nothing comes loose in the middle of a meal. That is a real comfort. It is also the trap: an aligner left in its case moves nothing.

Think of an ordinary day. How many meals, coffees, small snacks? The aligner comes out each time, except for a glass of water. Some people get used to it quickly, others discover how much they nibble.

### The first days are often gentler

A review of seven studies compared pain with both methods. It is lower with aligners for the first few days, then the difference disappears {{cardoso}}. It should be added that these studies covered a single brand, Invisalign, and simple cases.

## When braces remain the better choice

An honest article needs this part.

- When teeth have to be extracted. A review of fifteen trials, with 1,084 patients, finds no clear difference in quality when no tooth is removed. With extractions, braces give a better result, because they control movement better {{alhafi}}.
- When precision comes first. Another review, of eight studies, concludes that braces do better for the tilt of the teeth and for the contacts between upper and lower teeth {{ke}}.
- When you know yourself. If you know you will forget your aligners, braces that are fixed in place will work without asking your opinion.

For a teenager, the question is different again. [Our page for teenagers](/en/teen-aligners) goes through it with parents.

## Three questions to ask yourself at home

Take five minutes before the appointment.

- Will I wear my aligners about 22 hours a day, holidays and celebrations included?
- Does the look of the appliance matter to me, at work or with my family?
- Would I rather manage it myself, or have nothing to manage?

There is no wrong answer. Someone very organised will often be at ease with aligners. Someone who wants to stop thinking about it may prefer braces. Your practitioner needs to know this as much as they need to see your teeth.

## What now?

Taste is yours. The medical part cannot be guessed. A practitioner has to examine your teeth, your gums and your bite to tell you what each method can do in your case, and what it cannot.

Ask them plainly: "If it were your mouth, which would you choose, and why?" The answer is worth more than any comparison chart.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },

  // ───────────────────────────────────────────────────────── 4
  {
    slug: 'gouttiere-dentaire-tunisie-types',
    category: 'Comprendre',
    title: {
      fr: 'Gouttière dentaire en Tunisie : quatre types, quatre usages',
      en: 'Dental trays in Tunisia: four types, four uses',
    },
    excerpt: {
      fr: 'Aligner, retenir, protéger la nuit, blanchir : le même mot désigne des objets différents. Voici comment les reconnaître avant de prendre rendez-vous.',
      en: 'Aligning, retaining, protecting at night, whitening: one word covers very different objects. Here is how to tell them apart before booking.',
    },
    seoTitle: {
      fr: 'Gouttière dentaire en Tunisie : les 4 types | ORALIGN®',
      en: 'Dental trays in Tunisia: the 4 types | ORALIGN®',
    },
    seoDescription: {
      fr: "Gouttière d'alignement, de contention, contre le bruxisme ou de blanchiment : à quoi sert chacune, avec les études et leurs limites.",
      en: 'Aligners, retainers, bruxism splints and whitening trays: what each is for, with the studies and their limits.',
    },
    seoKeywords: {
      fr: [
        'gouttière dentaire tunisie',
        'gouttière bruxisme',
        'gouttière de contention',
        'gouttière blanchiment',
      ],
      en: [
        'dental tray tunisia',
        'bruxism splint',
        'retainer',
        'whitening tray',
      ],
    },
    cover: {
      file: 'gouttiere-en-main.webp',
      width: 960,
      height: 724,
      alt: {
        fr: 'Une gouttière dentaire transparente tenue entre deux doigts',
        en: 'A clear dental tray held between two fingers',
      },
    },
    body: {
      fr: `
« Gouttière dentaire » est un mot fourre-tout. On l'emploie pour redresser les dents, pour garder un résultat, pour protéger la nuit ou pour blanchir. Ces objets se ressemblent, mais ils ne font pas le même travail, et l'un ne remplace pas l'autre.

Voici comment vous y retrouver avant de prendre rendez-vous.

## 1. La gouttière d'alignement, pour déplacer les dents

On l'appelle aussi aligneur transparent. Vous n'en recevez pas une, mais toute une série. Chacune déplace légèrement les dents, puis laisse la place à la suivante. Elle se porte environ 22 heures par jour.

C'est celle que nous fabriquons. ORALIGN est conçu en Allemagne et fabriqué en Tunisie, et passe toujours par un dentiste ou un orthodontiste. Si vous hésitez encore, lisez [à quoi servent vraiment ces gouttières](/blog/a-quoi-servent-les-gouttieres-dentaires) et [combien de temps dure un traitement](/blog/duree-traitement-aligneurs).

## 2. La gouttière de contention, pour garder le résultat

Celle-ci ne déplace rien. Elle retient. Après un traitement d'orthodontie, les dents ont tendance à reprendre leur ancienne place, et la contention sert à les en empêcher. Une grande revue, avec 47 études et plus de 4 000 participants traités par bagues, a cherché quel appareil fait cela le mieux. Elle n'a pas pu conclure, car les preuves étaient faibles ou très faibles {{martin}}.

Une autre revue a comparé la gouttière transparente aux solutions classiques. Elle fait à peu près jeu égal avec l'appareil amovible à crochets. Le fil collé derrière les dents garde un peu mieux celles du bas, mais l'écart ne change rien en pratique. Là aussi, les preuves sont de qualité faible à moyenne {{hussain}}.

Vous avez porté un appareil il y a des années et vos dents ont bougé ? Une contention n'est pas faite pour les ramener. Parlez-en à un praticien : c'est une nouvelle question, avec un nouvel examen.

## 3. La gouttière de nuit, pour le bruxisme

Serrer ou grincer des dents, en dormant ou éveillé, s'appelle le bruxisme. Chez une personne en bonne santé, les spécialistes y voient un comportement plutôt qu'une maladie, qui peut toutefois être un facteur de risque pour d'autres problèmes {{lobbezoo}}.

La gouttière de nuit se place entre les dents du haut et celles du bas. Est-ce qu'elle aide ? Les études ne sont pas d'accord.

- Une revue de 2020, sur 52 essais, n'a pas pu montrer que ces gouttières diminuent les douleurs de la mâchoire. Elle juge aussi les données insuffisantes pour dire si elles limitent l'usure des dents {{riley}}.
- Une revue plus récente, sur 15 études, y voit une option valable pour le bruxisme du sommeil, avec des effets qui changent selon le modèle {{ainoosah}}.

Votre dentiste est donc bien placé pour décider, parce qu'il voit l'état de vos dents et de votre mâchoire. Si l'on vous entend grincer la nuit, ou si vous vous réveillez la mâchoire fatiguée, dites-le-lui avant d'acheter une gouttière toute faite.

## 4. La gouttière de blanchiment, pour la couleur

Elle sert à garder un gel contre les dents pendant un temps précis. Elle ne redresse rien et ne protège rien.

Une revue de 71 essais montre que les produits de blanchiment utilisés à la maison éclaircissent les dents mieux qu'un produit sans effet, sur une période de deux semaines à six mois. La certitude reste faible à très faible. Les effets gênants les plus fréquents sont des dents sensibles et une irritation de la bouche. Ils étaient légers et passagers, et plus fréquents avec les produits plus forts {{eachempati}}.

Là encore, demandez un examen d'abord. C'est au dentiste de dire si vos dents peuvent recevoir ce gel, et lequel.

## Peut-on utiliser l'une à la place de l'autre ?

Pas de votre propre initiative. Une gouttière d'alignement est calculée pour déplacer des dents, une gouttière de nuit pour s'interposer, une contention pour ne rien laisser bouger. Changer leur usage, c'est demander à une clé d'ouvrir la porte du voisin.

Le même réflexe vaut pour la gouttière d'un proche, ou pour un modèle à mouler soi-même dans l'eau chaude. Une gouttière dentaire se fait pour une bouche, après un examen.

## À qui s'adresser en Tunisie

Dans les quatre cas, commencez par un dentiste ou un orthodontiste. Décrivez ce qui vous gêne plutôt que la gouttière que vous voulez : « mes dents du bas se chevauchent », « je me réveille la mâchoire serrée ». Une même gêne peut appeler des réponses différentes.

Pour l'alignement, les praticiens partenaires d'ORALIGN sont réunis par ville dans [notre annuaire](/trouver-un-praticien). Pour le bruxisme ou le blanchiment, votre dentiste habituel est le bon point de départ.

Quel que soit le type, un praticien doit examiner votre bouche avant de proposer une gouttière.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
"Gouttière dentaire", the French word for a dental tray, is used for everything in Tunisia: straightening teeth, keeping a result, protecting them at night, whitening them. These objects look alike, but they do not do the same job, and one does not replace another.

Here is how to find your way around before you book an appointment.

## 1. The aligner, to move teeth

You do not get one, you get a whole series. Each aligner moves the teeth slightly, then makes way for the next. It is worn about 22 hours a day.

This is the kind we make. ORALIGN is designed in Germany and made in Tunisia, and always goes through a dentist or an orthodontist. If you are still unsure, read [what aligners are really for](/blog/a-quoi-servent-les-gouttieres-dentaires) and [how long treatment takes](/blog/duree-traitement-aligneurs).

## 2. The retainer, to keep the result

This one moves nothing. It holds. After orthodontic treatment, teeth tend to drift back, and a retainer is there to stop them. A large review, with 47 studies and more than 4,000 participants treated with braces, tried to find out which appliance does this best. It could not conclude, because the evidence was low or very low {{martin}}.

Another review compared the clear tray with the traditional options. It does about as well as the removable appliance with wire clasps. A wire bonded behind the teeth holds the lower ones slightly better, but the gap makes no practical difference. Here too, the evidence is of low to moderate quality {{hussain}}.

Did you wear braces years ago, and your teeth have moved since? A retainer is not made to bring them back. Talk to a practitioner: it is a new question, with a new examination.

## 3. The night splint, for bruxism

Clenching or grinding your teeth, asleep or awake, is called bruxism. In an otherwise healthy person, specialists see it as a behaviour rather than a disease, though it can be a risk factor for other problems {{lobbezoo}}.

The night splint sits between the upper and lower teeth. Does it help? Studies disagree.

- A 2020 review of 52 trials could not show that these splints reduce jaw pain. It also found too little data to say whether they limit tooth wear {{riley}}.
- A more recent review, of 15 studies, sees them as a viable option for sleep bruxism, with effects that vary from one design to another {{ainoosah}}.

So your dentist is well placed to decide, because they can see the state of your teeth and jaw. If someone hears you grinding at night, or if you wake up with a tired jaw, tell them before you buy a ready-made splint.

## 4. The whitening tray, for colour

It holds a gel against the teeth for a set time. It straightens nothing and protects nothing.

A review of 71 trials shows that whitening products used at home lighten teeth more than a dummy product, over a period of two weeks to six months. Certainty remains low to very low. The most common side effects are sensitive teeth and irritation in the mouth. They were mild and passing, and more frequent with stronger products {{eachempati}}.

Here too, ask for an examination first. It is for the dentist to say whether your teeth can take this gel, and which one.

## Can you use one in place of another?

Not on your own initiative. An aligner is calculated to move teeth, a night splint to come between them, a retainer to let nothing move. Changing their purpose is like asking your key to open the neighbour's door.

The same goes for a relative's tray, or a model you mould yourself in hot water. A dental tray is made for one mouth, after an examination.

## Who to see in Tunisia

In all four cases, start with a dentist or an orthodontist. Describe what bothers you rather than the tray you want: "my lower teeth overlap", "I wake up with my jaw clenched". The same complaint can call for different answers.

For alignment, ORALIGN's partner practitioners are listed by city in [our directory](/en/find-a-practitioner). For bruxism or whitening, your usual dentist is the right starting point.

Whatever the type, a practitioner needs to examine your mouth before suggesting a tray.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },

  // ───────────────────────────────────────────────────────── 5
  {
    slug: 'duree-traitement-aligneurs',
    category: 'Comprendre',
    title: {
      fr: 'Combien de temps dure un traitement par aligneurs ?',
      en: 'How long does aligner treatment take?',
    },
    excerpt: {
      fr: 'Généralement entre 6 et 18 mois, selon votre plan. Ce que mesurent les études, ce qui allonge un traitement, et ce qui dépend de vous.',
      en: 'Generally between 6 and 18 months, depending on your plan. What studies measure, what makes treatment longer, and what depends on you.',
    },
    seoTitle: {
      fr: 'Durée d’un traitement par aligneurs | ORALIGN®',
      en: 'How long does aligner treatment take? | ORALIGN®',
    },
    seoDescription: {
      fr: '6 à 18 mois en général, selon le plan. Heures de port, rythme des gouttières, ajustements : ce qui fait vraiment la durée.',
      en: 'Generally 6 to 18 months, depending on the plan. Wear time, aligner changes, adjustments: what really sets the duration.',
    },
    seoKeywords: {
      fr: [
        'durée traitement aligneurs',
        'combien de temps gouttière dentaire',
        'porter gouttière 22 heures',
      ],
      en: [
        'aligner treatment time',
        'how long do aligners take',
        'aligner wear hours',
      ],
    },
    cover: {
      file: 'gouttiere-lumiere.webp',
      width: 1600,
      height: 1600,
      alt: {
        fr: 'Une main tient une gouttière transparente dans la lumière du jour',
        en: 'A hand holding a clear aligner in daylight',
      },
    },
    body: {
      fr: `
La réponse courte : généralement entre 6 et 18 mois, selon le plan que votre praticien valide pour vous. C'est l'estimation que nous donnons dans [notre guide](/guide).

La réponse utile demande quelques lignes de plus. Deux personnes aux sourires presque semblables peuvent avoir des durées différentes, et vous avez une part du résultat entre les mains.

## Ce que mesurent les études

Commençons par les bagues, qui servent de point de comparaison. Sur 22 études et 1 089 patients, un traitement complet dure en moyenne 19,9 mois {{tsichlaki}}.

Pour les aligneurs, les résultats varient davantage.

- Une revue de 2019, sur huit études, trouve un traitement plus court d'environ six mois avec des aligneurs qu'avec des bagues {{ke}}.
- Une revue de 2025, sur quinze essais, ne trouve pas de différence significative de durée dans les cas sans extraction {{alhafi}}.
- Une étude a suivi 500 patients qui avaient commencé avec Invisalign dans deux cabinets. Leur traitement a duré 22,8 mois en moyenne, cinq de plus que prévu {{kravitz}}. Elle ne porte que sur deux cabinets et une seule marque, et ne dit pas si une autre ferait mieux.

Ces chiffres ne se contredisent pas autant qu'il y paraît. Un petit espace à fermer et des dents très serrées n'ont pas la même durée, et les moyennes mélangent tout. Retenez surtout ceci : une durée annoncée avant l'examen n'est qu'une supposition.

## Ce qui fait la durée

### Le chemin que vos dents doivent parcourir

Chaque gouttière ne déplace les dents que d'une petite distance. Plus le chemin est long, plus il faut de gouttières. Votre praticien connaît leur nombre une fois le plan en 3D terminé. C'est à ce moment-là que l'estimation devient sérieuse.

### Les heures où vous les portez

Nous demandons 22 heures par jour. C'est beaucoup, et tout le monde n'y arrive pas. Une étude menée auprès de 2 644 adultes suivis par une application a mesuré leur régularité : 36 % étaient pleinement réguliers, 38,3 % l'étaient assez, et 25,7 % l'étaient peu {{timm}}.

Une gouttière ne travaille que lorsqu'elle est en bouche. Si elle passe ses soirées dans sa boîte, vos dents prennent du retard sur le plan, et la suivante risque de mal s'ajuster. Si cela vous arrive souvent, dites-le sans gêne : votre praticien adaptera la suite.

### Le rythme des changements

Chez nous, on change de gouttière tous les 10 à 14 jours, selon le plan. Peut-on aller plus vite ? Une revue de six études a comparé des changements à 7, 10 et 14 jours. Elle ne trouve pas de différence nette, sauf pour certains mouvements, mieux réussis à 14 jours. Les auteurs jugent ces preuves très faibles {{monisha}}.

Autrement dit, le rythme est une décision de praticien. N'avancez pas votre calendrier tout seul, même si la gouttière vous paraît déjà lâche.

### Les ajustements en cours de route

Il arrive qu'une dent ne suive pas le plan. Le praticien prend alors de nouvelles empreintes ou un nouveau scan, et des gouttières supplémentaires sont fabriquées. Dans l'étude des 500 patients, 6 % seulement ont terminé sans aucun ajustement, et environ un sur six a fini son traitement avec des bagues {{kravitz}}.

C'est une étape ordinaire, pas une mauvaise nouvelle. Demandez dès le départ comment elle se passe et combien de temps elle ajoute.

## La fin n'est pas tout à fait la fin

Quand vos dents sont en place, une contention les y garde. Elle ne compte pas dans la durée annoncée, et il vaut mieux le savoir avant. Nous en parlons dans [les quatre types de gouttières](/blog/gouttiere-dentaire-tunisie-types).

## Ce que vous pouvez faire

- Portez vos gouttières le temps demandé, nuits comprises.
- Gardez la boîte sur vous. Une gouttière posée dans une serviette en papier finit vite à la poubelle.
- Changez à la date prévue, ni avant ni après.
- Venez aux contrôles, même quand tout semble aller bien.
- Prévenez votre praticien dès qu'une gouttière se casse, se perd ou ne s'ajuste plus.

Un repère simple : si vous notez la date de chaque changement dans votre téléphone, vous saurez toujours où vous en êtes.

## Votre durée à vous

Aucun article ne peut la calculer. Un praticien doit examiner vos dents, préparer votre plan, puis vous donner une estimation, avec ce qui pourrait l'allonger. Demandez-lui les deux.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
The short answer: generally between 6 and 18 months, depending on the plan your practitioner approves for you. That is the estimate we give in [our guide](/en/guide).

The useful answer takes a few more lines. Two people with nearly the same smile can have different treatment times, and part of the result is in your hands.

## What studies measure

Let us start with braces, as a point of comparison. Across 22 studies and 1,089 patients, a complete treatment takes 19.9 months on average {{tsichlaki}}.

For aligners, results vary more.

- A 2019 review of eight studies finds treatment about six months shorter with aligners than with braces {{ke}}.
- A 2025 review of fifteen trials finds no significant difference in duration when no tooth is extracted {{alhafi}}.
- One study followed 500 patients who had started with Invisalign in two practices. Their treatment took 22.8 months on average, five more than planned {{kravitz}}. It covers only two practices and a single brand, and does not say whether another would do better.

These figures contradict each other less than it seems. Closing a small gap and untangling very crowded teeth do not take the same time, and averages mix everything together. Above all, remember this: a duration announced before the examination is only a guess.

## What sets the duration

### The distance your teeth have to travel

Each aligner moves the teeth only a small distance. The longer the way, the more aligners you need. Your practitioner knows how many once the 3D plan is finished. That is when the estimate becomes serious.

### The hours you wear them

We ask for 22 hours a day. That is a lot, and not everyone manages it. A study of 2,644 adults followed through an app measured how consistent they were: 36% were fully consistent, 38.3% fairly, and 25.7% poorly {{timm}}.

An aligner only works when it is in your mouth. If it spends its evenings in the case, your teeth fall behind the plan, and the next one may not fit properly. If it happens often, just say so: your practitioner will adapt what comes next.

### How often you change

With us, you change aligners every 10 to 14 days, depending on the plan. Can you go faster? A review of six studies compared changes at 7, 10 and 14 days. It finds no clear difference, except for some movements that went better at 14 days. The authors rate this evidence as very low {{monisha}}.

In other words, the pace is a practitioner's decision. Do not move your calendar forward by yourself, even if the aligner already feels loose.

### Adjustments along the way

Sometimes a tooth does not follow the plan. The practitioner then takes new impressions or a new scan, and extra aligners are made. In the study of 500 patients, only 6% finished without any adjustment, and about one in six completed treatment with braces {{kravitz}}.

It is an ordinary step, not bad news. Ask from the start how it works and how much time it adds.

## The end is not quite the end

Once your teeth are in place, a retainer keeps them there. It is not counted in the duration you are given, and it is better to know that beforehand. We cover it in [the four types of dental trays](/blog/gouttiere-dentaire-tunisie-types).

## What you can do

- Wear your aligners for the time you were asked, nights included.
- Keep the case with you. An aligner left in a paper napkin soon ends up in the bin.
- Change on the planned date, not before and not after.
- Go to your check-ups, even when everything seems fine.
- Tell your practitioner as soon as an aligner breaks, gets lost or no longer fits.

One simple trick: note the date of each change in your phone, and you will always know where you stand.

## Your own duration

No article can work it out. A practitioner has to examine your teeth, prepare your plan, then give you an estimate along with what might make it longer. Ask for both.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },

  // ───────────────────────────────────────────────────────── 6
  {
    slug: 'aligneurs-et-gencives-ce-que-disent-les-etudes',
    category: 'Gencives',
    title: {
      fr: 'Aligneurs et gencives : ce que disent vraiment les études',
      en: 'Aligners and gums: what the studies really say',
    },
    excerpt: {
      fr: 'Un brossage plus simple, un léger avantage sur la plaque, et beaucoup de prudence : six publications expliquées, avec leurs limites.',
      en: 'Simpler brushing, a slight edge on plaque, and a good deal of caution: six publications, with their limits.',
    },
    seoTitle: {
      fr: 'Aligneurs et gencives : ce que disent les études | ORALIGN®',
      en: 'Aligners and gums: what studies say | ORALIGN®',
    },
    seoDescription: {
      fr: 'Les aligneurs protègent-ils les gencives ? Six publications scientifiques expliquées simplement, avec leurs limites.',
      en: 'Do aligners protect your gums? Six scientific publications explained simply, with their limits.',
    },
    seoKeywords: {
      fr: [
        'aligneurs gencives',
        'gouttière gingivite',
        'plaque dentaire aligneurs',
        'hygiène aligneurs',
      ],
      en: ['aligners and gums', 'aligners gingivitis', 'aligner hygiene'],
    },
    cover: {
      file: 'gouttiere-bord-gencive.webp',
      width: 1100,
      height: 825,
      alt: {
        fr: "Gros plan d'une gouttière transparente qui suit le bord de la gencive",
        en: 'Close-up of a clear aligner following the edge of the gum',
      },
    },
    body: {
      fr: `
On lit souvent que les aligneurs protègent les gencives. La réalité est plus nuancée, et elle est plus utile à connaître. Voici ce que concluent six publications scientifiques, avec ce qu'elles ne prouvent pas.

## Pourquoi la plaque compte tant

La gingivite, c'est une gencive enflammée par la plaque dentaire, ce dépôt de bactéries qui colle aux dents. La bonne nouvelle, c'est qu'elle est réversible quand on enlève sa cause. La moins bonne, c'est qu'elle peut précéder une perte du soutien de la dent {{mariotti}}.

Pendant un traitement d'orthodontie, tout ce qui est collé sur les dents complique le brossage. D'où cette question logique : un appareil que l'on retire laisse-t-il les gencives plus tranquilles ?

## Ce qui parle en faveur des aligneurs

Une revue de 2018 a réuni neuf études. Avec des aligneurs, la plaque et l'inflammation des gencives étaient un peu plus basses qu'avec des bagues. Les auteurs vont jusqu'à dire que les aligneurs peuvent être conseillés aux patients qui font facilement des gingivites. Ils ajoutent aussitôt que les preuves ne sont pas solides et qu'il faut de meilleures études {{jiang}}.

Une revue de 2021 a fait le tri dans 21 études. Chez l'adulte, la plaque est effectivement plus basse avec des aligneurs pendant les six à douze premières semaines, d'un peu plus d'un demi-point sur l'échelle utilisée. Mais pour l'inflammation elle-même, elle ne voit pas de différence. Et elle classe ses preuves parmi les faibles ou très faibles {{oikonomou}}.

On peut donc parler d'un avantage pour le brossage, surtout au début. C'est déjà quelque chose.

## Ce qui invite à la prudence

En 2023, des chercheurs ont relu quatre de ces revues ensemble. Ils retrouvent la même légère tendance en faveur des aligneurs. Leur conclusion est pourtant sobre : ces écarts seraient négligeables au fauteuil, et l'effet des deux appareils sur les gencives doit être considéré comme comparable {{dispirito}}.

Plus largement, l'orthodontie n'est pas un traitement des gencives. Une revue de 2008 a comparé des personnes traitées et des personnes non traitées. Elle n'a trouvé aucune preuve fiable d'un bénéfice pour les gencives, et même de très petites pertes, de l'ordre de quelques centièmes à deux dixièmes de millimètre {{bollen}}. Ces études sont anciennes et de faible qualité, mais elles rappellent une règle simple : on n'aligne pas ses dents pour soigner ses gencives.

## Et si vos gencives sont déjà fragiles ?

C'est la question la plus délicate. En 2025, 23 experts ont cherché un accord. Ils soutiennent l'usage des aligneurs chez des patients dont les dents se sont déplacées à cause d'une maladie des gencives, pour des mouvements de bascule. En revanche, ils n'ont pas réussi à s'entendre sur la prise en charge de tous ces patients, et ils demandent de nouvelles recherches {{danto}}.

En clair : c'est possible dans certains cas, et jamais sans un bilan des gencives. Si les vôtres saignent, gonflent ou se retirent, dites-le dès le premier rendez-vous, avant même de parler d'alignement.

## Ce qui dépend de vous

La gouttière recouvre vos dents presque toute la journée. Ce que vous laissez dessous y reste. Ces gestes comptent donc plus que la marque de l'appareil.

- Brossez-vous les dents avant de remettre la gouttière. Si ce n'est pas possible au déjeuner, rincez-vous au moins la bouche et brossez dès que vous pouvez.
- Nettoyez aussi entre les dents, avec ce que votre dentiste vous conseille.
- Rincez la gouttière à l'eau tiède chaque fois que vous la retirez. Jamais à l'eau chaude.
- Gardez vos rendez-vous de contrôle, et vos détartrages si votre dentiste en prévoit.
- Signalez un saignement qui dure, une douleur ou une gencive qui semble remonter.

[Notre guide](/guide) montre comment mettre, retirer et nettoyer vos gouttières.

## Trois questions pour votre praticien

- Mes gencives sont-elles assez saines pour commencer maintenant ?
- Faut-il un détartrage ou un soin avant ?
- Qui surveillera mes gencives pendant le traitement, et à quel rythme ?

## Ce qu'il faut retenir

Les aligneurs rendent le brossage plus simple. La plaque semble un peu plus basse, au moins les premières semaines. Rien ne prouve, à ce jour, qu'ils protègent mieux vos gencives sur toute la durée d'un traitement.

La meilleure protection commence par un regard. Un praticien doit examiner vos gencives avant de toucher à l'alignement de vos dents, puis les surveiller pendant tout le traitement.

=> Trouver un praticien | /trouver-un-praticien
`,
      en: `
You often read that aligners protect your gums. The truth is more nuanced, and more useful to know. Here is what six scientific publications conclude, along with what they do not prove.

## Why plaque matters so much

Gingivitis is a gum inflamed by plaque, the layer of bacteria that sticks to teeth. The good news is that it can be reversed once its cause is removed. The less good news is that it may come before a loss of the tooth's support {{mariotti}}.

During orthodontic treatment, anything glued to the teeth makes brushing harder. Hence the logical question: does an appliance you can take out leave the gums in peace?

## What speaks for aligners

A 2018 review brought together nine studies. With aligners, plaque and gum inflammation were slightly lower than with braces. The authors go as far as saying that aligners might be recommended to patients who easily develop gingivitis. They add at once that the evidence is not solid and that better studies are needed {{jiang}}.

A 2021 review sorted through 21 studies. In adults, plaque is indeed lower with aligners during the first six to twelve weeks, by a little over half a point on the scale used. But for inflammation itself, it sees no difference. And it rates its evidence as low or very low {{oikonomou}}.

So we can speak of an advantage for brushing, especially at the start. That is already something.

## What calls for caution

In 2023, researchers read four of these reviews together. They find the same slight tendency in favour of aligners. Yet their conclusion is sober: these gaps would be negligible in the dental chair, and the effect of both appliances on gums should be considered comparable {{dispirito}}.

More broadly, orthodontics is not a gum treatment. A 2008 review compared treated people with untreated people. It found no reliable evidence of a benefit for the gums, and even very small losses, from a few hundredths to about two tenths of a millimetre {{bollen}}. These studies are old and of low quality, but they bring back a simple rule: you do not straighten your teeth to treat your gums.

## What if your gums are already fragile?

This is the most delicate question. In 2025, 23 experts looked for agreement. They support using aligners in patients whose teeth have shifted because of gum disease, for tipping movements. They could not agree, however, on how to manage all of these patients, and they ask for further research {{danto}}.

In plain words: it is possible in some cases, and never without a gum assessment. If yours bleed, swell or recede, say so at the first appointment, before you even talk about alignment.

## What depends on you

The aligner covers your teeth almost all day. Whatever you leave underneath stays there. So these habits matter more than the brand of the appliance.

- Brush before you put the aligner back in. If that is not possible at lunch, at least rinse your mouth and brush as soon as you can.
- Clean between your teeth too, with whatever your dentist recommends.
- Rinse the aligner in lukewarm water each time you take it out. Never in hot water.
- Keep your check-up appointments, and your cleanings if your dentist plans them.
- Report bleeding that goes on, pain, or a gum that seems to be receding.

[Our guide](/en/guide) shows how to put in, take out and clean your aligners.

## Three questions for your practitioner

- Are my gums healthy enough to start now?
- Do I need a cleaning or some dental care first?
- Who will check my gums during treatment, and how often?

## What to remember

Aligners make brushing simpler. Plaque seems slightly lower, at least for the first weeks. Nothing proves, to this day, that they protect your gums better over a whole treatment.

The best protection starts with a look. A practitioner needs to examine your gums before touching the alignment of your teeth, then keep an eye on them throughout treatment.

=> Find a practitioner | /en/find-a-practitioner
`,
    },
  },
];
