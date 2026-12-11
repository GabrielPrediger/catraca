'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from '@/lib/useSession';
import { api } from '@/lib/api';

export default function ComprarPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const user = useSession();
  const [cardNumber, setCardNumber] = useState('');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  if (user === null) {
    router.replace('/login');
    return null;
  }

  async function comprar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setMensagem(null);
    const res = await api('/me/purchases', {
      method: 'POST',
      body: JSON.stringify({ eventId: params.id, cardNumber }),
    });
    if (res.status === 409) {
      setErro('Ingressos esgotados');
      return;
    }
    if (!res.ok) {
      setErro('Não foi possível concluir a compra');
      return;
    }
    setMensagem(`Compra registrada! Código do ingresso: ${res.data.code}. Acompanhe o status em "Meus ingressos".`);
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Finalizar compra</h1>
      {mensagem ? (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">{mensagem}</p>
      ) : (
        <form onSubmit={comprar} className="space-y-4">
          <input
            placeholder="Número do cartão (16 dígitos)"
            className="w-full rounded-lg border border-black/15 px-4 py-2"
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value)}
            maxLength={16}
            required
          />
          {erro && <p className="text-sm text-red-600">{erro}</p>}
          <button className="w-full rounded-lg bg-accent px-4 py-2 font-medium text-white">
            Comprar
          </button>
        </form>
      )}
    </div>
  );
}
