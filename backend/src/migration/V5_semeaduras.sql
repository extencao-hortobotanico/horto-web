-- V5: semeaduras (RF16, RF17; base para RF18 a RF20 da issue #7)

-- Uma semeadura é um plantio feito numa data, com uma ou mais espécies e suas quantidades.
-- Fica numa única estufa por vez (a atual) e é movida sempre por inteiro (#7).
CREATE TABLE IF NOT EXISTS public.seme_semeadura (
    seme_id                  SERIAL       PRIMARY KEY,
    seme_data                DATE         NOT NULL,                                   -- data do plantio
    seme_estu_id             INTEGER      NOT NULL REFERENCES public.estu_estufa (estu_id), -- estufa ATUAL
    seme_status              VARCHAR(10)  NOT NULL DEFAULT 'ativa',
    seme_encerrada_em        DATE,                                                    -- RF20 (#7)
    seme_motivo_encerramento TEXT,                                                    -- RF20 (#7)
    seme_usua_id             INTEGER      NOT NULL REFERENCES public.usua_usuario (usua_id), -- quem cadastrou
    seme_criado_em           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    seme_atualizado_em       TIMESTAMPTZ,
    CONSTRAINT seme_status_ck CHECK (seme_status IN ('ativa', 'encerrada')),
    -- Data e motivo do encerramento existem só (e sempre) na semeadura encerrada
    CONSTRAINT seme_encerramento_ck CHECK (
        CASE WHEN seme_status = 'encerrada'
             THEN seme_encerrada_em IS NOT NULL AND seme_encerrada_em >= seme_data
                  AND seme_motivo_encerramento IS NOT NULL AND BTRIM(seme_motivo_encerramento) <> ''
                  AND CHAR_LENGTH(seme_motivo_encerramento) <= 1000
             ELSE seme_encerrada_em IS NULL AND seme_motivo_encerramento IS NULL
        END
    )
);

-- Listagens e totais por estufa consideram só as semeaduras ativas (RF03, RF07)
CREATE INDEX IF NOT EXISTS seme_estu_id_ativa_ix ON public.seme_semeadura (seme_estu_id) WHERE seme_status = 'ativa';

-- Espécies da semeadura, com a quantidade semeada e a atual (alterada pelos ajustes da #7)
CREATE TABLE IF NOT EXISTS public.sees_semeadura_especie (
    sees_id                 SERIAL  PRIMARY KEY,
    sees_seme_id            INTEGER NOT NULL REFERENCES public.seme_semeadura (seme_id) ON DELETE CASCADE,
    sees_espe_id            INTEGER NOT NULL REFERENCES public.espe_especie (espe_id),
    sees_quantidade_inicial INTEGER NOT NULL,
    sees_quantidade_atual   INTEGER NOT NULL,
    CONSTRAINT sees_especie_uk             UNIQUE (sees_seme_id, sees_espe_id),
    CONSTRAINT sees_quantidade_inicial_ck  CHECK (sees_quantidade_inicial > 0),
    CONSTRAINT sees_quantidade_atual_ck    CHECK (sees_quantidade_atual >= 0)
);

-- Exclusão/desativação de espécie (RF15) e estufas onde há a espécie (RF13)
CREATE INDEX IF NOT EXISTS sees_espe_id_ix ON public.sees_semeadura_especie (sees_espe_id);
