import { Especie, Estacao } from '../interface/especie';
import { Estufa } from '../interface/estufa';
import { Item } from '../interface/item';
import { Semeadura } from '../interface/semeadura';
import { hoje } from '../utils/data';
import { estacaoDaData } from '../utils/estacao';
import { EspecieService } from './especie.service';
import { EstufaService } from './estufa.service';
import { ItemService } from './item.service';
import { SemeaduraService } from './semeadura.service';

/** RF60: semeadura sem registro de condição há este número de dias (ou mais) aparece no painel. */
export const DIAS_SEM_ACOMPANHAMENTO = 15;
const LIMITE_LISTA = 8;

interface Bloco<T> {
    total: number;
    itens: T[];   // os primeiros LIMITE_LISTA; o total leva ao "Ver todos"
}

export interface Painel {
    estacao_atual: Estacao;
    semeaduras_ruins: Bloco<Semeadura>;        // RF59
    sem_acompanhamento: Bloco<Semeadura> & { dias: number }; // RF60
    cultivaveis: Bloco<Especie>;               // RF61
    estufas: Estufa[];                         // RF62
    itens_zerados: Bloco<Item>;                // RF63
}

const bloco = <T>(lista: T[], limite = LIMITE_LISTA): Bloco<T> => ({ total: lista.length, itens: lista.slice(0, limite) });

/**
 * Página inicial com as consultas rápidas que seriam feitas pelo bot (RFB09, RFB11, RFB12, RFB13):
 * o que precisa de atenção, o que dá para plantar agora e o resumo das estufas e do inventário.
 */
export class PainelService {
    public async obter(): Promise<Painel> {
        const [ruins, atrasadas, cultivaveis, estufas, zerados] = await Promise.all([
            new SemeaduraService().listar({ condicao: 'ruim' }),
            new SemeaduraService().listar({ semAcompanhamentoDias: DIAS_SEM_ACOMPANHAMENTO }),
            new EspecieService().listar({ estacao: 'agora' }),
            new EstufaService().listar(),
            new ItemService().listar({ saldoZerado: true }),
        ]);

        // Mais antigas sem acompanhamento primeiro (as que mais precisam de visita)
        const ultimoRegistro = (s: Semeadura) => s.condicao_atual?.data ?? s.data;
        atrasadas.sort((a, b) => ultimoRegistro(a).localeCompare(ultimoRegistro(b)));

        return {
            estacao_atual: estacaoDaData(hoje()),
            semeaduras_ruins: bloco(ruins),
            sem_acompanhamento: { ...bloco(atrasadas), dias: DIAS_SEM_ACOMPANHAMENTO },
            cultivaveis: bloco(cultivaveis, 24),
            estufas,
            itens_zerados: bloco(zerados),
        };
    }
}
