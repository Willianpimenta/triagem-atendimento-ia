import { useCallback, useEffect, useState } from 'react';
import { api, type Mensagem, type Metricas, NOME_CATEGORIA, NOME_MOTIVO, NOME_URGENCIA } from './api';
import { Detalhe } from './Detalhe';
import { NovaMensagem } from './NovaMensagem';

const ABAS = [
  { status: 'revisao_humana', nome: 'Precisa de você', vazio: 'Nada esperando por você. A IA deu conta de tudo.' },
  { status: 'encaminhada', nome: 'Encaminhadas', vazio: 'Nenhuma mensagem encaminhada ainda.' },
  { status: 'revisada', nome: 'Revisadas', vazio: 'As mensagens que você revisar aparecem aqui.' },
] as const;

type Aba = (typeof ABAS)[number]['status'];

export function App() {
  const [aba, setAba] = useState<Aba>('revisao_humana');
  const [itens, setItens] = useState<Mensagem[] | null>(null);
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [selecionada, setSelecionada] = useState<Mensagem | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (status: Aba) => {
    try {
      const [lista, numeros] = await Promise.all([api.listar(status), api.metricas()]);
      setItens(lista.itens);
      setMetricas(numeros);
      setErro('');
      return lista.itens;
    } catch (e) {
      setErro((e as Error).message);
      return [];
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    setItens(null);
    carregar(aba).then((lista) => {
      if (ativo) setSelecionada((atual) => (atual?.status === aba ? atual : (lista[0] ?? null)));
    });
    return () => {
      ativo = false;
    };
  }, [aba, carregar]);

  const contagem: Record<Aba, number | undefined> = {
    revisao_humana: metricas?.aguardandoPessoa,
    encaminhada: metricas?.encaminhadas,
    revisada: metricas?.revisadas,
  };

  async function aoMudar(mensagem: Mensagem) {
    const lista = await carregar(aba);
    setSelecionada(mensagem.status === aba ? mensagem : (lista[0] ?? null));
  }

  function aoReceber(mensagem: Mensagem) {
    setEscrevendo(false);
    setSelecionada(mensagem);
    if (mensagem.status === aba) void carregar(aba);
    else setAba(mensagem.status as Aba);
  }

  return (
    <div className="pagina">
      <header className="topo">
        <h1>
          <img src="/icone.svg" alt="" width="28" height="28" /> Triagem
        </h1>
        <Resumo metricas={metricas} />
        <button type="button" className="botao forte" onClick={() => setEscrevendo(true)}>
          Simular mensagem
        </button>
      </header>

      {erro && (
        <p className="aviso" role="alert">
          {erro} <button type="button" onClick={() => carregar(aba)}>Tentar de novo</button>
        </p>
      )}

      <main className="mesa">
        <section className="lista" aria-label="Mensagens">
          <nav className="abas">
            {ABAS.map(({ status, nome }) => (
              <button
                key={status}
                type="button"
                aria-current={aba === status ? 'page' : undefined}
                onClick={() => setAba(status)}
              >
                {nome} <span>{contagem[status] ?? ''}</span>
              </button>
            ))}
          </nav>
          <ul>
            {itens?.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="item"
                  aria-current={selecionada?.id === m.id ? 'true' : undefined}
                  onClick={() => setSelecionada(m)}
                >
                  <span className="linha">
                    <strong>{m.cliente}</strong>
                    {m.urgencia && <Urgencia nivel={m.urgencia} />}
                  </span>
                  <span className="trecho">{m.texto}</span>
                  <span className="rodape">
                    {m.status === 'revisao_humana'
                      ? m.motivosRevisao.map((x) => NOME_MOTIVO[x]).join(' · ')
                      : `${m.departamento} · ${m.categoria ? NOME_CATEGORIA[m.categoria] : ''}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {itens?.length === 0 && !erro && <p className="vazio">{ABAS.find((a) => a.status === aba)?.vazio}</p>}
        </section>

        {selecionada ? (
          <Detalhe key={`${selecionada.id}-${selecionada.status}`} mensagem={selecionada} aoMudar={aoMudar} />
        ) : (
          <section className="detalhe vazio">Escolha uma mensagem para ver a decisão da IA.</section>
        )}
      </main>

      {escrevendo && <NovaMensagem aoFechar={() => setEscrevendo(false)} aoReceber={aoReceber} />}
    </div>
  );
}

export function Urgencia({ nivel }: { nivel: keyof typeof NOME_URGENCIA }) {
  return <span className={`urgencia ${nivel}`}>{NOME_URGENCIA[nivel]}</span>;
}

function Resumo({ metricas }: { metricas: Metricas | null }) {
  if (!metricas || metricas.total === 0) return <div className="resumo" />;
  const { total, encaminhadas, acertoNaRevisao, porDepartamento } = metricas;
  return (
    <dl className="resumo">
      <div>
        <dt>Recebidas</dt>
        <dd>{total}</dd>
      </div>
      <div>
        <dt>Encaminhadas pela IA</dt>
        <dd>{Math.round((encaminhadas / total) * 100)}%</dd>
      </div>
      <div>
        <dt>IA certa na revisão</dt>
        <dd>{acertoNaRevisao === null ? 'sem dados' : `${Math.round(acertoNaRevisao * 100)}%`}</dd>
      </div>
      <div>
        <dt>Setor mais acionado</dt>
        <dd>{porDepartamento[0]?.departamento ?? 'sem dados'}</dd>
      </div>
    </dl>
  );
}
