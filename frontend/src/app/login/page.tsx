'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!res.ok) {
      setErro('Credenciais inválidas');
      return;
    }
    window.location.href = res.data.user.role === 'ORGANIZER' ? '/organizador' : '/';
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Entrar</h1>
      <form onSubmit={entrar} className="space-y-4">
        <input
          type="email"
          placeholder="E-mail"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Senha"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {erro && <p className="text-sm text-red-600">{erro}</p>}
        <button className="w-full rounded-lg bg-accent px-4 py-2 font-medium text-white">
          Entrar
        </button>
      </form>
    </div>
  );
}
