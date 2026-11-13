import fs from 'fs';
const dir = new URL('./src/', import.meta.url).pathname;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const js = files.map(f => `// ==== ${f} ====\n` + fs.readFileSync(dir + f, 'utf8')).join('\n');
const tpl = fs.readFileSync(dir + 'index.tpl.html', 'utf8');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', tpl.replace('/*__JS__*/', () => js));
console.log('built', (js.length / 1024).toFixed(1) + ' KB', files.join(' '));
