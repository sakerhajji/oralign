/**
 * The app sidebar inside the phone drawer.
 *
 * Below md the sidebar primitive (components/ui/sidebar.tsx) renders as a
 * Sheet marked `data-mobile="true"`; its width comes from app/globals.css
 * (« App sidebar, phone drawer »). Every class here is keyed on that mark
 * with `in-data-[mobile=true]:` (an ancestor selector, no :has()), so it
 * never matches the desktop rail: the rail, its clip reveal and its 32 px
 * rows keep their exact geometry.
 */

/**
 * A menu row on a phone: 44 px at least (the primitive's h-8 is 32 px) and
 * as tall as its label once it wraps. `items-start` with 12 px of padding:
 * one line sits centred in the 44 px, and on two lines the icon and the
 * badge stay level with the first one.
 */
export const DRAWER_ROW =
  "in-data-[mobile=true]:h-auto in-data-[mobile=true]:min-h-11 in-data-[mobile=true]:items-start in-data-[mobile=true]:py-3"

/**
 * The « New order » call to action on a phone: 44 px at least (h-10 is
 * 40 px), taller only if its label wraps.
 */
export const DRAWER_CTA =
  "in-data-[mobile=true]:h-auto in-data-[mobile=true]:min-h-11 in-data-[mobile=true]:py-2"

/**
 * A label on a phone: wraps onto a second line instead of ending in « … ».
 * `!` because the primitive truncates its button's last span through a
 * more specific selector (`[&>span:last-child]:truncate`); `anywhere` only
 * for a single word wider than the row.
 */
export const DRAWER_LABEL =
  "in-data-[mobile=true]:whitespace-normal! in-data-[mobile=true]:[overflow-wrap:anywhere]"
