import {existsSync} from 'node:fs';
for(const f of ['public/index.html','public/app.js','public/styles.css','server/index.js','server/db.js','server/ml.js'])if(!existsSync(f))throw Error('Missing '+f);
console.log('SmartDorm: frontend and server files ready.');
