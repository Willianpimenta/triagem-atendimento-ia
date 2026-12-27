import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import {
  type Classificador,
  ClassificadorIndisponivel,
  type PedidoClassificacao,
  RespostaInvalida,
} from '../classificador.js';
import { classificacaoSchema } from '../esquema.js';
import { INSTRUCOES, montarMensagem } from '../prompt.js';

export class ClassificadorClaude implements Classificador {
  readonly nome: string;

  constructor(
    private readonly modelo: string,
    private readonly cliente = new Anthropic({ maxRetries: 1 }),
  ) {
    this.nome = `claude:${modelo}`;
  }

  async classificar({ texto, sinal, correcao }: PedidoClassificacao): Promise<unknown> {
    let resposta: Anthropic.Message;
    try {
      resposta = await this.cliente.messages.create(
        {
          model: this.modelo,
          max_tokens: 4000,
          system: INSTRUCOES,
          messages: [{ role: 'user', content: montarMensagem(texto, correcao) }],
          output_config: { effort: 'low', format: zodOutputFormat(classificacaoSchema) },
        },
        { signal: sinal },
      );
    } catch (erro) {
      throw new ClassificadorIndisponivel(`Claude: ${(erro as Error).message}`, { cause: erro });
    }
    // Recusa, corte por tamanho ou falha de esquema: nada disso pode ser usado.
    if (resposta.stop_reason !== 'end_turn') {
      throw new RespostaInvalida(`resposta incompleta (${resposta.stop_reason})`);
    }
    const conteudo = resposta.content.find((bloco) => bloco.type === 'text')?.text ?? '';
    try {
      return JSON.parse(conteudo);
    } catch {
      throw new RespostaInvalida('a resposta não é um JSON válido');
    }
  }
}
