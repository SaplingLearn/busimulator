// The listening page as one file that opens anywhere: node tools/sound/page_one.mjs <page dir> <out.html>
import fs from 'node:fs';
const [dir, to] = process.argv.slice(2), read = (f) => fs.readFileSync(`${dir}/${f}`), all = {};
const T = { mp3: 'audio/mpeg', webp: 'image/webp', json: 'application/json' }; for (const d of ['horns', 'cars', 'rec']) if (fs.existsSync(`${dir}/${d}`)) for (const f of fs.readdirSync(`${dir}/${d}`)) all[`${d}/${f}`] = `data:${T[f.split('.').pop()]};base64,${read(`${d}/${f}`).toString('base64')}`;
let s = String(read('index.html')); const put = (a, b) => { if (!s.includes(a)) throw new Error(`not there: ${a}`); s = s.split(a).join(b); };
put('<script src="voice.js"></script>', ''); s = s.replace('<script src="cars.js"></script>', () => `<script>${read('voice.js')}</script>\n<script>const FILE=${JSON.stringify(all)};\n${read('cars.js')}</script>`);
put('fetch(`horns/${n}.mp3`)', 'fetch(FILE[`horns/${n}.mp3`])'); put('$(\'car\').src=`cars/${c.id}.webp`', '$(\'car\').src=FILE[`cars/${c.id}.webp`]'); put('src="cars/${c.id}.webp"', 'src="${FILE[`cars/${c.id}.webp`]}"');
put("fetch('rec/tracks.json')", "fetch(FILE['rec/tracks.json'])"); put('fetch(`rec/${n}.mp3`)', 'fetch(FILE[`rec/${n}.mp3`])');
fs.writeFileSync(to, s); console.log((s.length / 1e6).toFixed(1), 'MB');
