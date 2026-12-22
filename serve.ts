// Tiny static server for local play: `node serve.ts`, then open the printed URL.
// Serves this directory only; the game itself needs no server and no network.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/plain',
};
const port = Number(process.env.PORT ?? 8080);
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]))
    .replace(/^(\.\.[/\\])+/, '');
  const rel = path === '/' || path === '/game' || path === '/game/' ? 'game/index.html' : path;
  const file = join(here, rel);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}).listen(port, () => console.log(`SUNPETAL GRAND PRIX at http://localhost:${port}/game/`));
