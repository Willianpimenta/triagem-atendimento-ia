CREATE TABLE mensagens (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cliente            TEXT        NOT NULL,
  canal              TEXT        NOT NULL,
  texto              TEXT        NOT NULL,
  status             TEXT        NOT NULL DEFAULT 'recebida'
                     CHECK (status IN ('recebida', 'encaminhada', 'revisao_humana', 'revisada')),
  -- O que a IA respondeu. Fica guardado mesmo depois da revisão humana,
  -- porque é isso que permite medir quantas vezes ela errou.
  ia_classificador   TEXT,
  ia_categoria       TEXT,
  ia_urgencia        TEXT,
  ia_confianca       NUMERIC(4, 3) CHECK (ia_confianca BETWEEN 0 AND 1),
  ia_resumo          TEXT,
  ia_resposta        TEXT,
  ia_tentativas      INT         NOT NULL DEFAULT 0,
  motivos_revisao    TEXT[]      NOT NULL DEFAULT '{}',
  -- Decisão que vale (da IA ou da pessoa).
  categoria          TEXT,
  urgencia           TEXT,
  departamento       TEXT,
  criada_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  processada_em      TIMESTAMPTZ,
  revisada_em        TIMESTAMPTZ
);

CREATE INDEX mensagens_status_idx ON mensagens (status, criada_em DESC);
