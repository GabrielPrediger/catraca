'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, formatarData } from '@/lib/api';

type Evento = { id: string; name: string; startsAt: string; status: string };

export default function OrganizadorPage() {
  const [eventos, setEventos] = useState<Evento[] | null>(null);

  useEffect(() => {
    api<Evento[]>('/events').then((res) => setEventos(res.ok ? res.data : []));
  }, []);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Meus eventos</h1>
        <Link
          href="/organizador/eventos/novo"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          Novo evento
        </Link>
      </div>
      <div className="space-y-3">
        {eventos?.map((e) => (
          <Link
            key={e.id}
            href={`/organizador/eventos/${e.id}`}
            className="block rounded-xl border border-black/10 p-4 hover:border-accent"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{e.name}</span>
              <span className="text-xs uppercase tracking-wide text-black/50">{e.status}</span>
            </div>
            <p className="mt-1 text-sm text-black/60">{formatarData(e.startsAt)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
