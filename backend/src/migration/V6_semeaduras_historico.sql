-- V6: histórico das semeaduras — ajustes de quantidade (RF18) e mudanças de estufa (RF19)

-- RF18: cada ajuste altera a quantidade atual de uma espécie da semeadura
CREATE TABLE IF NOT EXISTS public.ajqu_ajuste_quantidade (
    ajqu_id         SERIAL      PRIMARY KEY,
    ajqu_sees_id    INTEGER     NOT NULL REFERENCES public.sees_semeadura_especie (sees_id),
    ajqu_quantidade INTEGER     NOT NULL,            -- positivo = aumento, negativo = redução
    ajqu_motivo     VARCHAR(30) NOT NULL,
    ajqu_observacao TEXT,                            -- obrigatória quando o motivo é "outro"
    ajqu_data       DATE        NOT NULL DEFAULT CURRENT_DATE,
    ajqu_usua_id    INTEGER     NOT NULL REFERENCES public.usua_usuario (usua_id), -- responsável
    ajqu_criado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ajqu_quantidade_ck CHECK (ajqu_quantidade <> 0),
    CONSTRAINT ajqu_motivo_ck     CHECK (ajqu_motivo IN ('perda', 'entrega_prefeitura', 'correcao_contagem', 'outro')),
    -- Perda e entrega só reduzem; correção e "outro" podem aumentar ou reduzir
    CONSTRAINT ajqu_motivo_sentido_ck CHECK (ajqu_motivo NOT IN ('perda', 'entrega_prefeitura') OR ajqu_quantidade < 0),
    CONSTRAINT ajqu_observacao_ck CHECK (
        (ajqu_observacao IS NULL OR (BTRIM(ajqu_observacao) <> '' AND CHAR_LENGTH(ajqu_observacao) <= 1000))
        AND (ajqu_motivo <> 'outro' OR ajqu_observacao IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS ajqu_sees_id_ix ON public.ajqu_ajuste_quantidade (ajqu_sees_id);

-- RF19: a semeadura é movida sempre por inteiro (espécies, quantidades e condição a acompanham)
CREATE TABLE IF NOT EXISTS public.mves_movimentacao_estufa (
    mves_id              SERIAL      PRIMARY KEY,
    mves_seme_id         INTEGER     NOT NULL REFERENCES public.seme_semeadura (seme_id),
    mves_estu_origem_id  INTEGER     NOT NULL REFERENCES public.estu_estufa (estu_id),
    mves_estu_destino_id INTEGER     NOT NULL REFERENCES public.estu_estufa (estu_id),
    mves_data            DATE        NOT NULL DEFAULT CURRENT_DATE,
    mves_usua_id         INTEGER     NOT NULL REFERENCES public.usua_usuario (usua_id), -- responsável (usuário logado)
    mves_criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT mves_estufas_ck CHECK (mves_estu_origem_id <> mves_estu_destino_id)
);

CREATE INDEX IF NOT EXISTS mves_seme_id_ix ON public.mves_movimentacao_estufa (mves_seme_id, mves_data);

-- RF20: quem encerrou a semeadura (data e motivo já existem desde a V5)
ALTER TABLE public.seme_semeadura
    ADD COLUMN IF NOT EXISTS seme_encerrada_usua_id INTEGER REFERENCES public.usua_usuario (usua_id);

ALTER TABLE public.seme_semeadura
    ADD CONSTRAINT seme_encerrada_usua_ck CHECK (
        CASE WHEN seme_status = 'encerrada' THEN seme_encerrada_usua_id IS NOT NULL
             ELSE seme_encerrada_usua_id IS NULL
        END
    );
