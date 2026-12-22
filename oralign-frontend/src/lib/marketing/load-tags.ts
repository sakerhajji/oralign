import type { MarketingEvent } from './events';
import type { MarketingTags } from './providers';

export type { MarketingTags };

/**
 * Each vendor's official base snippet, with the ID dropped in as a JSON
 * string literal (the pattern check already rules out quotes and angle
 * brackets; JSON.stringify is the second lock). The page view of the
 * first load is part of each snippet; later client-side navigations go
 * through trackPageView below.
 */
export function tagSnippets(tags: MarketingTags): string[] {
  const q = (id: string) => JSON.stringify(id);
  const out: string[] = [];

  if (tags.googleTagManager) {
    out.push(
      `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${q(tags.googleTagManager)});`,
    );
  }

  // Google Analytics 4 and Google Ads share gtag.js: one loader, one
  // config line each. Consent is granted here because the tags only load
  // once the visitor accepted (or the admin turned the banner off).
  const gtagIds = [tags.googleAnalytics, tags.googleAds].filter((id): id is string => !!id);
  if (gtagIds.length > 0) {
    out.push(
      `(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(${q(gtagIds[0])});document.head.appendChild(s);})();` +
        `window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};` +
        `gtag('consent','default',{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});` +
        `gtag('js',new Date());` +
        gtagIds.map((id) => `gtag('config',${q(id)});`).join(''),
    );
  }

  if (tags.metaPixel) {
    out.push(
      `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');` +
        `fbq('init',${q(tags.metaPixel)});fbq('track','PageView');`,
    );
  }

  if (tags.tiktokPixel) {
    out.push(
      `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=d.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=d.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};` +
        `ttq.load(${q(tags.tiktokPixel)});ttq.page();}(window,document,'ttq');`,
    );
  }

  // OpenAI (ChatGPT ads) measurement pixel, developers.openai.com/ads.
  if (tags.openaiPixel) {
    out.push(
      `(function(w,d,s,u){if(w.oaiq)return;var q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;var e=d.createElement(s);e.async=true;e.src=u;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(e,f)})(window,document,'script','https://bzrcdn.openai.com/sdk/oaiq.min.js');` +
        `oaiq('init',{pixelId:${q(tags.openaiPixel)}});` +
        `oaiq('measure','page_viewed',{type:'contents',contents:[{id:location.pathname,name:document.title,content_type:'page'}]});`,
    );
  }

  if (tags.linkedinInsight) {
    out.push(
      `window._linkedin_partner_id=${q(tags.linkedinInsight)};window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];window._linkedin_data_partner_ids.push(window._linkedin_partner_id);` +
        `(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}var s=document.getElementsByTagName('script')[0];var b=document.createElement('script');b.type='text/javascript';b.async=true;b.src='https://snap.licdn.com/li.lms-analytics/insight.min.js';s.parentNode.insertBefore(b,s);})(window.lintrk);`,
    );
  }

  if (tags.microsoftAds) {
    out.push(
      `(function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:${q(tags.microsoftAds)}};o.q=w[u],w[u]=new UET(o),w[u].push('pageLoad')},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=='loaded'&&s!=='complete'||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,'script','https://bat.bing.com/bat.js','uetq');`,
    );
  }

  if (tags.microsoftClarity) {
    out.push(
      `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script',${q(tags.microsoftClarity)});`,
    );
  }

  if (tags.snapchatPixel) {
    out.push(
      `(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,'https://sc-static.net/scevent.min.js');` +
        `snaptr('init',${q(tags.snapchatPixel)},{});snaptr('track','PAGE_VIEW');`,
    );
  }

  if (tags.pinterestTag) {
    out.push(
      `!function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};var n=window.pintrk;n.queue=[],n.version='3.0';var t=document.createElement('script');t.async=!0,t.src=e;var r=document.getElementsByTagName('script')[0];r.parentNode.insertBefore(t,r)}}('https://s.pinimg.com/ct/core.js');` +
        `pintrk('load',${q(tags.pinterestTag)});pintrk('page');`,
    );
  }

  if (tags.xPixel) {
    out.push(
      `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');` +
        `twq('config',${q(tags.xPixel)});`,
    );
  }

  if (tags.hotjar) {
    out.push(
      `(function(h,o,t,j,a,r){h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};h._hjSettings={hjid:${Number(tags.hotjar)},hjsv:6};a=o.getElementsByTagName('head')[0];r=o.createElement('script');r.async=1;r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;a.appendChild(r);})(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');`,
    );
  }

  if (tags.cloudflareAnalytics) {
    out.push(
      `(function(){var s=document.createElement('script');s.defer=true;s.src='https://static.cloudflareinsights.com/beacon.min.js';s.setAttribute('data-cf-beacon',JSON.stringify({token:${q(tags.cloudflareAnalytics)},spa:true}));document.head.appendChild(s);})();`,
    );
  }

  return out;
}

/** Runs the snippets once per page load (inline <script> elements in <head>). */
export function injectTags(tags: MarketingTags): boolean {
  const snippets = tagSnippets(tags);
  for (const code of snippets) {
    const script = document.createElement('script');
    script.dataset.oralignMarketing = '';
    script.text = code;
    document.head.appendChild(script);
  }
  return snippets.length > 0;
}

type Queue = (...args: unknown[]) => void;

/**
 * A client-side navigation between public pages: the vendors whose
 * snippet does not follow the History API by itself get a page view.
 * (GA4's enhanced measurement, LinkedIn, Clarity, Hotjar and the
 * Cloudflare beacon in SPA mode follow it on their own.)
 */
export function trackPageView(tags: MarketingTags): void {
  const w = window as unknown as Record<string, Queue | unknown[] | undefined>;
  const call = (name: string, ...args: unknown[]) => {
    const fn = w[name];
    if (typeof fn === 'function') fn(...args);
  };
  if (tags.googleTagManager && Array.isArray(w.dataLayer)) {
    w.dataLayer.push({ event: 'oralign.page_view', page_path: location.pathname });
  }
  if (tags.metaPixel) call('fbq', 'track', 'PageView');
  if (tags.tiktokPixel) {
    const ttq = w.ttq as { page?: () => void } | undefined;
    ttq?.page?.();
  }
  if (tags.openaiPixel) {
    call('oaiq', 'measure', 'page_viewed', {
      type: 'contents',
      contents: [{ id: location.pathname, name: document.title, content_type: 'page' }],
    });
  }
  if (tags.snapchatPixel) call('snaptr', 'track', 'PAGE_VIEW');
  if (tags.pinterestTag) call('pintrk', 'page');
  if (tags.microsoftAds) {
    const uetq = w.uetq as { push?: (...args: unknown[]) => void } | undefined;
    uetq?.push?.('event', 'page_view', { page_path: location.pathname });
  }
}

const META_STANDARD: Partial<Record<MarketingEvent, string>> = {
  find_practitioner: 'FindLocation',
  whatsapp_click: 'Contact',
  call_click: 'Contact',
  booking_sent: 'Schedule',
};

const TIKTOK_STANDARD: Record<MarketingEvent, string> = {
  find_practitioner: 'ClickButton',
  signup_click: 'ClickButton',
  whatsapp_click: 'Contact',
  call_click: 'Contact',
  booking_sent: 'SubmitForm',
};

/**
 * One intent event (events.ts), sent by name only. Vendors that need an
 * event created in their own console first (LinkedIn, X, Snapchat,
 * OpenAI) can read it from Google Tag Manager's dataLayer.
 */
export function trackEvent(tags: MarketingTags, event: MarketingEvent): void {
  const w = window as unknown as Record<string, Queue | unknown[] | undefined>;
  const call = (name: string, ...args: unknown[]) => {
    const fn = w[name];
    if (typeof fn === 'function') fn(...args);
  };
  if (tags.googleTagManager && Array.isArray(w.dataLayer)) {
    w.dataLayer.push({ event: `oralign.${event}` });
  }
  if (tags.googleAnalytics || tags.googleAds) call('gtag', 'event', event, { transport_type: 'beacon' });
  if (tags.metaPixel) {
    const standard = META_STANDARD[event];
    if (standard) call('fbq', 'track', standard);
    else call('fbq', 'trackCustom', 'SignupClick');
  }
  if (tags.tiktokPixel) {
    const ttq = w.ttq as { track?: (name: string) => void } | undefined;
    ttq?.track?.(TIKTOK_STANDARD[event]);
  }
  if (tags.microsoftAds) {
    const uetq = w.uetq as { push?: (...args: unknown[]) => void } | undefined;
    uetq?.push?.('event', event, {});
  }
  if (tags.microsoftClarity) call('clarity', 'event', event);
  if (tags.hotjar) call('hj', 'event', event);
  if (tags.pinterestTag && event === 'booking_sent') call('pintrk', 'track', 'lead');
}
