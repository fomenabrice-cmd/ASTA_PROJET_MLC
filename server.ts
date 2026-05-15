import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { app as apiApp } from './server/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const preferredPort = Number(process.env.PORT || 3000);

  // Mount API routes from the existing Express app
  // We use the same 'apiApp' instance
  app.use(apiApp);

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const tryListen = (port: number, attemptsLeft: number) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`Full-stack server running on http://localhost:${port}`);
    });

    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE' && attemptsLeft > 0) {
        const nextPort = port + 1;
        console.warn(`Port ${port} est deja utilise. Nouvelle tentative sur ${nextPort}...`);
        tryListen(nextPort, attemptsLeft - 1);
        return;
      }

      if (error.code === 'EADDRINUSE') {
        console.error(
          `Impossible de trouver un port libre a partir de ${preferredPort}. Sous PowerShell, essayez: $env:PORT='3010'; npm run dev`
        );
        return;
      }

      console.error('Impossible de demarrer le serveur:', error);
    });
  };

  tryListen(preferredPort, 10);
}

startServer();
