import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import swaggerUi from 'swagger-ui-express';
import { MensagensRepository } from './modules/mensagens/mensagens-repository.js';
import { rotasMensagens } from './modules/mensagens/mensagens-routes.js';
import { MensagensService } from './modules/mensagens/mensagens-service.js';
import type { Classificador } from './modules/triagem/classificador.js';
import { type OpcoesTriagem, TriagemService } from './modules/triagem/triagem-service.js';
import { documentoOpenApi } from './openapi.js';
import { ErroHttp, tratarErros } from './shared/erros.js';

export interface Dependencias {
  pool: Pool;
  classificador: Classificador;
  opcoes: OpcoesTriagem;
}

const PASTA_WEB = fileURLToPath(new URL('../dist/web', import.meta.url));

export function criarApp({ pool, classificador, opcoes }: Dependencias): express.Express {
  const servico = new MensagensService(
    new MensagensRepository(pool),
    new TriagemService(classificador, opcoes),
  );

  const app = express();
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/saude', async (_req, res) => {
    const bancoOk = await pool.query('SELECT 1').then(
      () => true,
      () => false,
    );
    res.status(bancoOk ? 200 : 503).json({ banco: bancoOk, classificador: classificador.nome });
  });
  app.get('/openapi.json', (_req, res) => {
    res.json(documentoOpenApi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(documentoOpenApi));
  app.use('/api', rotasMensagens(servico));
  if (existsSync(PASTA_WEB)) app.use(express.static(PASTA_WEB));

  app.use((req) => {
    throw new ErroHttp(404, 'rota_inexistente', `Não existe ${req.method} ${req.path}.`);
  });
  app.use(tratarErros);
  return app;
}
