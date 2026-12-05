import {inject} from './assets/vercel-analytics.js';

// Analytics is enabled only on this project's published Vercel domains.
export function startAnalytics(pageLocation=window.location){
 const host=pageLocation?.hostname||'';
 if(pageLocation?.protocol!=='https:'||!(host==='is351-vercel.vercel.app'||host.endsWith('-fares-32a5.vercel.app')))return false;
 inject({mode:'production',debug:false});
 return true;
}
if(typeof window!=='undefined')startAnalytics();
