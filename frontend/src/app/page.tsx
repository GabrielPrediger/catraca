'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, formatarCentavos, formatarData } from '@/lib/api';

type EventoVitrine = {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  priceCents: number;
  availableSeats: number;
};

export default function VitrinePage() {
  const [eventos, setEventos] = useState<EventoVitrine[] | null>(null);

  useEffect(() => {
    api<EventoVitrine[]>('/vitrine/events').then((res) => setEventos(res.data ?? []));
  }, []);

  return (
    <div>
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">Eventos</h1>
      {eventos === null && <p className="text-sm text-black/50">Carregando...</p>}
      {eventos?.length === 0 && <p className="text-sm text-black/50">Nenhum evento no momento.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {eventos?.map((e) => (
          <div key={e.id} className="rounded-xl border border-black/10 p-5">
            <h2 className="font-medium">{e.name}</h2>
            <p className="mt-1 text-sm text-black/60">{e.location}</p>
            <p className="text-sm text-black/60">{formatarData(e.startsAt)}</p>
            <p className="mt-3 font-medium">{formatarCentavos(e.priceCents)}</p>
            {e.availableSeats > 0 ? (
              <Link
                href={`/eventos/${e.id}/comprar`}
                className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
              >
                Comprar
              </Link>
            ) : (
              <p className="mt-4 text-sm font-medium text-black/50">Ingressos esgotados</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
