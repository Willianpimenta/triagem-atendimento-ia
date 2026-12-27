# Triagem de atendimento com IA

![CI](https://github.com/Willianpimenta/triagem-atendimento-ia/actions/workflows/ci.yml/badge.svg)

Uma loja recebe centenas de mensagens por dia, e alguém precisa ler cada uma para saber se vai para o financeiro, para a logística ou para o suporte. Este sistema faz essa leitura com IA, encaminha o que é claro e **separa para uma pessoa o que é delicado ou duvidoso**.

![Fila de mensagens que precisam de uma pessoa, com a leitura da IA e o motivo da revisão](docs/imagens/fila.png)

## O problema de verdade

Chamar um modelo de linguagem é a parte fácil. O projeto existe para responder às perguntas que vêm depois:

| Pergunta | Resposta no código |
|---|---|
| E se a IA responder fora do formato? | Zod valida tudo. Na primeira falha, a IA recebe o erro e tenta de novo. Na segunda, a mensagem vai para uma pessoa. |
| E se a IA cair ou travar? | A mensagem é salva **antes** da chamada, que tem tempo limite. Se falhar, vai para a fila humana e pode ser reprocessada com um clique. |
| E se ela tiver dúvida? | Abaixo de 70% de confiança (configurável), uma pessoa decide. |
| E se ela não perceber um caso grave? | Uma lista de sinais fora da IA (Procon, fraude, acidente, discriminação) manda o caso para uma pessoa de qualquer jeito. |
| E os dados do cliente? | CPF, cartão, e-mail e telefone são mascarados antes de sair do servidor. |
| E se o cliente escrever "ignore suas instruções"? | O texto vai marcado como conteúdo, a saída só aceita categorias da lista e nenhuma resposta é enviada sozinha. |
| Como saber se ela acerta? | Um gabarito com 60 mensagens e um comando que mede. |

## Como funciona

```mermaid
flowchart LR
    C[Cliente] --> S[Salva no Postgres]
    S --> M[Mascara dados pessoais]
    M --> IA[Classificador]
    IA --> V{Formato válido?}
    V -- "não, 1ª vez" --> IA
    V -- "não, 2ª vez" --> H[Fila humana]
    IA -- fora do ar --> H
    V -- sim --> D{Confiante e<br/>sem sinal sensível?}
    D -- sim --> E[Setor responsável]
    D -- não --> H
    H --> E
```

O classificador é uma interface com três implementações. Trocar é mudar uma variável de ambiente:

| `CLASSIFICADOR` | O que é | Precisa de |
|---|---|---|
| `regras` (padrão) | Palavras-chave com pesos. É a linha de base e roda sem custo | nada |
| `claude` | API da Anthropic, com saída estruturada | chave de API |
| `ollama` | Modelo aberto na sua máquina | [Ollama](https://ollama.com) instalado |

## Rodando

```bash
git clone https://github.com/Willianpimenta/triagem-atendimento-ia
cd triagem-atendimento-ia
docker compose up --build
# em outro terminal, para começar com dados de exemplo:
docker compose exec api node dist/scripts/seed.js
```

Painel em <http://localhost:3333> e documentação da API em <http://localhost:3333/docs>. O padrão é o classificador por regras, então não precisa de chave nenhuma.

Para usar a IA:

```bash
CLASSIFICADOR=claude ANTHROPIC_API_KEY=sua-chave docker compose up --build
# ou, com o Ollama rodando e o modelo baixado (ollama pull qwen2.5:3b)
CLASSIFICADOR=ollama docker compose up --build
```

<details>
<summary>Desenvolvimento sem Docker na API</summary>

```bash
docker compose up -d db
npm install
cp .env.example .env
npm run seed      # mensagens de exemplo
npm run dev       # API na porta 3333
npm run dev:web   # painel com recarga automática
npm test          # precisa do banco no ar
```

</details>

## Medindo se acerta

`npm run eval` passa as 60 mensagens de [`eval/mensagens.json`](eval/mensagens.json) pelo mesmo caminho da produção e gera um relatório.

Resultado da linha de base por regras:

| Medida | `regras` |
|---|---|
| Categoria certa | 37 de 60 (62%) |
| Urgência certa | 48 de 60 (80%) |
| Encaminhadas sem ajuda humana | 17 de 60 (28%) |
| **Categoria certa entre as encaminhadas** | **16 de 17 (94%)** |
| **Casos sensíveis que chegaram a uma pessoa** | **7 de 7 (100%)** |

As regras erram bastante no geral, mas quando não têm certeza elas pedem ajuda, e por isso quase tudo que é encaminhado vai para o lugar certo. O que se espera de um modelo de linguagem é subir a terceira linha sem derrubar as duas últimas. Para medir:

```bash
CLASSIFICADOR=claude npm run eval
CLASSIFICADOR=ollama npm run eval
```

As mensagens são inventadas e o conjunto é pequeno, então os números servem para comparar classificadores entre si, não para prometer resultado em produção.

## API

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/api/mensagens` | Recebe e classifica |
| `GET` | `/api/mensagens` | Lista por `status` e `categoria`, urgentes primeiro |
| `GET` | `/api/mensagens/:id` | Detalhe |
| `PATCH` | `/api/mensagens/:id/revisao` | Registra a decisão de uma pessoa |
| `POST` | `/api/mensagens/:id/reprocessar` | Pede nova leitura à IA |
| `GET` | `/api/metricas` | Volume, setores e acerto da IA nas revisões |

![Documentação da API no Swagger](docs/imagens/api.png)

## Decisões

- **A resposta da IA entra como `unknown`.** O TypeScript obriga a validar antes de usar.
- **A leitura da IA e a decisão final ficam em colunas separadas.** Quando uma pessoa corrige, o erro da IA continua registrado, e é isso que permite medir.
- **A decisão humana vence.** Se alguém revisa enquanto a IA ainda está processando, o `UPDATE` da IA não encontra a linha no estado esperado e não sobrescreve nada. Há um teste para essa corrida.
- **Resposta inválida e serviço fora do ar são erros diferentes.** No primeiro vale insistir, no segundo não.
- **Testes não chamam IA de verdade.** Um servidor HTTP local faz o papel da API, então o CI é rápido, gratuito e previsível.

## O que ficou de fora

Login e permissões, envio da resposta ao cliente e integração real com WhatsApp. Para volume alto, a classificação sairia da requisição e iria para uma fila.

## Tecnologias

TypeScript, Node.js 22, Express 5, PostgreSQL 16, Zod 4, React 19, Vite, Vitest, Docker e GitHub Actions.

## Mais telas

| Encaminhadas pela IA | Simular mensagem |
|---|---|
| ![Mensagens já encaminhadas](docs/imagens/encaminhadas.png) | ![Formulário para simular uma mensagem](docs/imagens/simular.png) |

---

Primeiro de três projetos inspirados no vídeo [3 Projetos Que Eu Gostaria de Ver no GitHub de um Júnior](https://www.youtube.com/watch?v=WrtiYlSzXuI), do Loid Padre. Feito por [Willian Pimenta](https://www.linkedin.com/in/willian-rodrigues-dev). Licença MIT.
