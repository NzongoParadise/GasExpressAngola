'use client';

import { FormEvent, useState } from 'react';
import { AdminLogoutButton } from './admin-session-actions';

export interface CatalogProduct {
  id: string;
  name: string;
  capacityKg: string;
  active: boolean;
  sellerCount: number;
}

function readMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== 'object' || payload === null) return fallback;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join(' ');
  return typeof message === 'string' ? message : fallback;
}

export function AdminCatalog({
  initialProducts,
  initialError,
}: {
  initialProducts: CatalogProduct[];
  initialError?: string;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [name, setName] = useState('');
  const [capacityKg, setCapacityKg] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [error, setError] = useState(initialError ?? '');
  const [success, setSuccess] = useState('');

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, capacityKg }),
      });
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(readMessage(payload, 'Não foi possível criar o produto.'));
      }

      const created = payload as CatalogProduct;
      setProducts((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-AO')));
      setName('');
      setCapacityKg('');
      setSuccess('Produto criado no catálogo.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar o produto.');
    } finally {
      setBusy(false);
    }
  }

  async function setProductActive(product: CatalogProduct, active: boolean) {
    setBusyProductId(product.id);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/admin/catalog/' + encodeURIComponent(product.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ active }),
      });
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(readMessage(payload, 'Não foi possível actualizar o produto.'));
      }

      const updated = payload as CatalogProduct;
      setProducts((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSuccess(
        active
          ? 'Produto activado; os vendedores podem voltar a adicioná-lo.'
          : 'Produto desactivado; deixa de aparecer para novas vendas.',
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível actualizar o produto.');
    } finally {
      setBusyProductId(null);
    }
  }

  return (
    <>
      <header className="pageHeader">
        <div>
          <p>ÁREA DE ADMINISTRAÇÃO</p>
          <h1>Catálogo global</h1>
          <span className="headerDescription">
            Defina os tipos e capacidades de botijas que os vendedores podem comercializar.
          </span>
        </div>
        <div className="headerActions">
          <span className="previewPill">Conta ADMIN</span>
          <AdminLogoutButton />
        </div>
      </header>

      <section className="notice" role="status">
        <strong>Catálogo de produtos</strong>
        <p>
          O catálogo define produtos e capacidades, não preços de venda. Cada vendedor define o seu próprio preço em Kz.
        </p>
      </section>

      <section className="tableCard catalogCreateCard">
        <div className="tableHeader">
          <h2>Adicionar produto ao catálogo</h2>
          <p>Use a designação e capacidade aprovadas para o produto comercial.</p>
        </div>
        <form className="catalogCreateForm" onSubmit={createProduct}>
          <label>
            Nome do produto
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Botija de gás"
              minLength={2}
              maxLength={100}
              required
              disabled={busy}
            />
          </label>
          <label>
            Capacidade (kg)
            <input
              value={capacityKg}
              onChange={(event) => setCapacityKg(event.target.value)}
              placeholder="Ex.: 13"
              inputMode="decimal"
              pattern="(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?"
              required
              disabled={busy}
            />
          </label>
          <button className="primaryAction" type="submit" disabled={busy}>
            {busy ? 'A guardar…' : 'Criar produto'}
          </button>
        </form>
        {success ? <p className="inlineSuccess" role="status">{success}</p> : null}
        {error ? <p className="inlineError" role="alert">{error}</p> : null}
      </section>

      <section className="tableCard">
        <div className="tableHeader">
          <h2>Produtos registados</h2>
          <p>{products.length} produto(s) no catálogo, incluindo os desactivados.</p>
        </div>
        {products.length === 0 ? (
          <div className="emptyState">
            <strong>O catálogo ainda está vazio.</strong>
            <p>Crie os produtos comerciais aprovados para permitir que os vendedores os associem.</p>
          </div>
        ) : (
          <div className="catalogList">
            {products.map((product) => (
              <article className="catalogRow" key={product.id}>
                <div className="catalogProductMark" aria-hidden="true">G</div>
                <div className="catalogProductDetails">
                  <strong>{product.name}</strong>
                  <span>{product.capacityKg} kg · {product.sellerCount} estabelecimento(s)</span>
                </div>
                <span className={product.active ? 'catalogStatus active' : 'catalogStatus inactive'}>
                  {product.active ? 'Activo' : 'Inactivo'}
                </span>
                <button
                  className="secondaryAction"
                  type="button"
                  onClick={() => setProductActive(product, !product.active)}
                  disabled={busyProductId !== null}
                >
                  {busyProductId === product.id
                    ? 'A actualizar…'
                    : product.active ? 'Desactivar' : 'Activar'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
