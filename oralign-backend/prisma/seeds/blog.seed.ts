/**
 * Seed the first patient articles of the public blog (blog-articles.ts).
 *
 * They arrive as DRAFTS, without an author: a practitioner reads the
 * medical text first, then the admin publishes each article from the CMS
 * (Dashboard → Blog). Nothing here ever publishes.
 *
 * Idempotent, by slug: an article that exists — edited, published,
 * archived or even in the trash — is left exactly as it is. Covers are
 * copied from assets/blog into uploads/blog and registered as ordinary
 * BlogImage rows; the media job makes their smaller sizes at the next
 * start of the API, and the original is served until then.
 *
 * It runs with the other seeds (run-seeds.ts). On a server, run it ALONE:
 * run-seeds also touches the packs.
 *   docker exec oralign-backend node dist/prisma/seeds/blog.seed.js
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import {
  BLOG_ARTICLES,
  CLOSING_NOTE,
  REFERENCES,
  type ArticleLang,
  type SeedArticle,
} from './blog-articles';

type Block =
  | { id: string; type: 'heading'; level: 2 | 3; content: string }
  | { id: string; type: 'paragraph'; content: string }
  | { id: string; type: 'cta'; label: string; url: string };

const LANGS: ArticleLang[] = ['fr', 'en'];
const REFERENCES_TITLE = { fr: 'Références', en: 'References' } as const;
const WORDS_PER_MINUTE = 200; // the same rule as blog.service.ts

/** Curly quotes, and the spaces French never lets a line break at. */
function typeset(text: string, lang: ArticleLang): string {
  const curly = text.replace(/'/g, '’').replace(/"([^"\n]*)"/g, '“$1”');
  if (lang === 'en') return curly;
  return curly
    .replace(/ ([?!:;»])/g, '\u00a0$1')
    .replace(/« /g, '«\u00a0')
    .replace(/(\d) (?=\d{3}\b|%|heures|mois|jours)/g, '$1\u00a0');
}

/** The article's plain text → the blocks the CMS edits. */
export function toBlocks(article: SeedArticle, lang: ArticleLang): Block[] {
  const cited: string[] = [];
  const numbered = article.body[lang].replace(
    / *\{\{([^}]+)\}\}/g,
    (_all, keys: string) => {
      const numbers = keys.split(',').map((raw) => {
        const key = raw.trim();
        if (!REFERENCES[key]) {
          throw new Error(`${article.slug}: unknown reference "${key}"`);
        }
        if (!cited.includes(key)) cited.push(key);
        return cited.indexOf(key) + 1;
      });
      return ` [${numbers.join(', ')}]`;
    },
  );

  const blocks: Block[] = [];
  const id = () => `${lang}-${blocks.length + 1}`;
  for (const chunk of numbered.trim().split(/\n{2,}/)) {
    const heading = /^(##|###) (.+)$/.exec(chunk);
    const cta = /^=> (.+) \| (\S+)$/.exec(chunk);
    if (heading) {
      blocks.push({
        id: id(),
        type: 'heading',
        level: heading[1] === '##' ? 2 : 3,
        content: typeset(heading[2], lang),
      });
    } else if (cta) {
      blocks.push({ id: id(), type: 'cta', label: cta[1], url: cta[2] });
    } else {
      blocks.push({
        id: id(),
        type: 'paragraph',
        content: typeset(chunk, lang),
      });
    }
  }

  blocks.push({
    id: id(),
    type: 'heading',
    level: 2,
    content: REFERENCES_TITLE[lang],
  });
  blocks.push({
    id: id(),
    type: 'paragraph',
    content: cited
      .map((key, i) => `[${i + 1}] ${REFERENCES[key][lang]}`)
      .join('\n'),
  });
  blocks.push({
    id: id(),
    type: 'paragraph',
    content: typeset(CLOSING_NOTE[lang], lang),
  });
  return blocks;
}

function readingTime(blocks: Block[]): number {
  const words = blocks
    .flatMap((b) => (b.type === 'cta' ? [] : b.content.trim().split(/\s+/)))
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

const both = (value: Record<ArticleLang, string>) => ({
  fr: typeset(value.fr, 'fr'),
  en: typeset(value.en, 'en'),
});

/** Put the cover on disk and in the image library; null if it cannot be. */
async function coverId(
  prisma: PrismaClient,
  cover: SeedArticle['cover'],
): Promise<string | null> {
  const generatedName = `article-${cover.file}`;
  const known = await prisma.blogImage.findFirst({ where: { generatedName } });
  if (known) return known.id;

  const source = join(process.cwd(), 'assets', 'blog', cover.file);
  const folder = join(process.cwd(), 'uploads', 'blog');
  try {
    mkdirSync(folder, { recursive: true });
    const target = join(folder, generatedName);
    if (!existsSync(target)) copyFileSync(source, target);
  } catch (err) {
    console.warn(
      `Cover ${cover.file} not copied (${(err as Error).message}): the article is created without one.`,
    );
    return null;
  }
  const row = await prisma.blogImage.create({
    data: {
      originalName: cover.file,
      generatedName,
      url: `/uploads/blog/${generatedName}`,
      mimeType: 'image/webp',
      sizeBytes: statSync(source).size,
      width: cover.width,
      height: cover.height,
      processingStatus: 'pending',
    },
  });
  return row.id;
}

export async function seedBlog(prisma: PrismaClient): Promise<void> {
  let created = 0;
  for (const article of BLOG_ARTICLES) {
    const existing = await prisma.blog.findUnique({
      where: { slug: article.slug },
      select: { id: true },
    });
    if (existing) continue;

    const content = {
      fr: toBlocks(article, 'fr'),
      en: toBlocks(article, 'en'),
    };
    await prisma.blog.create({
      data: {
        slug: article.slug,
        audience: 'patient',
        status: 'draft',
        category: article.category,
        title: both(article.title),
        excerpt: both(article.excerpt),
        content: content,
        coverImageId: await coverId(prisma, article.cover),
        coverImageAlt: both(article.cover.alt),
        seoTitle: both(article.seoTitle),
        seoDescription: both(article.seoDescription),
        seoKeywords: article.seoKeywords,
        readingTime: Object.fromEntries(
          LANGS.map((lang) => [lang, readingTime(content[lang])]),
        ),
      },
    });
    created += 1;
  }
  console.log(
    `Blog: ${created} draft article(s) created, ${BLOG_ARTICLES.length - created} already there and left untouched.`,
  );
}

// Allow invoking the seed directly.
if (require.main === module) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  seedBlog(prisma)
    .then(() => prisma.$disconnect().then(() => pool.end()))
    .catch((err) => {
      console.error(err);
      return prisma
        .$disconnect()
        .then(() => pool.end())
        .finally(() => process.exit(1));
    });
}
