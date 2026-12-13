// Bundles the React app into one self-contained index.html (styles and script inline).
import { createRequire } from 'module';
const { build } = createRequire('/opt/npm-tools/')('esbuild');
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
mkdirSync('dist', { recursive: true });
const r = await build({ entryPoints: ['src/main.jsx'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], jsx: 'automatic', outdir: 'dist/tmp', write: false,
  nodePaths: ['/opt/npm-tools/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.js': 'jsx' }, logLevel: 'warning' });
const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script');
const css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Context Switch Champion</title>
<meta name="claude:search" content="A playable cognitive arcade game about context switching in the age of AI: answer easy tasks whose rules keep changing, get pulled away by interruptions and come back to finish, and triage fictional work notifications as now, later or dismiss. Midnight-blue glass windows with lavender, cyan, mint and amber, connected-dot backdrop. Brain-training game, task-switching game, Stroop-style puzzle, endless AI overload mode, boss battle, daily challenge.">
<meta name="theme-color" content="#080b1f">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&display=swap">
<style>${css}</style>
</head>
<body>
<div id="app"><div style="min-height:100vh;display:grid;place-items:center;font:600 22px Lexend,system-ui,sans-serif;color:#b69cff">Context Switch Champion</div></div>
<script>${js}</script>
</body>
</html>`;
writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');

// putik.ai build: game.js exposes ContextSwitch.mount(el); games.js loads game.css into the shadow root.
const site = await build({ entryPoints: ['src/embed.jsx'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], jsx: 'automatic', outdir: 'dist/site', write: false,
  nodePaths: ['/opt/npm-tools/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', logLevel: 'warning' });
mkdirSync('dist/site', { recursive: true });
const banner = '/* Context Switch Champion: an original game for putik.ai. Built from tools/context-switch-champion (React). */\n';
for (const f of site.outputFiles) {
  const name = f.path.endsWith('.css') ? 'game.css' : 'game.js';
  writeFileSync('dist/site/' + name, banner + f.text);
  console.log('dist/site/' + name, (f.text.length / 1024).toFixed(0) + ' KB');
}
