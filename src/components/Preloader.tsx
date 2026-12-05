/**
 * Full-screen loader shown from the first paint until the page is ready.
 *
 * It is plain HTML + an inline script (no React), so it appears before any
 * JavaScript bundle loads and works even if one fails. It lifts when:
 *  - the page has finished loading, and
 *  - on the home page, the 3D hero has drawn its first frame (or reported it won't run);
 * and never later than 3 seconds after the visit started, whatever happens.
 * A CSS animation removes it at ~3.4s even if the script never runs.
 *
 * Rendered once by the root layout, so client-side navigation never shows it again.
 * Admin, client portal and document pages hide it at once.
 */

const MAX_MS = 3000;

const SCRIPT = `(function(){
var el=document.getElementById('preloader');if(!el)return;
var p=location.pathname;
if(/^\\/(admin|portal|d)(\\/|$)/.test(p)){el.style.display='none';return;}
var done=false,loaded=document.readyState==='complete',needCube=p==='/',cube=!!window.__cubeReady;
function hide(){if(done)return;done=true;window.__preloaderDone=true;el.classList.add('pl-done');
setTimeout(function(){el.style.display='none';},450);
try{window.dispatchEvent(new Event('preloader-done'));}catch(e){}}
function check(){if(loaded&&(!needCube||cube))hide();}
window.addEventListener('load',function(){loaded=true;check();});
window.addEventListener('cube-ready',function(){cube=true;check();});
var left=${MAX_MS}-(window.performance&&performance.now?performance.now():0);
setTimeout(hide,left>0?left:0);
check();
})();`;

const CSS = `
#preloader{position:fixed;inset:0;z-index:9998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;
background:#030712;transition:opacity .4s ease,visibility .4s ease;animation:pl-auto .4s ease 3.4s forwards}
#preloader.pl-done{opacity:0;visibility:hidden;pointer-events:none}
#preloader .pl-logo{width:64px;height:64px;border-radius:16px;animation:pl-pulse 1.4s ease-in-out infinite}
#preloader .pl-bar{width:160px;height:3px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}
#preloader .pl-bar span{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#00f5ff,#bf00ff);
animation:pl-fill 2.6s cubic-bezier(.2,.7,.3,1) forwards}
#preloader.pl-done .pl-bar span{width:100%;animation:none;transition:width .2s ease}
@keyframes pl-fill{to{width:92%}}
@keyframes pl-pulse{50%{transform:scale(.94);opacity:.8}}
@keyframes pl-auto{to{opacity:0;visibility:hidden;pointer-events:none}}
html.light #preloader{background:#f8fafc}
html.light #preloader .pl-bar{background:rgba(15,23,42,.08)}
@media (prefers-reduced-motion:reduce){#preloader .pl-logo{animation:none}}
`;

export default function Preloader() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <noscript>
        <style>{"#preloader{display:none!important}"}</style>
      </noscript>
      <div id="preloader" aria-hidden="true" suppressHydrationWarning>
        {/* eslint-disable-next-line @next/next/no-img-element -- must paint before any JS */}
        <img className="pl-logo" src="/icon-192.png" width={64} height={64} alt="" fetchPriority="high" />
        <div className="pl-bar">
          <span />
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
