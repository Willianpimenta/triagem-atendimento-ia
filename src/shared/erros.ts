import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ErroHttp extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export const tratarErros: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro instanceof ZodError) {
    res.status(400).json({
      codigo: 'dados_invalidos',
      mensagem: 'Confira os campos enviados.',
      campos: erro.issues.map((i) => ({ campo: i.path.join('.'), problema: i.message })),
    });
    return;
  }
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ codigo: erro.codigo, mensagem: erro.message });
    return;
  }
  // Erros do próprio Express (JSON quebrado, corpo grande demais) já trazem o status.
  const status = (erro as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ codigo: 'requisicao_invalida', mensagem: 'Requisição inválida.' });
    return;
  }
  console.error(erro);
  res.status(500).json({ codigo: 'erro_interno', mensagem: 'Algo deu errado do nosso lado.' });
};
