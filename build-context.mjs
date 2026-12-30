import {writeFileSync} from 'node:fs';
// CONTEXT is available during Netlify builds. Bundle only the boolean.
writeFileSync('lib/production.mjs', 'export const production = ' + (process.env.CONTEXT === 'production') + ';\n');