import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { todosRouter } from './routes/todos';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const webAppDist = path.resolve(currentDir, '../../web-app/dist');

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use('/api/v1/todos', todosRouter);

  const indexHtml = path.join(webAppDist, 'index.html');
  if (existsSync(indexHtml)) {
    app.use(express.static(webAppDist));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(indexHtml);
        return;
      }
      next();
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
