import Image from "next/image";
import type { ReactNode } from "react";
import { Reveal, revealDelay } from "./reveal";
import { RevealWords } from "./split-words";

/**
 * A product photo that melts into the section's black, with one sentence
 * and one action: the closing beat of a chapter.
 *
 * Phones: the photo keeps its own shape on top and fades into the text
 * under it (a landscape product shot cropped to a portrait screen would
 * lose the product). Desktop: the words stand on the black, the product
 * beside them; nothing is ever written over it.
 */
export function DarkPhotoSection({
  id,
  image,
  title,
  text,
  children,
}: {
  id: string;
  image: { src: string; alt: string };
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-cta-rest
      data-section-tone="dark"
      aria-labelledby={`${id}-title`}
      className="sc-open relative isolate overflow-clip bg-[#0f0f0f] text-[var(--sc-white)] lg:flex lg:min-h-[calc(100svh-5rem)] lg:items-center"
    >
      <div className="sc-pan relative aspect-[5/4] w-full overflow-clip [mask-image:linear-gradient(180deg,#000_68%,transparent)] sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:end-0 lg:aspect-auto lg:w-[72%] lg:[mask-image:linear-gradient(90deg,transparent_6%,#000_46%)] lg:rtl:[mask-image:linear-gradient(270deg,transparent_6%,#000_46%)]">
        <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 72vw, 100vw" quality={85} className="object-cover object-center" />
      </div>
      <Reveal
        variant="group"
        className="relative mx-auto w-full max-w-[1400px] px-5 pb-20 pt-4 text-center sm:px-10 sm:pb-24 lg:px-12 lg:py-20 lg:text-start"
      >
        <div className="mx-auto max-w-[640px] lg:mx-0 lg:max-w-[min(32rem,38vw)]">
          <RevealWords
            id={`${id}-title`}
            className="sc-serif text-balance text-[clamp(2rem,3.8vw,3.4rem)] leading-[1.16]"
            text={title}
          />
          {text ? (
            <p
              className="sc-fade mx-auto mt-5 max-w-[34rem] text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.78)] sm:text-[1.125rem] lg:mx-0"
              style={revealDelay(300)}
            >
              {text}
            </p>
          ) : null}
          <div
            className="sc-fade mt-9 flex flex-col flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:flex-row lg:justify-start"
            style={revealDelay(420)}
          >
            {children}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
