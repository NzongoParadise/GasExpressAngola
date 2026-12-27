export const dynamic = 'force-dynamic';

type ApiStatus = 'ready' | 'unavailable';

async function getApiStatus(): Promise<ApiStatus> {
  const apiUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}/health/ready`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return 'unavailable';
    const payload: unknown = await response.json();
    if (typeof payload !== 'object' || payload === null) return 'unavailable';

    return (payload as { status?: string }).status === 'ready' ? 'ready' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

const modules = [
  'Encomendas',
  'Vendedores',
  'Estafetas',
  'Produtos',
  'Pagamentos',
  'Relatórios',
];

export default async function Dashboard() {
  const apiStatus = await getApiStatus();

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandMark">G</span>
          <strong>Gás Express</strong>
        </div>

        <nav aria-label="Navegação administrativa">
          <div className="navActive" aria-current="page">Dashboard</div>
          {modules.map((item) => (
            <div className="navDisabled" key={item} aria-disabled="true">
              <span>{item}</span>
              <small>Em preparação</small>
            </div>
          ))}
        </nav>

        <div className="sidebarFooter">
          <span className="sidebarFooterDot" />
          <span>Autenticação administrativa pendente</span>
        </div>
      </aside>

      <section className="content">
        <header className="pageHeader">
          <div>
            <p>ÁREA DE ADMINISTRAÇÃO</p>
            <h1>Visão geral</h1>
            <span className="headerDescription">Estado técnico dos serviços do Gás Express Angola.</span>
          </div>
          <span className="previewPill">Pré-visualização</span>
        </header>

        <section className="notice" role="status">
          <strong>Painel em desenvolvimento</strong>
          <p>
            Esta versão ainda não está ligada aos dados operacionais nem dispõe de autenticação
            administrativa. Não apresenta métricas ou encomendas fictícias como se fossem reais.
          </p>
        </section>

        <section className="statusGrid" aria-label="Estado dos serviços">
          <article className="statusCard">
            <span className="statusLabel">API e base de dados</span>
            <strong className={apiStatus === 'ready' ? 'statusValue success' : 'statusValue warning'}>
              {apiStatus === 'ready' ? 'Disponíveis' : 'Indisponíveis'}
            </strong>
            <small>{apiStatus === 'ready' ? 'Verificação /health/ready' : 'Sem ligação ao serviço de prontidão'}</small>
          </article>
          <article className="statusCard">
            <span className="statusLabel">Autenticação</span>
            <strong className="statusValue neutral">Em implementação</strong>
            <small>Sem sessão administrativa</small>
          </article>
          <article className="statusCard">
            <span className="statusLabel">Encomendas</span>
            <strong className="statusValue neutral">Desactivadas</strong>
            <small>Aguardam autenticação e stock transaccional</small>
          </article>
          <article className="statusCard">
            <span className="statusLabel">Pagamentos</span>
            <strong className="statusValue neutral">Não integrados</strong>
            <small>Sem transacções reais activas</small>
          </article>
        </section>

        <section className="tableCard">
          <div className="tableHeader">
            <div>
              <h2>Próximas capacidades</h2>
              <p>Módulos que serão activados após a implementação dos serviços seguros.</p>
            </div>
          </div>
          <div className="capabilityList">
            <div><span className="capabilityNumber">01</span><div><strong>Gestão de vendedores</strong><p>Registo, validação documental, aprovação e suspensão.</p></div><span className="capabilityState">Pendente</span></div>
            <div><span className="capabilityNumber">02</span><div><strong>Catálogo e inventário</strong><p>Produtos, preços, movimentos e disponibilidade real.</p></div><span className="capabilityState">Pendente</span></div>
            <div><span className="capabilityNumber">03</span><div><strong>Operações e entregas</strong><p>Atribuição de estafetas, estados, prova de entrega e incidentes.</p></div><span className="capabilityState">Pendente</span></div>
            <div><span className="capabilityNumber">04</span><div><strong>Pagamentos e reconciliação</strong><p>Confirmação por fornecedor, webhooks, reembolsos e liquidações.</p></div><span className="capabilityState">Pendente</span></div>
          </div>
        </section>
      </section>
    </main>
  );
}
