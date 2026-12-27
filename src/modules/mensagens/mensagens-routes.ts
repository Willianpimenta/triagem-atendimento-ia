import { Router } from 'express';
import { filtrosSchema, idSchema, novaMensagemSchema, revisaoSchema } from './mensagens-schema.js';
import type { MensagensService } from './mensagens-service.js';

export function rotasMensagens(servico: MensagensService): Router {
  const rotas = Router();

  rotas.post('/mensagens', async (req, res) => {
    res.status(201).json(await servico.receber(novaMensagemSchema.parse(req.body)));
  });
  rotas.get('/mensagens', async (req, res) => {
    res.json(await servico.listar(filtrosSchema.parse(req.query)));
  });
  rotas.get('/mensagens/:id', async (req, res) => {
    res.json(await servico.buscar(idSchema.parse(req.params).id));
  });
  rotas.patch('/mensagens/:id/revisao', async (req, res) => {
    res.json(await servico.revisar(idSchema.parse(req.params).id, revisaoSchema.parse(req.body)));
  });
  rotas.post('/mensagens/:id/reprocessar', async (req, res) => {
    res.json(await servico.reprocessar(idSchema.parse(req.params).id));
  });
  rotas.get('/metricas', async (_req, res) => {
    res.json(await servico.metricas());
  });

  return rotas;
}
