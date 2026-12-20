import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
for(const f of ['public/index.html','public/app.js','public/i18n.js','public/styles.css','public/map.js','public/guide.js','server/assistant.js','server/index.js','server/db.js','server/catalog.js','server/ml.js'])if(!existsSync(f))throw Error('Missing '+f);
// Render's existing static service publishes dist; keep that URL usable while
// all authenticated traffic and API calls stay on the same backend origin.
mkdirSync('dist',{recursive:true});
const target='https://smartdorm-backend-trzy.onrender.com/';
writeFileSync('dist/index.html',`<!doctype html><html lang="kk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${target}"><title>SmartDorm · Жаңа нұсқа</title><style>body{font-family:system-ui,sans-serif;min-height:100vh;margin:0;display:grid;place-items:center;background:#f4f7f3;color:#19312d}main{max-width:420px;text-align:center;padding:28px}h1{color:#176e53}a{display:inline-block;background:#176e53;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700}</style></head><body><main><h1>SmartDorm</h1><p>Жаңа жүйеге бағыттап жатырмыз.</p><a href="${target}">SmartDorm-ды ашу</a></main></body></html>`);
console.log('SmartDorm: full-stack server ready; dist forwards the existing static URL to the backend.');

