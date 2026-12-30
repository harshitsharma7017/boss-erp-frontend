import type { Plugin } from 'vite';
import { PHOTO_SIZES } from '../src/pages/member/feed/photoSizes.ts';

/**
 * Build only: a small inline script in index.html that starts the requests a cold open needs while the
 * app's own JavaScript is still downloading. Each preload has the URL and credentials mode of the app's
 * own fetch, so the fetch takes it over instead of asking again.
 *
 * - `/auth/me` on every page (the app always asks).
 * - On `/member/feed` also the feed replies and the FeedPage chunk. The replies only with a CSRF cookie
 *   (set at sign-in, cleared at sign-out): a signed-out visitor would get 401s the app never asks for.
 * - `/feed` itself is fetched, not preloaded, so that the first photo can start as soon as it replies,
 *   long before the app runs. The reply is handed to `api()` (lib/api.ts) through `__early`; a failed
 *   one, or one nobody took within 10 s, is dropped and the app asks for itself.
 * - Nothing when a gym is chosen (owner, lib/gymChoice.ts): a preload cannot send that header, and the
 *   fetch would be handed the reply for the wrong gym.
 */
export function preloadScript(api: string, scripts: string[], styles: string[]): string {
  return `(function(){try{
if(localStorage.getItem('boss.gym'))return;
var add=function(rel,href,as){var l=document.createElement('link');l.rel=rel;if(as)l.as=as;l.crossOrigin=as==='fetch'?'use-credentials':'';l.href=href;document.head.appendChild(l)};
var get=function(path){add('preload',${JSON.stringify(api)}+path,'fetch')};
get('/auth/me');
if(location.pathname!=='/member/feed')return;
${JSON.stringify(scripts)}.forEach(function(h){add('modulepreload',h)});
${JSON.stringify(styles)}.forEach(function(h){add('preload',h,'style')});
if(!/(^|; )csrf=/.test(document.cookie))return;
get('/feed/me');
get('/stories');
if(new URLSearchParams(location.search).get('tag'))return;
var feed=fetch(${JSON.stringify(api)}+'/feed',{credentials:'include',headers:{Accept:'application/json'}}).then(function(r){return r.ok?r:null},function(){return null});
var early=window.__early={'/feed':feed};
setTimeout(function(){delete early['/feed']},10000);
feed.then(function(r){return r&&r.clone().json()}).then(function(d){
var v=d&&d.posts[0]&&d.posts[0].media[0]&&d.posts[0].media[0].variants;
if(!v)return;
var c=navigator.connection,l=document.createElement('link');
l.rel='preload';l.as='image';l.fetchPriority='high';
l.imageSizes=${JSON.stringify(PHOTO_SIZES)};
if(!(c&&(c.saveData||/^(slow-2g|2g|3g)$/.test(c.effectiveType))))l.imageSrcset=v.medium.url+' '+v.medium.width+'w, '+v.full.url+' '+v.full.width+'w';
l.href=v.medium.url;document.head.appendChild(l)}).catch(function(){});
}catch(e){}})();`.replaceAll('\n', '');
}

interface Chunk {
  type: string;
  fileName: string;
  isEntry?: boolean;
  moduleIds?: string[];
  imports?: string[];
  viteMetadata?: { importedCss: Set<string> };
}

/** The FeedPage chunk, what it statically imports (bar the entry, already loading) and their CSS. */
export function feedFiles(bundle: Record<string, Chunk>) {
  const feed = Object.values(bundle).find((c) =>
    c.moduleIds?.some((id) => id.endsWith('/pages/member/feed/FeedPage.tsx')),
  );
  if (!feed) throw new Error('preload plugin: the FeedPage chunk was not found');
  const scripts = new Set<string>();
  const styles = new Set<string>();
  const walk = (c: Chunk | undefined) => {
    if (!c || c.isEntry || scripts.has(`/${c.fileName}`)) return;
    scripts.add(`/${c.fileName}`);
    for (const css of c.viteMetadata?.importedCss ?? []) styles.add(`/${css}`);
    for (const name of c.imports ?? []) walk(bundle[name]);
  };
  walk(feed);
  return { scripts: [...scripts], styles: [...styles] };
}

/** Left out of the native apps, and when the API is on another origin (VITE_API_BASE_URL is a full URL). */
export function preloadPlugin(native: boolean): Plugin {
  let api: string | null = null;
  return {
    name: 'boss-preload',
    apply: 'build',
    configResolved(config) {
      const base = String(config.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');
      api = !native && /^\/(?!\/)/.test(base) ? base : null;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (api === null || !ctx.bundle) return html;
        const { scripts, styles } = feedFiles(ctx.bundle as unknown as Record<string, Chunk>);
        // Right after the charset: ahead of the stylesheet, which would hold the script back.
        return html.replace(
          /<meta charset="UTF-8" \/>/,
          (meta) => `${meta}\n    <script>${preloadScript(api!, scripts, styles)}</script>`,
        );
      },
    },
  };
}
