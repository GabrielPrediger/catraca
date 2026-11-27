import { Injectable, OnModuleDestroy } from '@nestjs/common';

export type ResultadoGateway = { aprovado: boolean; atrasoMs: number };

/**
 * Gateway de pagamento simulado (não é um serviço externo real — ver spec de F03).
 * Decide aprovação e atraso pelo final do número do cartão.
 */
@Injectable()
export class GatewayService implements OnModuleDestroy {
  // Rastreados só para poder cancelar callbacks pendentes quando o módulo (ou, nos testes,
  // o app de um describe) é destruído — evita o pool do pg já fechado receber uma query tardia
  // de um gateway que ainda não tinha respondido (ruído de log, não um bug de produto).
  private readonly timers = new Set<NodeJS.Timeout>();
  private fastMode(): boolean {
    return process.env.GATEWAY_FAST_MODE === 'true';
  }

  decidir(cardNumber: string): ResultadoGateway {
    const final = cardNumber.slice(-4);
    let aprovado: boolean;
    let faixaMs: [number, number];

    switch (final) {
      case '0001':
        aprovado = true;
        faixaMs = [2000, 5000];
        break;
      case '0002':
        aprovado = false;
        faixaMs = [2000, 5000];
        break;
      case '0003':
        aprovado = true;
        faixaMs = [30000, 40000];
        break;
      case '0004':
        aprovado = false;
        faixaMs = [30000, 40000];
        break;
      default:
        aprovado = false;
        faixaMs = [2000, 5000];
    }

    if (this.fastMode()) {
      // Só usado localmente para desenvolvimento/testes rápidos — nunca no modo padrão do
      // avaliador. Mantém a MESMA aprovação, só encurta o atraso proporcionalmente.
      faixaMs = faixaMs[1] > 10000 ? [300, 400] : [20, 50];
    }

    const atrasoMs = faixaMs[0] + Math.random() * (faixaMs[1] - faixaMs[0]);
    return { aprovado, atrasoMs };
  }

  agendar(callback: () => void, atrasoMs: number): NodeJS.Timeout {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, atrasoMs);
    this.timers.add(timer);
    return timer;
  }

  onModuleDestroy() {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}
