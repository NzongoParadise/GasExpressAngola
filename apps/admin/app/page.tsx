import { AdminLoginForm } from './admin-login-form';
import { AdminLogoutButton } from './admin-session-actions';
import { AdminSellers, PendingSeller } from './admin-sellers';
import {
  getAdminSessionToken,
  getApiBaseUrl,
} from '../lib/server-api';
import './globals.css';

export const dynamic = 'force-dynamic';

type ApiUser = {
  id: string;
  phone: string;
  name: string | null;
  roles: string[];
};

async function getApiReady(): Promise<boolean> {
  try {
    const response = await fetch(getApiBaseUrl() + '/health/ready', {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return false;
    const payload: unknown = await response.json();
    return (
      typeof payload === 'object' &&
      payload !== null &&
      (payload as { status?: string }).status === 'ready'
    );
  } catch {
    return false;
  }
}

async function getCurrentUser(token: string): Promise<ApiUser | null> {
  try {
    const response = await fetch(getApiBaseUrl() + '/auth/me', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) return null;
    const payload: unknown = await response.json();
    if (typeof payload !== 'object' || payload === null) return null;

    const user = (payload as { user?: unknown }).user;
    if (typeof user !== 'object' || user === null) return null;

    const candidate = user as Record<string, unknown>;
    if (
      typeof candidate.id !== 'string' ||
      typeof candidate.phone !== 'string' ||
      !Array.isArray(candidate.roles)
    ) {
      return null;
    }

    return candidate as unknown as ApiUser;
  } catch {
    return null;
  }
}

async function getPendingSellers(token: string): Promise<{
  sellers: PendingSeller[];
  error?: string;
}> {
  try {
    const response = await fetch(getApiBaseUrl() + '/admin/sellers/pending', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    const payload: unknown = await response.json().catch(() => []);
    if (!response.ok) {
      const message =
        typeof payload === 'object' && payload !== null
          ? (payload as { message?: unknown }).message
          : undefined;
      return {
        sellers: [],
        error: typeof message === 'string' ? message : 'Não foi possível carregar as candidaturas.',
      };
    }

    return { sellers: Array.isArray(payload) ? (payload as PendingSeller[]) : [] };
  } catch {
    return {
      sellers: [],
      error: 'A API não está disponível para consultar as candidaturas.',
    };
  }
}

export default async function Dashboard() {
  const [apiReady, token] = await Promise.all([
    getApiReady(),
    getAdminSessionToken(),
  ]);

  if (!token) {
    return (
      <main className="loginPage">
        <AdminLoginForm />
        <p className="serviceHint">
          API e base de dados: {apiReady ? 'Disponíveis' : 'Indisponíveis'}
        </p>
      </main>
    );
  }

  const user = await getCurrentUser(token);
  if (!user) {
    return (
      <main className="loginPage">
        <AdminLoginForm initialMessage="A sessão expirou ou foi revogada. Entre novamente." />
      </main>
    );
  }

  if (!user.roles.includes('ADMIN')) {
    return (
      <main className="loginPage">
        <section className="accessDeniedCard">
          <p className="eyebrow">ACESSO RESTRITO</p>
          <h1 className="loginTitle">Sem permissões administrativas</h1>
          <p className="loginDescription">
            A conta {user.phone} está autenticada, mas não tem o papel ADMIN. A administração não pode ser activada pelo registo público.
          </p>
          <AdminLogoutButton />
        </section>
      </main>
    );
  }

  const { sellers, error } = await getPendingSellers(token);

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandMark">G</span>
          <strong>Gás Express</strong>
        </div>
        <nav aria-label="Navegação administrativa">
          <div className="navActive" aria-current="page">Visão geral</div>
          <div className="navDisabled"><span>Vendedores</span><small>Activo</small></div>
          <div className="navDisabled"><span>Encomendas</span><small>Bloqueado</small></div>
          <div className="navDisabled"><span>Estafetas</span><small>Em preparação</small></div>
          <div className="navDisabled"><span>Catálogo</span><small>Em preparação</small></div>
          <div className="navDisabled"><span>Pagamentos</span><small>Não integrado</small></div>
          <div className="navDisabled"><span>Auditoria</span><small>API disponível</small></div>
        </nav>
        <div className="sidebarFooter">
          <span className="sidebarFooterDot" />
          <span>Sessão administrativa validada</span>
        </div>
      </aside>

      <section className="content">
        <AdminSellers initialSellers={sellers} initialError={error} />
        <div className="systemFooter">
          API e base de dados: {apiReady ? 'Disponíveis' : 'Indisponíveis'} · Conta: {user.name || user.phone}
        </div>
      </section>
    </main>
  );
}
