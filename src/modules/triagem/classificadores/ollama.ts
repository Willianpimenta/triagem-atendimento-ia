import { z } from 'zod';
import {
  type Classificador,
  ClassificadorIndisponivel,
  type PedidoClassificacao,
  RespostaInvalida,
} from '../classificador.js';
import { classificacaoSchema } from '../esquema.js';
import { INSTRUCOES, montarMensagem } from '../prompt.js';

const respostaOllama = z.object({ message: z.object({ content: z.string() }) });

/** Modelo aberto rodando na própria máquina, sem custo por mensagem. */
export class ClassificadorOllama implements Classificador {
  readonly nome: string;

  constructor(
    private readonly url: string,
    private readonly modelo: string,
  ) {
    this.nome = `ollama:${modelo}`;
  }

  async classificar({ texto, sinal, correcao }: PedidoClassificacao): Promise<unknown> {
    let corpo: unknown;
    try {
      const resposta = await fetch(new URL('/api/chat', this.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: sinal,
        body: JSON.stringify({
          model: this.modelo,
          stream: false,
          format: z.toJSONSchema(classificacaoSchema),
          options: { temperature: 0 },
          messages: [
            { role: 'system', content: INSTRUCOES },
            { role: 'user', content: montarMensagem(texto, correcao) },
          ],
        }),
      });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      corpo = await resposta.json();
    } catch (erro) {
      throw new ClassificadorIndisponivel(`Ollama: ${(erro as Error).message}`, { cause: erro });
    }
    const conteudo = respostaOllama.safeParse(corpo);
    if (!conteudo.success) throw new RespostaInvalida('formato inesperado do Ollama');
    try {
      return JSON.parse(conteudo.data.message.content);
    } catch {
      throw new RespostaInvalida('a resposta não é um JSON válido');
    }
  }
}
