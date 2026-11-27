'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, formatarCentavos } from '@/lib/api';

type Evento = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  priceCents: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
};

export default function GestaoEventoPage() {
  const params = useParams<{ id: string }>();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  async function carregar() {
    const res = await api<Evento>(`/events/${params.id}`);
    setEvento(res.ok ? res.data : null);
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function publicar() {
    await api(`/events/${params.id}/publish`, { method: 'POST' });
    carregar();
  }

  async function cancelar() {
    if (!confirm('Cancelar este evento é irreversível. Confirma?')) return;
    await api(`/events/${params.id}/cancel`, { method: 'POST' });
    setMensagem('Evento cancelado.');
    carregar();
  }

  if (!evento) return <p className="text-sm text-black/50">Carregando...</p>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{evento.name}</h1>
          <p className="text-sm text-black/60">
            {evento.location} · {formatarCentavos(evento.priceCents)} · lotação {evento.capacity}
          </p>
        </div>
        <span className="rounded-full bg-black/5 px-3 py-1 text-xs uppercase tracking-wide">
          {evento.status}
        </span>
      </div>

      {evento.status === 'DRAFT' && (
        <button
          onClick={publicar}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          Publicar
        </button>
      )}
      {evento.status === 'PUBLISHED' && (
        <button
          onClick={cancelar}
          className="rounded-lg border border-red-600 px-4 py-2 text-sm font-medium text-red-600"
        >
          Cancelar evento
        </button>
      )}
      {mensagem && <p className="mt-3 text-sm text-black/60">{mensagem}</p>}

      {/* F06 — painel e check-in entram abaixo, importados como componente (ver spec de F06). */}
    </div>
  );
}
