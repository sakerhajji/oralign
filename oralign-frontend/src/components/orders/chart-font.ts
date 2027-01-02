import localFont from 'next/font/local';

/*
 * Jost for the numbers and the arch names of the odontogram: the order
 * sheet's typeface, so the chart reads the same on screen and on paper.
 * Self-hosted, see src/fonts/README.md for the loader's rules (the const's
 * name is the family's name). Not preloaded: until the file (27 KB) is
 * there, next/font's stand-in, scaled to the same widths, holds its place.
 */
const jost = localFont({
  src: [
    { path: '../../fonts/jost-latin.woff2', weight: '600', style: 'normal' },
    { path: '../../fonts/jost-latin.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--odo-font',
  display: 'swap',
  preload: false,
});

/** Class name that defines --odo-font. */
export const chartFontClass = jost.variable;
