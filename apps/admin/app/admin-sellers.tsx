'use client';

import { useState } from 'react';
import { AdminLogoutButton } from './admin-session-actions';

export interface PendingSeller {
  id: string;
  businessName: string;
  latitude: string | null;
  longitude: string | null;
  owner: {
    id: string;
    name: string | null;
    phone: string;
    createdAt: string;
  };
  status: 'PENDING_APPROVAL';
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Data indisponível';
  return new Intl.DateTimeFormat('pt-AO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== 'object' || payload === null) return fallback;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join(' ');
  return typeof message === 'string' ? message : fallback;
}

export function AdminSellers({
  initialSellers,
  initialError,
}: {
  initialSellers: PendingSeller[];
  initialError?: string;
}) {
  const [sellers, setSellers] = useState(initialSellers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState(initialError ?? '');
  const [success, setSuccess] = useState('');

  async function approve(seller: PendingSeller) {
    setBusyId(seller.id);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(
        '/api/admin/sellers/' + encodeURIComponent(seller.id) + '/approve',
        { method: 'POST', headers: { Accept: 'application/json' } },
      );
      const payload: unknown = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(getMessage(payload, 'Não foi possível aprovar o estabelecimento.'));
      }

      setSellers((current) => current.filter((item) => item.id !== seller.id));
      setSuccess('O estabelecimento "' + seller.businessName + '" foi aprovado.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Não foi possível aprovar o estabelecimento.',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <header className="pageHeader">
        <div>
          <p>ÁREA DE ADMINISTRAÇÃO</p>
          <h1>Visão geral</h1>
          <span className="headerDescription">
            Operações administrativas reais do Gás Express Angola.
          </span>
        </div>
        <div className="headerActions">
          <span className="previewPill">Conta ADMIN</span>
          <AdminLogoutButton />
        </div>
      </header>

      <section className="notice" role="status">
        <strong>Aprovação de vendedores</strong>
        <p>
          Apenas estabelecimentos aprovados aparecem no marketplace. A aprovação fica registada no histórico de auditoria.
        </p>
      </section>

      <section className="statusGrid" aria-label="Resumo operacional">
        <article className="statusCard">
          <span className="statusLabel">Candidaturas pendentes</span>
          <strong className="statusValue">{sellers.length}</strong>
          <small>Registos reais da API</small>
        </article>
        <article className="statusCard">
          <span className="statusLabel">Autorização</span>
          <strong className="statusValue success">ADMIN</strong>
          <small>Sessão validada no backend</small>
        </article>
        <article className="statusCard">
          <span className="statusLabel">Pagamentos</span>
          <strong className="statusValue neutral">Desactivados</strong>
          <small>Integração real ainda pendente</small>
        </article>
        <article className="statusCard">
          <span className="statusLabel">Encomendas</span>
          <strong className="statusValue neutral">Desactivadas</strong>
          <small>Protegidas até conclusão do fluxo transaccional</small>
        </article>
      </section>

      <section className="tableCard">
        <div className="tableHeader">
          <div>
            <h2>Estabelecimentos por aprovar</h2>
            <p>Dados fornecidos pela API; não são registos de demonstração.</p>
          </div>
        </div>

        {success ? <p className="inlineSuccess" role="status">{success}</p> : null}
        {error ? <p className="inlineError" role="alert">{error}</p> : null}

        {sellers.length === 0 ? (
          <div className="emptyState">
            <strong>Não existem candidaturas pendentes.</strong>
            <p>Novas candidaturas serão apresentadas aqui após o registo dos vendedores.</p>
          </div>
        ) : (
          <div className="sellerList">
            {sellers.map((seller) => (
              <article className="sellerRow" key={seller.id}>
                <div className="sellerAvatar" aria-hidden="true">
                  {seller.businessName.trim().charAt(0).toUpperCase() || 'V'}
                </div>
                <div className="sellerDetails">
                  <strong>{seller.businessName}</strong>
                  <span>{seller.owner.name || 'Nome não indicado'} · {seller.owner.phone}</span>
                  <small>Candidatura: {formatDate(seller.owner.createdAt)}</small>
                  <small>
                    {seller.latitude && seller.longitude
                      ? 'Localização registada'
                      : 'Sem coordenadas registadas'}
                  </small>
                </div>
                <div className="sellerActions">
                  <span className="capabilityState">Pendente</span>
                  <button
                    className="approveAction"
                    type="button"
                    onClick={() => approve(seller)}
                    disabled={busyId !== null}
                  >
                    {busyId === seller.id ? 'A aprovar…' : 'Aprovar vendedor'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
