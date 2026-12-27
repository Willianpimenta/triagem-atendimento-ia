import { ErroHttp } from '../../shared/erros.js';
import type { TriagemService } from '../triagem/triagem-service.js';
import type { MensagensRepository } from './mensagens-repository.js';
import type { Filtros, Mensagem, NovaMensagem, Revisao } from './mensagens-schema.js';

export class MensagensService {
  constructor(
    private readonly repositorio: MensagensRepository,
    private readonly triagem: TriagemService,
  ) {}

  /** Salva antes de chamar a IA: se tudo cair, a mensagem do cliente não se perde. */
  async receber(nova: NovaMensagem): Promise<Mensagem> {
    const mensagem = await this.repositorio.criar(nova);
    return this.triar(mensagem);
  }

  async reprocessar(id: number): Promise<Mensagem> {
    const mensagem = await this.buscar(id);
    if (mensagem.status !== 'revisao_humana') {
      throw new ErroHttp(409, 'estado_invalido', 'Só dá para reprocessar o que está aguardando revisão.');
    }
    return this.triar(mensagem);
  }

  async revisar(id: number, revisao: Revisao): Promise<Mensagem> {
    await this.buscar(id);
    const revisada = await this.repositorio.salvarRevisao(id, revisao);
    if (!revisada) throw new ErroHttp(409, 'estado_invalido', 'Esta mensagem não pode ser revisada agora.');
    return revisada;
  }

  async buscar(id: number): Promise<Mensagem> {
    const mensagem = await this.repositorio.buscar(id);
    if (!mensagem) throw new ErroHttp(404, 'nao_encontrada', 'Mensagem não encontrada.');
    return mensagem;
  }

  listar(filtros: Filtros) {
    return this.repositorio.listar(filtros);
  }

  metricas() {
    return this.repositorio.metricas();
  }

  private async triar({ id, texto }: Mensagem): Promise<Mensagem> {
    const resultado = await this.triagem.triar(texto);
    const salva = await this.repositorio.salvarTriagem(id, this.triagem.nomeClassificador, resultado);
    return salva ?? this.buscar(id);
  }
}
