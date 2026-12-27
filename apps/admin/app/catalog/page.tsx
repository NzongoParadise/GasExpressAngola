import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminCatalog, type CatalogProduct } from '../admin-catalog';
import { AdminLogoutButton } from '../admin-session-actions';
import {
  getAdminSessionToken,
  getApiBaseUrl,
} from '../../lib/server-api';

export const dynamic = 'force-dynamic';

async function isAdmin(token: string): Promise<boolean> {
  try {
    const response = await fetch(getApiBaseUrl() + '/auth/me', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      cache: 'no-store',
    });
    if (!response.ok) return false;
    const payload = await response.json();
    return Array.isArray(payload?.user?.roles) && payload.user.roles.includes('ADMIN');
  } catch {
    return false;
  }
}

async function loadCatalog(token: string): Promise<{
  products: CatalogProduct[];
  error?: string;
}> {
  try {
    const response = await fetch(getApiBaseUrl() + '/admin/catalog/products', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.message;
      return {
        products: [],
        error: typeof message === 'string' ? message : 'Não foi possível carregar o catálogo.',
      };
    }
    return { products: Array.isArray(payload) ? (payload as CatalogProduct[]) : [] };
  } catch {
    return { products: [], error: 'A API não está disponível para consultar o catálogo.' };
  }
}

export default async function CatalogPage() {
  const token = await getAdminSessionToken();
  if (!token || !(await isAdmin(token))) redirect('/');

  const { products, error } = await loadCatalog(token);

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandMark">G</span>
          <strong>Gás Express</strong>
        </div>
        <nav aria-label="Navegação administrativa">
          <Link className="navDisabled" href="/">Visão geral</Link>
          <Link className="navDisabled" href="/">Vendedores</Link>
          <div className="navActive" aria-current="page">Catálogo</div>
          <div className="navDisabled" aria-disabled="true"><span>Encomendas</span><small>Bloqueado</small></div>
          <div className="navDisabled" aria-disabled="true"><span>Estafetas</span><small>Em preparação</small></div>
          <div className="navDisabled" aria-disabled="true"><span>Pagamentos</span><small>Não integrado</small></div>
        </nav>
        <div className="sidebarFooter">
          <span className="sidebarFooterDot" />
          <span>Sessão administrativa validada</span>
        </div>
      </aside>
      <section className="content">
        <AdminCatalog initialProducts={products} initialError={error} />
        <div className="systemFooter">
          <Link href="/">Voltar à visão geral</Link>
          <AdminLogoutButton />
        </div>
      </section>
    </main>
  );
}
