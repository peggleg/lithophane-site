import {pageInfo, pageFeatures, pageById} from './pages.js';
export {pageInfo} from './pages.js';
export const title=pageInfo.lithophane.title;
export const description='Turn photos into 3D-printable lithophanes with free STL and 3MF downloads. Adjust crop, brightness and size privately in your browser. No uploads or account needed.';
export function siteOrigin(value){
 if(!value)return '';
 let u;try{u=new URL(value);}catch{throw Error('SITE_URL must be a valid HTTPS origin, such as https://your-domain.com/lithophane/.');}
 if(u.protocol!=='https:'||u.username||u.password||!/^\/[A-Za-z0-9_/-]*$/.test(u.pathname)||u.search||u.hash||u.port||u.hostname==='localhost'||!u.hostname.includes('.'))throw Error('SITE_URL must be a public HTTPS URL with a simple path and no port, credentials, query or fragment.');
 return u.origin+u.pathname.replace(/\/$/,'')+'/';
}
export function seoAssets(value,page='home'){
 const baseUrl=siteOrigin(value),info=pageInfo[page],data=pageById[page];
 if(!info||!data)throw Error('Unknown site page.');
 const features=pageFeatures[page];
 if(!features)throw Error('Missing page features.');
 const url=baseUrl?baseUrl+info.path:'';
 const browserRequirements=data.wasm?'JavaScript, WebAssembly and Web Workers required':data.workers?'JavaScript and Web Workers required':'JavaScript required';
 const schema=JSON.stringify({'@context':'https://schema.org','@type':'WebApplication',name:page==='home'?'Design Studio':info.title,description:info.description,applicationCategory:'DesignApplication',operatingSystem:'Any modern browser',browserRequirements,isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'GBP'},...(url?{url}:{}),featureList:features});
 // These are cooperative crawler preferences, not access controls.
 const bots=['GPTBot','ClaudeBot','CCBot','Google-Extended','Bytespider','Amazonbot'];
 const robots=url?`# Search indexing allowed. Selected AI training crawlers are asked not to crawl.\nUser-agent: *\nAllow: /\n\n${bots.map(bot=>`User-agent: ${bot}\nDisallow: ${new URL(baseUrl).pathname}\n`).join('\n')}\nSitemap: ${baseUrl}sitemap.xml\n`:'# Preview build: configure SITE_URL for the production deployment.\nUser-agent: *\nDisallow: /\n';
 const sitemap=baseUrl?`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.values(pageInfo).map(p=>`<url><loc>${baseUrl+p.path}</loc></url>`).join('')}</urlset>\n`:'';
 return {url,baseUrl,info,schema,robots,sitemap};
}
export function seoHead(a){
 const {title,description}=a.info;
 const tag=(name,content)=>({tag:'meta',attrs:{name,content},injectTo:'head'});
 const og=(property,content)=>({tag:'meta',attrs:{property,content},injectTo:'head'});
 const tags=[tag('description',description),tag('robots',a.url?'index, follow, max-image-preview:large':'noindex, nofollow'),tag('theme-color','#f7f6f2'),og('og:type','website'),og('og:locale','en_GB'),og('og:site_name','Design Studio'),og('og:title',title),og('og:description',description),tag('twitter:card','summary_large_image'),tag('twitter:title',title),tag('twitter:description',description),{tag:'link',attrs:{rel:'icon',type:'image/svg+xml',href:(a.url?new URL(a.baseUrl).pathname:'/')+'favicon.svg'},injectTo:'head'},{tag:'script',attrs:{type:'application/ld+json'},children:a.schema,injectTo:'head'}];
 if(a.url)tags.push({tag:'link',attrs:{rel:'canonical',href:a.url},injectTo:'head'},og('og:url',a.url),og('og:image',a.baseUrl+'social-card.png'),og('og:image:width','1200'),og('og:image:height','630'),og('og:image:alt','Design Studio — useful things, made your way.'),tag('twitter:image',a.baseUrl+'social-card.png'),tag('twitter:image:alt','Design Studio. Resizable projects for your home, workspace and hobbies. Free STL and 3MF downloads.'));
 return tags;
}
