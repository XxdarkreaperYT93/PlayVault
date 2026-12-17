import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(__dirname, 'dist');
const distIndex = path.join(distDir, 'index.html');
const rootIndex = path.resolve(__dirname, 'index.html');

async function startServer() {
  if (process.env.NODE_ENV !== 'production' && !fs.existsSync(distIndex)) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  } else {
    app.use(express.static(__dirname));
    app.get('*', (_req, res) => {
      res.sendFile(rootIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlayVault server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
