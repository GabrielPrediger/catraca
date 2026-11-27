'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

export type SessionUser = { id: string; role: 'PARTICIPANT' | 'ORGANIZER'; email: string };

export function useSession() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
    api('/auth/me').then((res) => {
      if (!mounted) return;
      setUser(res.ok ? res.data.user : null);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return user; // undefined = carregando, null = deslogado, objeto = logado
}
