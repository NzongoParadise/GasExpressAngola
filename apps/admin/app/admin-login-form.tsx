'use client';

import { FormEvent, useState } from 'react';

function readMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== 'object' || payload === null) return fallback;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join(' ');
  return typeof message === 'string' ? message : fallback;
}

export function AdminLoginForm({ initialMessage }: { initialMessage?: string }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialMessage ?? '');
  const [error, setError] = useState('');

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const payload: unknown = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(readMessage(payload, 'Não foi possível pedir o código.'));
      }

      const developmentCode =
        typeof payload === 'object' && payload !== null
          ? (payload as { developmentCode?: unknown }).developmentCode
          : undefined;

      setRequested(true);
      setMessage(
        typeof developmentCode === 'string'
          ? 'Código de desenvolvimento: ' + developmentCode
          : readMessage(payload, 'Código solicitado. Verifique as suas mensagens.'),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível pedir o código.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ phone, code }),
      });
      const payload: unknown = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(readMessage(payload, 'Não foi possível validar o código.'));
      }

      window.location.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível validar o código.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="loginShell">
      <section className="loginCard">
        <div className="loginBrand">
          <span className="brandMark">G</span>
          <div>
            <strong>Gás Express</strong>
            <small>Administração</small>
          </div>
        </div>

        <p className="eyebrow">ACESSO RESTRITO</p>
        <h1 className="loginTitle">Entrar no painel</h1>
        <p className="loginDescription">
          Acesso exclusivo a contas previamente autorizadas pela administração.
        </p>

        {!requested ? (
          <form className="loginForm" onSubmit={requestCode}>
            <label htmlFor="admin-phone">Telefone de administrador</label>
            <input
              id="admin-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="+244 923 456 789"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              minLength={9}
              maxLength={24}
              required
              disabled={busy}
            />
            <button className="primaryAction" type="submit" disabled={busy || phone.trim().length < 9}>
              {busy ? 'A pedir código…' : 'Enviar código de acesso'}
            </button>
          </form>
        ) : (
          <form className="loginForm" onSubmit={verifyCode}>
            <p className="loginDescription">
              Introduza o código de seis dígitos enviado para <strong>{phone}</strong>.
            </p>
            <label htmlFor="admin-otp">Código de confirmação</label>
            <input
              id="admin-otp"
              type="text"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              disabled={busy}
            />
            <button className="primaryAction" type="submit" disabled={busy || !/^\d{6}$/.test(code)}>
              {busy ? 'A validar…' : 'Confirmar acesso'}
            </button>
            <button
              className="textAction"
              type="button"
              disabled={busy}
              onClick={() => {
                setRequested(false);
                setCode('');
                setError('');
                setMessage('');
              }}
            >
              Alterar telefone
            </button>
          </form>
        )}

        {message ? <p className="formMessage" role="status">{message}</p> : null}
        {error ? <p className="formError" role="alert">{error}</p> : null}

        <p className="loginFootnote">
          Não existe registo público de administradores. A conta tem de ser provisionada e autorizada pela equipa técnica.
        </p>
      </section>
    </main>
  );
}
