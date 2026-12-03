
import React, { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

async function request(path, opts = {}) {
  const token = localStorage.getItem('medigest_token');

  const res = await fetch(API + path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {})
    }
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.erro || 'Falha na comunicação com o servidor.');
  }

  return data;
}

const money = v =>
  Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });

const date = v =>
  v
    ? new Date(v).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    : '—';

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErro('');
    setBusy(true);

    try {
      const d = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, senha })
      });

      localStorage.setItem('medigest_token', d.token);
      localStorage.setItem('medigest_user', JSON.stringify(d.usuario));

      onLogin(d.usuario);
    } catch (e) {
      setErro(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand-mark">
          <i className="bi bi-heart-pulse-fill" />
        </div>

        <h2>MediGest</h2>
        <p className="muted">Gestão inteligente para sua clínica</p>

        <form onSubmit={submit}>
          <label className="form-label">E-mail</label>
          <input
            className="form-control mb-3"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            placeholder="seu@email.com"
          />

          <label className="form-label">Senha</label>
          <input
            className="form-control mb-3"
            type="password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            required
            placeholder="Sua senha"
          />

          {erro && (
            <div className="alert alert-danger py-2">
              {erro}
            </div>
          )}

          <button className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Entrando...' : 'Entrar no sistema'}
          </button>
        </form>

        <small className="muted d-block mt-4">
          Acesso restrito à equipe autorizada.
        </small>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('medigest_user'));
    } catch {
      return null;
    }
  });

  const [page, setPage] = useState('dashboard');
  const [toast, setToast] = useState('');
  const [refresh, setRefresh] = useState(0);

  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(''), 3500);
  }

  function logout() {
    localStorage.removeItem('medigest_token');
    localStorage.removeItem('medigest_user');
    setUser(null);
  }

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  const nav = [
    ['dashboard', 'Visão geral', 'bi-grid-1x2'],
    ['pacientes', 'Pacientes', 'bi-people'],
    ['medicos', 'Médicos', 'bi-person-badge'],
    ['consultas', 'Agenda e consultas', 'bi-calendar2-week'],
    ['atendimentos', 'Atendimentos', 'bi-clipboard2-pulse'],
    ['pagamentos', 'Financeiro', 'bi-wallet2'],
    ['relatorios', 'Relatórios', 'bi-bar-chart-line']
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark small">
            <i className="bi bi-heart-pulse-fill" />
          </span>

          <span>
            MediGest
            <small>CLÍNICA MÉDICA</small>
          </span>
        </div>

        <div className="side-label">MENU PRINCIPAL</div>

        {nav.map(n => (
          <button
            key={n[0]}
            className={`nav-link ${page === n[0] ? 'active' : ''}`}
            onClick={() => setPage(n[0])}
          >
            <i className={`bi ${n[2]}`} />
            {n[1]}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="user-chip">
            <div className="avatar">{user.nome?.[0] || 'U'}</div>

            <div className="user-info">
              <b>{user.nome}</b>
              <small>{user.perfil}</small>
            </div>

            <button className="logout" title="Sair" onClick={logout}>
              <i className="bi bi-box-arrow-right" />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="muted small">PAINEL DE CONTROLE</span>
            <h5>{nav.find(n => n[0] === page)?.[1]}</h5>
          </div>

          <div className="top-right">
            <span className="today">
              <i className="bi bi-calendar3 me-2" />
              {new Date().toLocaleDateString('pt-BR', {
                dateStyle: 'long'
              })}
            </span>

            <div className="avatar pale">
              {user.nome?.[0] || 'U'}
            </div>
          </div>
        </header>

        <section className="content-area">
          {page === 'dashboard' && (
            <Dashboard key={refresh} go={setPage} />
          )}

          {page === 'pacientes' && <Pacientes notify={notify} />}
          {page === 'medicos' && <Medicos notify={notify} />}
          {page === 'consultas' && <Consultas notify={notify} />}
          {page === 'atendimentos' && <Atendimentos notify={notify} />}
          {page === 'pagamentos' && <Pagamentos notify={notify} />}
          {page === 'relatorios' && <Relatorios />}
        </section>

        {toast && (
          <div className="toast-msg">
            <i className="bi bi-check-circle-fill me-2" />
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}

function PageHead({ title, desc, action }) {
  return (
    <div className="page-head">
      <div>
        <h4>{title}</h4>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}

function Dashboard({ go }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    request('/dashboard')
      .then(setD)
      .catch(e => setErr(e.message));
  }, []);

  return (
    <>
      <PageHead
        title="Bom dia!"
        desc="Acompanhe os principais indicadores da sua clínica."
        action={
          <button className="btn btn-primary" onClick={() => go('consultas')}>
            <i className="bi bi-plus-lg me-2" />
            Nova consulta
          </button>
        }
      />

      {err && <div className="alert alert-warning">{err}</div>}

      <div className="row g-3 mb-4">
        {[
          ['Pacientes ativos', d?.pacientes, 'bi-people', 'blue'],
          ['Médicos ativos', d?.medicos, 'bi-person-badge', 'purple'],
          ['Consultas realizadas no mês', d?.realizadasMes, 'bi-clipboard2-check', 'green'],
          ['Consultas hoje', d?.agendaHoje, 'bi-calendar-check', 'orange']
        ].map(x => (
          <div className="col-12 col-sm-6 col-xl-3" key={x[0]}>
            <div className="stat-card">
              <div className={`stat-icon ${x[3]}`}>
                <i className={`bi ${x[2]}`} />
              </div>
              <span>{x[0]}</span>
              <strong>{d ? x[1] : '—'}</strong>
              <small>Atualizado em tempo real</small>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-xl-8">
          <div className="panel">
            <div className="panel-title">
              <div>
                <h6>Movimentações recentes</h6>
                <small>Últimas consultas registradas</small>
              </div>

              <button className="btn btn-sm btn-light" onClick={() => go('consultas')}>
                Ver agenda <i className="bi bi-arrow-right ms-1" />
              </button>
            </div>

            <div className="table-responsive">
              <table className="table align-middle">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Médico</th>
                    <th>Data e hora</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {d?.recentes?.map(x => (
                    <tr key={x.id}>
                      <td className="fw-semibold">{x.paciente}</td>
                      <td>{x.medico}</td>
                      <td>{date(x.data_hora)}</td>
                      <td><Status value={x.status} /></td>
                    </tr>
                  )) || (
                    <tr>
                      <td colSpan="4" className="text-center muted py-4">
                        Carregando dados...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-xl-4">
          <div className="panel revenue-panel">
            <div className="revenue-icon">
              <i className="bi bi-cash-stack" />
            </div>

            <span>Faturamento recebido neste mês</span>
            <strong>{money(d?.faturamentoMes)}</strong>
            <small>Somente pagamentos confirmados</small>

            <button
              className="btn btn-outline-primary mt-4"
              onClick={() => go('relatorios')}
            >
              Ver relatórios financeiros
            </button>
          </div>

          <div className="tip-card mt-3">
            <i className="bi bi-lightbulb" />
            <div>
              <b>Dica de gestão</b>
              <p>
                Registre o atendimento após a consulta para manter o histórico
                clínico atualizado.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Status({ value }) {
  const map = {
    agendada: 'warning',
    confirmada: 'info',
    em_atendimento: 'primary',
    realizada: 'success',
    cancelada: 'secondary',
    faltou: 'danger',
    pago: 'success',
    pendente: 'warning',
    estornado: 'secondary'
  };

  return (
    <span className={`status-pill ${map[value] || 'secondary'}`}>
      {(value || '').replace('_', ' ')}
    </span>
  );
}

function Pacientes({ notify }) {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({});

  async function load() {
    try {
      setRows(await request('/pacientes?q=' + encodeURIComponent(q)));
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [q]);

  async function save(e) {
    e.preventDefault();

    try {
      await request('/pacientes', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          cpf: (form.cpf || '').replace(/\D/g, '')
        })
      });

      setShow(false);
      setForm({});
      load();
      notify('Paciente cadastrado com sucesso.');
    } catch (e) {
      notify(e.message);
    }
  }

  async function remove(id) {
    if (!confirm('Deseja desativar este paciente?')) return;

    try {
      await request('/pacientes/' + id, { method: 'DELETE' });
      load();
      notify('Paciente desativado.');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <>
      <PageHead
        title="Pacientes"
        desc="Cadastro e acompanhamento dos pacientes."
        action={
          <button className="btn btn-primary" onClick={() => setShow(true)}>
            <i className="bi bi-plus-lg me-2" />
            Novo paciente
          </button>
        }
      />

      <div className="panel">
        <div className="toolbar">
          <div className="searchbox">
            <i className="bi bi-search" />
            <input
              placeholder="Buscar por nome ou CPF..."
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>

          <span className="muted small">{rows.length} registro(s)</span>
        </div>

        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>CPF</th>
                <th>Telefone</th>
                <th>E-mail</th>
                <th>Cidade</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {rows.map(x => (
                <tr key={x.id}>
                  <td className="fw-semibold">{x.nome}</td>
                  <td>{x.cpf}</td>
                  <td>{x.telefone || '—'}</td>
                  <td>{x.email || '—'}</td>
                  <td>{x.cidade || '—'}</td>
                  <td>
                    <button
                      className="icon-btn danger"
                      onClick={() => remove(x.id)}
                      title="Desativar"
                    >
                      <i className="bi bi-archive" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!rows.length && <div className="empty">Nenhum paciente encontrado.</div>}
        </div>
      </div>

      {show && (
        <Modal title="Novo paciente" close={() => setShow(false)}>
          <form onSubmit={save}>
            <div className="row g-3">
              {[
                ['nome', 'Nome completo'],
                ['cpf', 'CPF (somente números)'],
                ['data_nascimento', 'Data de nascimento'],
                ['telefone', 'Telefone'],
                ['email', 'E-mail'],
                ['cidade', 'Cidade'],
                ['estado', 'UF']
              ].map(([k, l]) => (
                <div className="col-md-6" key={k}>
                  <label className="form-label">{l}</label>
                  <input
                    className="form-control"
                    type={k === 'data_nascimento' ? 'date' : 'text'}
                    value={form[k] || ''}
                    onChange={e => setForm({ ...form, [k]: e.target.value })}
                    required={['nome', 'cpf'].includes(k)}
                    maxLength={k === 'cpf' ? 11 : undefined}
                  />
                </div>
              ))}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShow(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary">Salvar paciente</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Medicos({ notify }) {
  const [rows, setRows] = useState([]);
  const [esp, setEsp] = useState([]);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [showEsp, setShowEsp] = useState(false);
  const [espForm, setEspForm] = useState({ nome: '', descricao: '' });
  const [busyEsp, setBusyEsp] = useState(false);

  async function load() {
    try {
      const [a, b] = await Promise.all([
        request('/medicos'),
        request('/especialidades')
      ]);
      setRows(a);
      setEsp(b);
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setEditing(null);
    setForm({});
    setShow(true);
  }

  function openEdit(medico) {
    setEditing(medico);
    setForm({
      nome: medico.nome || '',
      crm: medico.crm || '',
      uf_crm: medico.uf_crm || '',
      telefone: medico.telefone || '',
      email: medico.email || '',
      valor_consulta: medico.valor_consulta ?? '',
      especialidade_id: medico.especialidade_id || ''
    });
    setShow(true);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await request(editing ? `/medicos/${editing.id}` : '/medicos', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form)
      });
      setShow(false);
      setEditing(null);
      setForm({});
      await load();
      notify(editing ? 'Médico atualizado.' : 'Médico cadastrado.');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(medico) {
    const confirmar = window.confirm(
      `Deseja realmente excluir ${medico.nome}? O médico será desativado e o histórico de consultas será mantido.`
    );
    if (!confirmar) return;

    try {
      await request(`/medicos/${medico.id}`, { method: 'DELETE' });
      await load();
      notify('Médico excluído do cadastro. O histórico foi preservado.');
    } catch (e) {
      notify(e.message);
    }
  }

  async function saveEspecialidade(e) {
    e.preventDefault();
    setBusyEsp(true);
    try {
      const nova = await request('/especialidades', {
        method: 'POST',
        body: JSON.stringify(espForm)
      });
      const lista = await request('/especialidades');
      setEsp(lista);
      setForm(current => ({ ...current, especialidade_id: String(nova.id) }));
      setEspForm({ nome: '', descricao: '' });
      setShowEsp(false);
      notify('Especialidade cadastrada e adicionada à lista.');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusyEsp(false);
    }
  }

  return (
    <>
      <PageHead
        title="Corpo clínico"
        desc="Médicos e suas especialidades cadastradas."
        action={
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-outline-primary" onClick={() => setShowEsp(true)}>
              <i className="bi bi-plus-circle me-2" /> Nova especialidade
            </button>
            <button className="btn btn-primary" onClick={openNew}>
              <i className="bi bi-plus-lg me-2" /> Novo médico
            </button>
          </div>
        }
      />

      <div className="panel">
        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Médico</th>
                <th>CRM</th>
                <th>Telefone</th>
                <th>Valor da consulta</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(x => (
                <tr key={x.id}>
                  <td className="fw-semibold">
                    {x.nome}{x.especialidades ? ` (${x.especialidades})` : ''}
                  </td>
                  <td>{x.crm}/{x.uf_crm}</td>
                  <td>{x.telefone || '—'}</td>
                  <td>{money(x.valor_consulta)}</td>
                  <td className="text-end">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary me-2"
                      onClick={() => openEdit(x)}
                      title="Editar médico"
                    >
                      <i className="bi bi-pencil-square me-1" /> Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => remove(x)}
                      title="Excluir médico"
                    >
                      <i className="bi bi-trash me-1" /> Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <div className="empty">Nenhum médico cadastrado.</div>}
        </div>
      </div>

      {show && (
        <Modal
          title={editing ? 'Editar médico' : 'Novo médico'}
          close={() => { setShow(false); setEditing(null); }}
        >
          <form onSubmit={save}>
            <div className="row g-3">
              {[
                ['nome', 'Nome completo'],
                ['crm', 'CRM'],
                ['uf_crm', 'UF do CRM'],
                ['telefone', 'Telefone'],
                ['email', 'E-mail'],
                ['valor_consulta', 'Valor da consulta']
              ].map(([k, l]) => (
                <div className="col-md-6" key={k}>
                  <label className="form-label">{l}</label>
                  <input
                    className="form-control"
                    type={k === 'valor_consulta' ? 'number' : k === 'email' ? 'email' : 'text'}
                    step={k === 'valor_consulta' ? '0.01' : undefined}
                    min={k === 'valor_consulta' ? '0' : undefined}
                    value={form[k] ?? ''}
                    onChange={e => setForm({ ...form, [k]: e.target.value })}
                    required={['nome', 'crm', 'uf_crm'].includes(k)}
                  />
                </div>
              ))}
              <div className="col-12">
                <label className="form-label">Especialidade principal</label>
                <select
                  className="form-select"
                  required
                  value={form.especialidade_id || ''}
                  onChange={e => setForm({ ...form, especialidade_id: e.target.value })}
                >
                  <option value="">Selecione</option>
                  {esp.map(x => (
                    <option key={x.id} value={x.id}>{x.nome}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => { setShow(false); setEditing(null); }}
                disabled={busy}
              >
                Cancelar
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Salvar médico'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showEsp && (
        <Modal title="Cadastrar especialidade" close={() => setShowEsp(false)}>
          <form onSubmit={saveEspecialidade}>
            <div className="mb-3">
              <label className="form-label">Nome da especialidade</label>
              <input
                className="form-control"
                value={espForm.nome}
                onChange={e => setEspForm({ ...espForm, nome: e.target.value })}
                placeholder="Ex.: Dermatologia"
                maxLength={100}
                required
                autoFocus
              />
            </div>
            <div className="mb-3">
              <label className="form-label">Descrição (opcional)</label>
              <textarea
                className="form-control"
                rows={3}
                value={espForm.descricao}
                onChange={e => setEspForm({ ...espForm, descricao: e.target.value })}
                placeholder="Breve descrição da especialidade"
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShowEsp(false)} disabled={busyEsp}>Cancelar</button>
              <button className="btn btn-primary" disabled={busyEsp}>
                {busyEsp ? 'Salvando...' : 'Cadastrar especialidade'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Consultas({ notify }) {
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [docs, setDocs] = useState([]);
  const [esp, setEsp] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ duracao_minutos: 30 });

  async function load() {
    try {
      const [a, b, c, d] = await Promise.all([
        request('/consultas'),
        request('/pacientes'),
        request('/medicos'),
        request('/especialidades')
      ]);

      setRows(a);
      setPatients(b);
      setDocs(c);
      setEsp(d);
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();

    try {
      await request('/consultas', {
        method: 'POST',
        body: JSON.stringify(form)
      });

      setShow(false);
      setForm({ duracao_minutos: 30 });
      load();
      notify('Consulta agendada com sucesso.');
    } catch (e) {
      notify(e.message);
    }
  }

  async function status(id, s) {
    try {
      await request(`/consultas/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: s })
      });

      load();
      notify('Status atualizado.');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <>
      <PageHead
        title="Agenda e consultas"
        desc="Agende, acompanhe e atualize os compromissos da clínica."
        action={
          <button className="btn btn-primary" onClick={() => setShow(true)}>
            <i className="bi bi-plus-lg me-2" />
            Agendar consulta
          </button>
        }
      />

      <div className="panel">
        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Médico</th>
                <th>Especialidade</th>
                <th>Data e hora</th>
                <th>Valor</th>
                <th>Status</th>
                <th>Atualizar</th>
              </tr>
            </thead>

            <tbody>
              {rows.map(x => (
                <tr key={x.id}>
                  <td className="fw-semibold">{x.paciente}</td>
                  <td>{x.medico}</td>
                  <td>{x.especialidade}</td>
                  <td>{date(x.data_hora)}</td>
                  <td>{money(x.valor)}</td>
                  <td><Status value={x.status} /></td>
                  <td>
                    <select
                      className="form-select form-select-sm status-select"
                      value={x.status}
                      onChange={e => status(x.id, e.target.value)}
                    >
                      {['agendada', 'confirmada', 'em_atendimento', 'realizada', 'cancelada', 'faltou'].map(s => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!rows.length && <div className="empty">Nenhuma consulta registrada.</div>}
        </div>
      </div>

      {show && (
        <Modal title="Agendar consulta" close={() => setShow(false)}>
          <form onSubmit={save}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Paciente</label>
                <select
                  className="form-select"
                  required
                  value={form.paciente_id || ''}
                  onChange={e => setForm({ ...form, paciente_id: e.target.value })}
                >
                  <option value="">Selecione</option>
                  {patients.map(x => (
                    <option key={x.id} value={x.id}>{x.nome}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">Médico</label>
                <select
                  className="form-select"
                  required
                  value={form.medico_id || ''}
                  onChange={e => setForm({ ...form, medico_id: e.target.value })}
                >
                  <option value="">Selecione</option>
                  {docs.map(x => (
                    <option key={x.id} value={x.id}>
                      {x.nome}{x.especialidades ? ` (${x.especialidades})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">Especialidade</label>
                <select
                  className="form-select"
                  required
                  value={form.especialidade_id || ''}
                  onChange={e => setForm({ ...form, especialidade_id: e.target.value })}
                >
                  <option value="">Selecione</option>
                  {esp.map(x => (
                    <option key={x.id} value={x.id}>{x.nome}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">Data e hora</label>
                <input
                  className="form-control"
                  type="datetime-local"
                  required
                  value={form.data_hora || ''}
                  onChange={e => setForm({ ...form, data_hora: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Duração (minutos)</label>
                <input
                  className="form-control"
                  type="number"
                  min="5"
                  max="240"
                  value={form.duracao_minutos}
                  onChange={e => setForm({ ...form, duracao_minutos: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Valor (R$)</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.valor || ''}
                  onChange={e => setForm({ ...form, valor: e.target.value })}
                />
              </div>

              <div className="col-12">
                <label className="form-label">Observações</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={form.observacoes || ''}
                  onChange={e => setForm({ ...form, observacoes: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShow(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary">Confirmar agendamento</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Atendimentos({ notify }) {
  const [rows, setRows] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({});

  async function load() {
    try {
      setRows(await request('/consultas?status=em_atendimento'));
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();

    try {
      await request('/atendimentos', {
        method: 'POST',
        body: JSON.stringify(form)
      });

      setShow(false);
      setForm({});
      notify('Atendimento registrado e consulta finalizada.');
      load();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <>
      <PageHead
        title="Atendimentos"
        desc="Registre a queixa, o diagnóstico e a conduta clínica."
      />

      <div className="panel">
        <div className="alert alert-info mb-0">
          Para registrar um atendimento, altere o status da consulta para{' '}
          <b>em atendimento</b> na agenda. Ela aparecerá nesta lista.
        </div>

        <div className="table-responsive mt-3">
          <table className="table">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Médico</th>
                <th>Data</th>
                <th>Ação</th>
              </tr>
            </thead>

            <tbody>
              {rows.map(x => (
                <tr key={x.id}>
                  <td>{x.paciente}</td>
                  <td>{x.medico}</td>
                  <td>{date(x.data_hora)}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setForm({ consulta_id: x.id });
                        setShow(true);
                      }}
                    >
                      Registrar atendimento
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!rows.length && <div className="empty">Não há consultas em atendimento.</div>}
        </div>
      </div>

      {show && (
        <Modal title="Registro clínico" close={() => setShow(false)}>
          <form onSubmit={save}>
            <label className="form-label">Queixa principal</label>
            <textarea
              className="form-control mb-3"
              required
              rows="2"
              value={form.queixa_principal || ''}
              onChange={e => setForm({ ...form, queixa_principal: e.target.value })}
            />

            <label className="form-label">Diagnóstico</label>
            <textarea
              className="form-control mb-3"
              rows="2"
              value={form.diagnostico || ''}
              onChange={e => setForm({ ...form, diagnostico: e.target.value })}
            />

            <label className="form-label">Conduta</label>
            <textarea
              className="form-control mb-3"
              rows="2"
              value={form.conduta || ''}
              onChange={e => setForm({ ...form, conduta: e.target.value })}
            />

            <label className="form-label">Observações</label>
            <textarea
              className="form-control"
              rows="2"
              value={form.observacoes || ''}
              onChange={e => setForm({ ...form, observacoes: e.target.value })}
            />

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShow(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary">Salvar atendimento</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Pagamentos({ notify }) {
  const [rows, setRows] = useState([]);
  const [consultas, setConsultas] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    status: 'pago',
    forma_pagamento: 'pix'
  });

  async function load() {
    try {
      const [a, b] = await Promise.all([
        request('/pagamentos'),
        request('/consultas')
      ]);

      setRows(a);
      setConsultas(b);
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();

    try {
      await request('/pagamentos', {
        method: 'POST',
        body: JSON.stringify(form)
      });

      setShow(false);
      load();
      notify('Pagamento registrado.');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <>
      <PageHead
        title="Financeiro"
        desc="Controle os recebimentos e pagamentos das consultas."
        action={
          <button className="btn btn-primary" onClick={() => setShow(true)}>
            <i className="bi bi-plus-lg me-2" />
            Registrar pagamento
          </button>
        }
      />

      <div className="panel">
        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Consulta</th>
                <th>Valor</th>
                <th>Forma</th>
                <th>Data</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {rows.map(x => (
                <tr key={x.id}>
                  <td className="fw-semibold">{x.paciente}</td>
                  <td>#{x.consulta_id}</td>
                  <td>{money(x.valor)}</td>
                  <td>{x.forma_pagamento}</td>
                  <td>{date(x.pago_em)}</td>
                  <td><Status value={x.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          {!rows.length && <div className="empty">Nenhum pagamento registrado.</div>}
        </div>
      </div>

      {show && (
        <Modal title="Registrar pagamento" close={() => setShow(false)}>
          <form onSubmit={save}>
            <label className="form-label">Consulta</label>
            <select
              className="form-select mb-3"
              required
              value={form.consulta_id || ''}
              onChange={e => setForm({ ...form, consulta_id: e.target.value })}
            >
              <option value="">Selecione uma consulta</option>
              {consultas.map(x => (
                <option key={x.id} value={x.id}>
                  #{x.id} • {x.paciente} • {date(x.data_hora)}
                </option>
              ))}
            </select>

            <label className="form-label">Valor (R$)</label>
            <input
              className="form-control mb-3"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.valor || ''}
              onChange={e => setForm({ ...form, valor: e.target.value })}
            />

            <label className="form-label">Forma de pagamento</label>
            <select
              className="form-select mb-3"
              value={form.forma_pagamento}
              onChange={e => setForm({ ...form, forma_pagamento: e.target.value })}
            >
              {['pix', 'dinheiro', 'credito', 'debito', 'transferencia', 'convenio'].map(x => (
                <option key={x}>{x}</option>
              ))}
            </select>

            <label className="form-label">Situação</label>
            <select
              className="form-select"
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value })}
            >
              <option value="pago">Pago</option>
              <option value="pendente">Pendente</option>
            </select>

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShow(false)}>
                Cancelar
              </button>
              <button className="btn btn-primary">Salvar pagamento</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Relatorios() {
  const [m, setM] = useState([]);
  const [e, setE] = useState([]);
  const [f, setF] = useState(null);

  useEffect(() => {
    Promise.all([
      request('/relatorios/medicos'),
      request('/relatorios/especialidades'),
      request('/relatorios/faturamento')
    ])
      .then(([a, b, c]) => {
        setM(a);
        setE(b);
        setF(c);
      })
      .catch(console.error);
  }, []);

  return (
    <>
      <PageHead
        title="Relatórios gerenciais"
        desc="Indicadores para apoiar as decisões da administração."
      />

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="stat-card">
            <span>Faturamento total recebido</span>
            <strong>{money(f?.faturamento_total)}</strong>
            <small>{f?.pagamentos_recebidos || 0} pagamentos recebidos</small>
          </div>
        </div>

        <div className="col-md-4">
          <div className="stat-card">
            <span>Pagamentos pendentes</span>
            <strong>{f?.pagamentos_pendentes ?? '—'}</strong>
            <small>Transações aguardando recebimento</small>
          </div>
        </div>

        <div className="col-md-4">
          <div className="stat-card">
            <span>Especialidades monitoradas</span>
            <strong>{e.length || '—'}</strong>
            <small>Atendimentos por especialidade</small>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="panel">
            <div className="panel-title">
              <h6>Consultas realizadas por médico</h6>
            </div>

            <table className="table">
              <thead>
                <tr>
                  <th>Médico</th>
                  <th>Consultas</th>
                  <th>Faturamento</th>
                </tr>
              </thead>

              <tbody>
                {m.map((x, i) => (
                  <tr key={i}>
                    <td>{x.medico}</td>
                    <td>{x.consultas_realizadas}</td>
                    <td>{money(x.faturamento)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="panel">
            <div className="panel-title">
              <h6>Atendimentos por especialidade</h6>
            </div>

            <table className="table">
              <thead>
                <tr>
                  <th>Especialidade</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {e.map((x, i) => (
                  <tr key={i}>
                    <td>{x.especialidade}</td>
                    <td><b>{x.atendimentos}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

function Modal({ title, close, children }) {
  return (
    <div
      className="modal-backdrop-custom"
      onMouseDown={e => e.target === e.currentTarget && close()}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h5>{title}</h5>
          <button className="icon-btn" onClick={close}>
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

export default App;
