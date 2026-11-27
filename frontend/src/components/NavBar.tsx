'use client';

import Link from 'next/link';
import { useSession } from '@/lib/useSession';
import { api } from '@/lib/api';

export function NavBar() {
  const user = useSession();

  async function sair() {
    await api('/auth/logout', { method: 'POST' });
    window.location.href = '/';
  }

  return (
    <header className="border-b border-black/10">
      <nav className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Catraca
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user === undefined ? null : user === null ? (
            <>
              <Link href="/login" className="hover:text-accent">
                Entrar
              </Link>
              <Link href="/cadastro" className="hover:text-accent">
                Criar conta
              </Link>
            </>
          ) : user.role === 'PARTICIPANT' ? (
            <>
              <Link href="/meus-ingressos" className="hover:text-accent">
                Meus ingressos
              </Link>
              <button onClick={sair} className="hover:text-accent">
                Sair
              </button>
            </>
          ) : (
            <>
              <Link href="/organizador" className="hover:text-accent">
                Meus eventos
              </Link>
              <button onClick={sair} className="hover:text-accent">
                Sair
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
