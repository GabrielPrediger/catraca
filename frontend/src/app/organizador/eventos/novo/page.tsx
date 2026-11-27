'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function NovoEventoPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    startsAt: '',
    location: '',
    capacity: 10,
    priceCents: 0,
  });
  const [erro, setErro] = useState<string | null>(null);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const res = await api('/events', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        startsAt: new Date(form.startsAt).toISOString(),
      }),
    });
    if (!res.ok) {
      setErro('Não foi possível criar o evento — confira a data (precisa ser no futuro)');
      return;
    }
    router.push(`/organizador/eventos/${res.data.id}`);
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Novo evento</h1>
      <form onSubmit={criar} className="space-y-4">
        <input
          placeholder="Nome do evento"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <input
          type="datetime-local"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={form.startsAt}
          onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
          required
        />
        <input
          placeholder="Local"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={form.location}
          onChange={(e) => setForm({ ...form, location: e.target.value })}
          required
        />
        <input
          type="number"
          min={1}
          placeholder="Lotação"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
          required
        />
        <input
          type="number"
          min={1}
          placeholder="Preço (em centavos)"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={form.priceCents}
          onChange={(e) => setForm({ ...form, priceCents: Number(e.target.value) })}
          required
        />
        {erro && <p className="text-sm text-red-600">{erro}</p>}
        <button className="w-full rounded-lg bg-accent px-4 py-2 font-medium text-white">
          Criar (como rascunho)
        </button>
      </form>
    </div>
  );
}
