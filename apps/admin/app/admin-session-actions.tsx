'use client';

import { useState } from 'react';

export function AdminLogoutButton() {
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.replace('/');
    }
  }

  return (
    <button className="secondaryAction" type="button" onClick={logout} disabled={busy}>
      {busy ? 'A terminar sessão…' : 'Terminar sessão'}
    </button>
  );
}
