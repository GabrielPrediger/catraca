'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

export default function CadastroPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const res = await api('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) {
      setErro(res.data?.message ?? 'Não foi possível criar a conta');
      return;
    }
    window.location.href = '/';
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Criar conta</h1>
      <form onSubmit={cadastrar} className="space-y-4">
        <input
          placeholder="Nome"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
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
          placeholder="Senha (mín. 6 caracteres)"
          className="w-full rounded-lg border border-black/15 px-4 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
        />
        {erro && <p className="text-sm text-red-600">{erro}</p>}
        <button className="w-full rounded-lg bg-accent px-4 py-2 font-medium text-white">
          Criar conta
        </button>
      </form>
    </div>
  );
}
