import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { loadConfig } from './config.js';
import { parseWhatsAppChat } from './parser/whatsapp.js';
import { analyzeChat } from './analytics/analyze.js';
import { scanMediaAssets } from './media/assets.js';
import { buildSite } from './builder/build.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function findChatTxt(rootDir) {
  const chatDir = path.join(rootDir, 'input', 'chat');
  if (!fs.existsSync(chatDir)) {
    throw new Error('Pasta input/chat/ não encontrada.');
  }
  const files = fs
    .readdirSync(chatDir)
    .filter((f) => f.toLowerCase().endsWith('.txt'))
    .sort((a, b) => a.localeCompare(b));

  if (!files.length) {
    throw new Error(
      'Nenhum arquivo .txt encontrado em input/chat/.\nExporte sua conversa do WhatsApp e coloque o .txt dentro de input/chat/.'
    );
  }
  return path.join(chatDir, files[0]);
}

function printSummary(data) {
  console.log('\n==================================================');
  console.log(`  ${data.meta.title} — ${data.meta.subtitle}`);
  console.log(`  Período: ${data.meta.periodLabel}`);
  console.log('==================================================');
  console.log(`  Mensagens totais : ${data.totals.messages.toLocaleString('pt-BR')}`);
  console.log(`  Dias ativos      : ${data.totals.activeDays} de ${data.totals.totalSpanDays} (${data.totals.activeDaysPercent}%)`);
  console.log(`  Maior sequência  : ${data.totals.longestStreakDays} dias seguidos`);
  console.log(`  Maior silêncio   : ${data.longestSilence.hours}h (${data.longestSilence.fromFormatted} -> ${data.longestSilence.toFormatted})`);
  console.log(`  Dia recorde      : ${data.peakDay.dateFormatted} (${data.peakDay.count} msgs)`);
  console.log(`  Dia mais quieto  : ${data.quietestDay.dateFormatted} (${data.quietestDay.count} msgs)`);
  console.log('--------------------------------------------------');
  for (const p of data.participants) {
    console.log(`  ${p.name.padEnd(18)} : ${p.messages.toLocaleString('pt-BR')} msgs (${p.percent}%) | rajada ${p.longestBurst}x`);
  }
  console.log('--------------------------------------------------');
  if (data.media.hasDetailedTypes) {
    console.log(
      `  Mídias (${data.media.total.toLocaleString('pt-BR')}): ` +
        `${data.media.images} fotos, ${data.media.videos} vídeos, ${data.media.audios} áudios, ${data.media.stickers} figurinhas, ${data.media.documents} docs`
    );
  } else {
    console.log(`  Mídias totais    : ${data.media.total.toLocaleString('pt-BR')} (exportado sem arquivos)`);
  }
  console.log(`  Links trocados   : ${data.media.links.total} (IG: ${data.media.links.instagram}, TT: ${data.media.links.tiktok}, YT: ${data.media.links.youtube})`);
  console.log(`  Top apelidos     : ${data.topNicknames.map((n) => `${n.label} (${n.count})`).join(', ') || 'nenhum detectado'}`);
  console.log(`  Top palavras     : ${data.topWords.slice(0, 5).map((w) => `${w.word} (${w.count})`).join(', ')}`);
  console.log(`  Top assuntos     : ${data.topTopics.slice(0, 3).map((t) => `${t.label} (${t.count})`).join(', ')}`);
  console.log(`  Fotos / Músicas  : ${data.mediaAssets.gallery.length} foto(s) | ${data.mediaAssets.tracks.length} música(s)`);
  console.log('==================================================\n');
}

function runAnalyze() {
  const config = loadConfig(ROOT_DIR);
  const txtPath = findChatTxt(ROOT_DIR);
  console.log(`Lendo conversa: ${path.basename(txtPath)}...`);
  const rawText = fs.readFileSync(txtPath, 'utf8');
  const parsed = parseWhatsAppChat(rawText, { dateRange: config.dateRange });
  const mediaAssets = scanMediaAssets(ROOT_DIR, config);
  const data = analyzeChat(parsed, config, mediaAssets);

  const previewPath = path.join(ROOT_DIR, 'preview-data.json');
  fs.writeFileSync(previewPath, JSON.stringify(data, null, 2), 'utf8');
  printSummary(data);
  console.log(`Arquivo gerado para revisão/edição: ${previewPath}`);
  return { data, mediaAssets };
}

function runBuild(fresh = false) {
  const config = loadConfig(ROOT_DIR);
  const previewPath = path.join(ROOT_DIR, 'preview-data.json');
  let data;
  let mediaAssets;

  if (fresh || !fs.existsSync(previewPath)) {
    const res = runAnalyze();
    data = res.data;
    mediaAssets = res.mediaAssets;
  } else {
    console.log('Usando preview-data.json existente (rode "npm run build:fresh" para reprocessar o .txt)...');
    data = JSON.parse(fs.readFileSync(previewPath, 'utf8'));
    mediaAssets = scanMediaAssets(ROOT_DIR, config);
  }

  const out = buildSite(ROOT_DIR, data, mediaAssets);
  console.log(`Site estático gerado com sucesso em: ${out.distDir}`);
  console.log('Para testar no PC e no celular via Wi-Fi, execute: npm run preview\n');
}

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac'
};

function runPreview(port = 4173) {
  const distDir = path.join(ROOT_DIR, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    console.log('Pasta dist/ ainda não existe. Executando build automático...');
    runBuild(false);
  }

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://localhost:${port}`);
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/') relPath = '/index.html';

    const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(distDir, safePath);

    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const range = req.headers.range;

    // Support HTTP Range requests so mobile Safari/Chrome seek audio smoothly
    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': MIME[ext] || 'application/octet-stream'
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Content-Type': MIME[ext] || 'application/octet-stream'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  server.listen(port, '0.0.0.0', () => {
    const lan = getLanIp();
    console.log('\nWrapped pronto para visualização!');
    console.log(`  Computador : http://localhost:${port}`);
    if (lan) {
      console.log(`  Celular    : http://${lan}:${port}  (na mesma rede Wi-Fi)`);
    }
    console.log('  Pressione Ctrl+C para encerrar.\n');
  });
}

// CLI dispatch
const args = process.argv.slice(2);
const cmd = args[0] || 'build';

try {
  if (cmd === 'analyze') {
    runAnalyze();
  } else if (cmd === 'build') {
    const fresh = args.includes('--fresh');
    runBuild(fresh);
  } else if (cmd === 'preview') {
    const portIdx = args.indexOf('--port');
    const port = portIdx !== -1 && args[portIdx + 1] ? parseInt(args[portIdx + 1], 10) : 4173;
    runPreview(port);
  } else {
    console.error(`Comando desconhecido: ${cmd}. Use analyze | build [--fresh] | preview [--port 4173]`);
    process.exit(1);
  }
} catch (err) {
  console.error(`\n[Erro] ${err.message}\n`);
  process.exit(1);
}
