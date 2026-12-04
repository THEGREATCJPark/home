// esbuild 로 번들 후 단일 HTML(dist/index.html)로 인라인
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';

const res = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('index.template.html', 'utf8').replace('<script>/*BUNDLE*/</script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
for (const d of ['models', 'textures', 'env']) cpSync(d, 'dist/' + d, { recursive: true });
writeFileSync('dist/index.html', html);
writeFileSync('yedang82.html', html);
// claude.ai Artifact 용: 문서 골격 태그는 게시 시 자동으로 붙으므로 제거
const art = html.replace(/<!doctype html>\s*<html[^>]*>\s*<head>\s*<meta charset="utf-8">\s*<meta name="viewport"[^>]*>/i, '').replace(/<\/head>\s*<body>/i, '').replace(/<\/body>\s*<\/html>\s*$/i, '');
writeFileSync('dist/artifact.html', art.replace('<script>', '<script>window.__NO_ABO=1;</script><script>'));
console.log('dist/index.html, yedang82.html', (html.length / 1024).toFixed(0) + ' KB');
