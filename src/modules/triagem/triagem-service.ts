import { z } from 'zod';
import { type Classificador, ClassificadorIndisponivel, RespostaInvalida } from './classificador.js';
import { type Classificacao, classificacaoSchema, DEPARTAMENTOS, type MotivoRevisao } from './esquema.js';
import { mascararDadosPessoais, temSinalSensivel } from './privacidade.js';

export interface ResultadoTriagem {
  destino: 'encaminhada' | 'revisao_humana';
  motivos: MotivoRevisao[];
  classificacao: Classificacao | null;
  departamento: string | null;
  tentativas: number;
}

export interface OpcoesTriagem {
  confiancaMinima: number;
  tempoLimiteMs: number;
}

const MAX_TENTATIVAS = 2;

export class TriagemService {
  constructor(
    private readonly classificador: Classificador,
    private readonly opcoes: OpcoesTriagem,
  ) {}

  get nomeClassificador(): string {
    return this.classificador.nome;
  }

  /** Nunca lança: se a IA falhar, a mensagem vai para uma pessoa. */
  async triar(texto: string): Promise<ResultadoTriagem> {
    const seguro = mascararDadosPessoais(texto);
    let correcao: string | undefined;

    for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
      try {
        const bruto = await this.classificarComLimite(seguro, correcao);
        const validado = classificacaoSchema.safeParse(bruto);
        if (validado.success) return this.decidir(texto, validado.data, tentativa);
        correcao = z.prettifyError(validado.error);
      } catch (erro) {
        if (erro instanceof RespostaInvalida) {
          correcao = erro.message;
          continue;
        }
        console.error(`[triagem] ${this.classificador.nome} indisponível:`, (erro as Error).message);
        return this.semResposta('ia_indisponivel', texto, tentativa);
      }
    }
    return this.semResposta('resposta_invalida', texto, MAX_TENTATIVAS);
  }

  private async classificarComLimite(texto: string, correcao?: string): Promise<unknown> {
    const sinal = AbortSignal.timeout(this.opcoes.tempoLimiteMs);
    const estouro = new Promise<never>((_, rejeitar) => {
      sinal.addEventListener('abort', () => rejeitar(new ClassificadorIndisponivel('tempo esgotado')), {
        once: true,
      });
    });
    return Promise.race([this.classificador.classificar({ texto, sinal, correcao }), estouro]);
  }

  private decidir(texto: string, classificacao: Classificacao, tentativas: number): ResultadoTriagem {
    const motivos: MotivoRevisao[] = [];
    if (classificacao.sensivel || temSinalSensivel(texto)) motivos.push('caso_sensivel');
    if (classificacao.categoria === 'outro') motivos.push('fora_de_escopo');
    if (classificacao.confianca < this.opcoes.confiancaMinima) motivos.push('baixa_confianca');
    return {
      destino: motivos.length > 0 ? 'revisao_humana' : 'encaminhada',
      motivos,
      classificacao,
      departamento: DEPARTAMENTOS[classificacao.categoria],
      tentativas,
    };
  }

  private semResposta(motivo: MotivoRevisao, texto: string, tentativas: number): ResultadoTriagem {
    return {
      destino: 'revisao_humana',
      motivos: temSinalSensivel(texto) ? [motivo, 'caso_sensivel'] : [motivo],
      classificacao: null,
      departamento: null,
      tentativas,
    };
  }
}
