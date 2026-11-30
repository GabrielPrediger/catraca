'use client';

import { useEffect, useState } from 'react';
import { api, formatarCentavos } from '@/lib/api';

type Painel = {
  confirmados: number;
  pendentes: number;
  checkins: number;
  vagasDisponiveis: number;
  receitaCents: number;
  estornados: number;
};

export function PainelECheckin({ eventId }: { eventId: string }) {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [code, setCode] = useState('');
  const [resultado, setResultado] = useState<string | null>(null);

  async function carregarPainel() {
    const res = await api<Painel>(`/events/${eventId}/painel`);
    setPainel(res.ok ? res.data : null);
  }

  useEffect(() => {
    carregarPainel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  async function fazerCheckin(e: React.FormEvent) {
    e.preventDefault();
    const res = await api<{ mensagem: string }>(`/events/${eventId}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    setResultado(res.data?.mensagem ?? 'Erro ao fazer check-in');
    setCode('');
    carregarPainel();
  }

  return (
    <div className="mt-8 space-y-8">
      <div>
        <h2 className="mb-3 text-lg font-medium">Painel</h2>
        {painel && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metrica label="Confirmados" valor={painel.confirmados} />
            <Metrica label="Pendentes" valor={painel.pendentes} />
            <Metrica label="Check-ins" valor={painel.checkins} />
            <Metrica label="Vagas disponíveis" valor={painel.vagasDisponiveis} />
            <Metrica label="Receita" valor={formatarCentavos(painel.receitaCents)} />
            <Metrica label="Estornados" valor={painel.estornados} />
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-medium">Check-in</h2>
        <form onSubmit={fazerCheckin} className="flex max-w-sm gap-2">
          <input
            placeholder="Código do ingresso"
            className="flex-1 rounded-lg border border-black/15 px-4 py-2 uppercase"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />
          <button className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
            Validar
          </button>
        </form>
        {resultado && <p className="mt-2 text-sm font-medium">{resultado}</p>}
      </div>
    </div>
  );
}

function Metrica({ label, valor }: { label: string; valor: string | number }) {
  return (
    <div className="rounded-xl border border-black/10 p-4">
      <p className="text-xs text-black/50">{label}</p>
      <p className="text-xl font-semibold">{valor}</p>
    </div>
  );
}
