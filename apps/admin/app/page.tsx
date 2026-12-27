const metrics = [
  ['Encomendas hoje', '48', '+12%'],
  ['Vendas', '480.000 Kz', '+8%'],
  ['Motoqueiros ativos', '16', '4 em rota'],
  ['A aguardar aprovação', '7', '5 vendedores'],
];

const orders = [
  ['GE-1048', 'Maria Costa', 'Posto Central', '12 kg', 'PENDENTE'],
  ['GE-1047', 'João Manuel', 'Super Gás Talatona', '6 kg', 'ACEITE'],
  ['GE-1046', 'Ana Silva', 'Posto Central', '12 kg', 'CONCLUÍDA'],
];

export default function Dashboard() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brandMark">G</span><strong>Gás Express</strong></div>
        <nav>
          {['Dashboard', 'Encomendas', 'Vendedores', 'Motoqueiros', 'Produtos', 'Pagamentos', 'Relatórios'].map((item, index) => (
            <a className={index === 0 ? 'active' : ''} href="#" key={item}>{item}</a>
          ))}
        </nav>
        <button className="logout">Terminar sessão</button>
      </aside>
      <section className="content">
        <header><div><p>VISÃO GERAL</p><h1>Bom dia, Administrador</h1></div><button className="avatar">AC</button></header>
        <div className="metrics">
          {metrics.map(([title, value, trend]) => (
            <article key={title}><span>{title}</span><strong>{value}</strong><small>{trend}</small></article>
          ))}
        </div>
        <article className="tableCard">
          <div className="tableHeader"><div><h2>Encomendas recentes</h2><p>Últimas movimentações da plataforma</p></div><button>Ver todas</button></div>
          <table>
            <thead><tr>{['ID', 'Cliente', 'Vendedor', 'Produto', 'Estado'].map((value) => <th key={value}>{value}</th>)}</tr></thead>
            <tbody>{orders.map((row) => <tr key={row[0]}>{row.map((value, i) => <td key={value}>{i === 4 ? <span className={`status ${value.toLowerCase()}`}>{value}</span> : value}</td>)}</tr>)}</tbody>
          </table>
        </article>
      </section>
    </main>
  );
}
