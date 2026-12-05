/**
 * Light / dark theme.
 *
 * The visitor's choice is kept in localStorage ("theme"). Without a choice the
 * site follows the device setting (prefers-color-scheme) and keeps following it
 * if it changes. The script runs in <head> before the first paint, so the page
 * never flashes in the wrong theme.
 */
export const THEME_SCRIPT = `(function(){
var d=document.documentElement,m=window.matchMedia&&matchMedia('(prefers-color-scheme: light)');
function stored(){try{var s=localStorage.getItem('theme');return s==='light'||s==='dark'?s:null;}catch(e){return null;}}
function apply(t){d.classList.toggle('light',t==='light');d.classList.toggle('dark',t!=='light');d.style.colorScheme=t;
var c=t==='light'?'#f8fafc':'#030712',ms=document.querySelectorAll('meta[name="theme-color"]');
for(var i=0;i<ms.length;i++){ms[i].setAttribute('content',c);ms[i].removeAttribute('media');}
try{window.dispatchEvent(new CustomEvent('themechange',{detail:t}));}catch(e){}}
window.__setTheme=function(t){var sys=m&&m.matches?'light':'dark';
try{if(t===sys)localStorage.removeItem('theme');else localStorage.setItem('theme',t);}catch(e){}apply(t);};
apply(stored()||(m&&m.matches?'light':'dark'));
if(m){var on=function(e){if(!stored())apply(e.matches?'light':'dark');};
if(m.addEventListener)m.addEventListener('change',on);else if(m.addListener)m.addListener(on);}
document.addEventListener('DOMContentLoaded',function(){apply(d.classList.contains('light')?'light':'dark');});
})();`;
