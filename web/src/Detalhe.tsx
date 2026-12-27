import { useState } from 'react';
import { Urgencia } from './App';
import {
  api,
  type Categoria,
  type Mensagem,
  NOME_CATEGORIA,
  NOME_MOTIVO,
  NOME_URGENCIA,
  type Urgencia as Nivel,
} from './api';

const CANAL = { whatsapp: 'WhatsApp', email: 'E-mail', site: 'Site', instagram: 'Instagram' };

export function Detalhe({ mensagem: m, aoMudar }: { mensagem: Mensagem; aoMudar: (m: Mensagem) => void }) {
  const [categoria, setCategoria] = useState<Categoria | ''>(m.categoria ?? '');
  const [urgencia, setUrgencia] = useState<Nivel | ''>(m.urgencia ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const aguardando = m.status === 'revisao_humana';

  async function executar(acao: () => Promise<Mensagem>) {
    setOcupado(true);
    setErro('');
    try {
      aoMudar(await acao());
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="detalhe" aria-label={`Mensagem de ${m.cliente}`}>
      <header>
        <h2>{m.cliente}</h2>
        <p>
          {CANAL[m.canal]}, {new Date(m.criadaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
      </header>
      <blockquote>{m.texto}</blockquote>

      {aguardando && (
        <div className="motivos">
          <strong>Por que veio para você</strong>
          <ul>
            {m.motivosRevisao.map((x) => (
              <li key={x}>{NOME_MOTIVO[x]}</li>
            ))}
          </ul>
        </div>
      )}

      {m.ia.categoria && m.ia.urgencia && m.ia.confianca !== null ? (
        <div className="leitura">
          <h3>Leitura da IA</h3>
          <div className="veredito">
            <span className="categoria">{NOME_CATEGORIA[m.ia.categoria]}</span>
            <Urgencia nivel={m.ia.urgencia} />
          </div>
          <label className="confianca">
            Confiança {Math.round(m.ia.confianca * 100)}%
            <meter min={0} max={1} low={0.7} optimum={1} value={m.ia.confianca} />
          </label>
          <h4>Rascunho de resposta</h4>
          <p>{m.ia.respostaSugerida}</p>
          <small>
            {m.ia.classificador}, {m.ia.tentativas === 1 ? '1 tentativa' : `${m.ia.tentativas} tentativas`}
          </small>
        </div>
      ) : (
        <div className="leitura">
          <h3>Leitura da IA</h3>
          <p>Sem leitura para esta mensagem. Você pode decidir sozinho ou pedir para a IA tentar de novo.</p>
        </div>
      )}

      {m.status === 'revisada' ? (
        <p className="decisao">
          Você encaminhou para <strong>{m.departamento}</strong>
          {m.categoria && `, como ${NOME_CATEGORIA[m.categoria].toLowerCase()}`}.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (categoria && urgencia) void executar(() => api.revisar(m.id, { categoria, urgencia }));
          }}
        >
          <h3>{aguardando ? 'Sua decisão' : `Encaminhada para ${m.departamento}. Quer corrigir?`}</h3>
          <div className="campos">
            <label>
              Categoria
              <select required value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
                <option value="" disabled>
                  Escolha
                </option>
                {Object.entries(NOME_CATEGORIA).map(([valor, nome]) => (
                  <option key={valor} value={valor}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Urgência
              <select required value={urgencia} onChange={(e) => setUrgencia(e.target.value as Nivel)}>
                <option value="" disabled>
                  Escolha
                </option>
                {Object.entries(NOME_URGENCIA).map(([valor, nome]) => (
                  <option key={valor} value={valor}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <div className="acoes">
            <button type="submit" className="botao forte" disabled={ocupado}>
              Encaminhar
            </button>
            {aguardando && (
              <button
                type="button"
                className="botao"
                disabled={ocupado}
                onClick={() => executar(() => api.reprocessar(m.id))}
              >
                Pedir nova leitura
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
