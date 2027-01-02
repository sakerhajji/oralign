import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * THE button of the public site. One height (48 px), one type size
 * (16 px, medium), one shape; only the ground changes:
 *   - "sun"   the page's main action, yellow;
 *   - "line"  the second one, a thin line in the colour of the text
 *             around it, so it reads on light and on dark alike.
 * Never restyle it at the call site: a second size or a third colour is
 * how the site ended up with eighteen kinds of buttons. A quieter action
 * is a sentence with a line under it (QUIET_* in editorial.tsx).
 */
export type ScButtonTone = "sun" | "line";

/**
 * How wide: "phone" fills the width on phones and has one common width
 * from there up; "full" always fills; "fit" hugs its words (header).
 */
export type ScButtonWidth = "phone" | "full" | "fit";

const BASE =
  "sc-lift inline-flex min-h-12 cursor-pointer items-center justify-center gap-2.5 px-6 py-2.5 text-center text-[1rem] font-medium leading-snug no-underline disabled:cursor-not-allowed disabled:opacity-60 " +
  // An ink ring on a light halo: seen on both grounds.
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)] focus-visible:shadow-[0_0_0_6px_var(--sc-white)]";

const TONES: Record<ScButtonTone, string> = {
  sun: "bg-[var(--sc-sun)] text-[var(--sc-black)] hover:bg-[var(--sc-sun-2)]",
  line: "border border-current/45 bg-transparent text-inherit hover:border-current",
};

const WIDTHS: Record<ScButtonWidth, string> = {
  phone: "w-full sm:w-auto sm:min-w-[15rem]",
  full: "w-full",
  fit: "whitespace-nowrap",
};

/** The same look for a bare element (a file the phone opens, for instance). */
export function scButtonClass(tone: ScButtonTone = "sun", width: ScButtonWidth = "phone", className = "") {
  return `${BASE} ${TONES[tone]} ${WIDTHS[width]} ${className}`;
}

type Look = {
  tone?: ScButtonTone;
  width?: ScButtonWidth;
  /** Placement only (margins, order, visibility). */
  className?: string;
  children: ReactNode;
};

type LinkButton = Look & { href: string; newTab?: boolean; onClick?: () => void };
type ActionButton = Look & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Look>;

export function ScButton(props: LinkButton | ActionButton) {
  const { tone = "sun", width = "phone", className = "", children } = props;
  const look = scButtonClass(tone, width, className);

  if (props.href === undefined) {
    const { tone: _t, width: _w, className: _c, children: _k, href: _h, type = "button", ...rest } = props;
    void [_t, _w, _c, _k, _h];
    return (
      <button type={type} className={look} {...rest}>
        {children}
      </button>
    );
  }

  const { href, newTab, onClick } = props;
  // Pages go through the router; phone numbers, files and other sites do not.
  if (href.startsWith("/") || href.startsWith("#")) {
    return (
      <Link href={href} onClick={onClick} className={look}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      onClick={onClick}
      className={look}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}
