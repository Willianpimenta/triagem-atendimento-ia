import { useEffect, useRef, useState } from 'react';
import { api, type Mensagem } from './api';

interface Props {
  aoFechar: () => void;
  aoReceber: (m: Mensagem) => void;
}

export function NovaMensagem({ aoFechar, aoReceber }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  async function enviar(dados: FormData) {
    setEnviando(true);
    setErro('');
    try {
      aoReceber(
        await api.enviar({
          cliente: String(dados.get('cliente')),
          canal: dados.get('canal') as Mensagem['canal'],
          texto: String(dados.get('texto')),
        }),
      );
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <dialog ref={dialogo} onClose={aoFechar} aria-labelledby="titulo-nova">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(new FormData(e.currentTarget));
        }}
      >
        <h2 id="titulo-nova">Simular mensagem de cliente</h2>
        <div className="campos">
          <label>
            Cliente
            <input name="cliente" required minLength={2} maxLength={100} />
          </label>
          <label>
            Canal
            <select name="canal" defaultValue="whatsapp">
              <option value="whatsapp">WhatsApp</option>
              <option value="email">E-mail</option>
              <option value="site">Site</option>
              <option value="instagram">Instagram</option>
            </select>
          </label>
        </div>
        <label>
          Mensagem
          <textarea name="texto" rows={5} required minLength={3} maxLength={4000} />
        </label>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="acoes">
          <button type="submit" className="botao forte" disabled={enviando}>
            {enviando ? 'Classificando...' : 'Enviar para triagem'}
          </button>
          <button type="button" className="botao" onClick={() => dialogo.current?.close()}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  );
}
