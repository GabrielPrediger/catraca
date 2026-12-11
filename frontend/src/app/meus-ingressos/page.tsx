'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/useSession';
import { api, STATUS_LABEL, formatarData } from '@/lib/api';

type Ticket = {
  ticketId: string;
  code: string;
  status: string;
  checkedIn: boolean;
  event: { id: string; name: string; startsAt: string };
};

export default function MeusIngressosPage() {
  const router = useRouter();
  const user = useSession();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);

  useEffect(() => {
    // Sem isso, um visitante deslogado recebe 401 (um objeto `{error}`, não um array) de
    // `/me/tickets`, e `tickets.map` quebraria a página (achado da avaliação independente de F04)
    // — mesma guarda já usada em `/eventos/[id]/comprar`.
    if (user === null) {
      router.replace('/login');
      return;
    }
    if (user === undefined) return;
    api<Ticket[]>('/me/tickets').then((res) => setTickets(res.ok ? res.data : []));
  }, [user, router]);

  if (user === null) return null;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Meus ingressos</h1>
      {tickets?.length === 0 && <p className="text-sm text-black/50">Você ainda não comprou nenhum ingresso.</p>}
      <div className="space-y-3">
        {tickets?.map((t) => (
          <div key={t.ticketId} className="rounded-xl border border-black/10 p-4">
            <div className="flex items-center justify-between">
              <span className="font-medium">{t.event.name}</span>
              <span className="rounded-full bg-black/5 px-3 py-1 text-xs">
                {STATUS_LABEL[t.status] ?? t.status}
              </span>
            </div>
            <p className="mt-1 text-sm text-black/60">{formatarData(t.event.startsAt)}</p>
            <p className="mt-2 font-mono text-sm">{t.code}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
