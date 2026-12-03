import { Router } from 'express';
import { pool } from '../db.js';

const r = Router();

const wrap = fn =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

// ==========================================
// DASHBOARD
// ==========================================

r.get('/dashboard', wrap(async (req, res) => {
  const [p, m, c, agenda, receita] = await Promise.all([
    pool.query('SELECT COUNT(*)::int total FROM pacientes WHERE ativo=true'),

    pool.query('SELECT COUNT(*)::int total FROM medicos WHERE ativo=true'),

    pool.query(`
      SELECT COUNT(*)::int total
      FROM consultas
      WHERE status='realizada'
      AND date_trunc('month',data_hora)=date_trunc('month',CURRENT_DATE)
    `),

    pool.query(`
      SELECT COUNT(*)::int total
      FROM consultas
      WHERE status IN ('agendada','confirmada')
      AND data_hora::date=CURRENT_DATE
    `),

    pool.query(`
      SELECT COALESCE(SUM(valor),0)::numeric(12,2) total
      FROM pagamentos
      WHERE status='pago'
      AND date_trunc('month',pago_em)=date_trunc('month',CURRENT_DATE)
    `)
  ]);

  const recentes = await pool.query(`
    SELECT
      c.id,
      c.data_hora,
      c.status,
      p.nome paciente,
      m.nome medico,
      e.nome especialidade
    FROM consultas c
    JOIN pacientes p ON p.id=c.paciente_id
    JOIN medicos m ON m.id=c.medico_id
    JOIN especialidades e ON e.id=c.especialidade_id
    ORDER BY c.data_hora DESC
    LIMIT 7
  `);

  res.json({
    pacientes: p.rows[0].total,
    medicos: m.rows[0].total,
    realizadasMes: c.rows[0].total,
    agendaHoje: agenda.rows[0].total,
    faturamentoMes: receita.rows[0].total,
    recentes: recentes.rows
  });
}));

// ==========================================
// ESPECIALIDADES
// ==========================================

r.get('/especialidades', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT id, nome
    FROM especialidades
    WHERE ativo=true
    ORDER BY nome
  `);

  res.json(x.rows);
}));

// CADASTRAR NOVA ESPECIALIDADE

r.post('/especialidades', wrap(async (req, res) => {
  const nome = String(req.body.nome || '').trim();
  const descricao = String(req.body.descricao || '').trim();

  if (!nome) {
    return res.status(400).json({
      erro: 'Informe o nome da especialidade.'
    });
  }

  if (nome.length > 100) {
    return res.status(400).json({
      erro: 'O nome deve ter no máximo 100 caracteres.'
    });
  }

  const existente = await pool.query(
    'SELECT id FROM especialidades WHERE LOWER(nome)=LOWER($1) AND ativo=true',
    [nome]
  );

  if (existente.rowCount) {
    return res.status(409).json({
      erro: 'Essa especialidade já está cadastrada.'
    });
  }

  const x = await pool.query(`
    INSERT INTO especialidades(nome, descricao, ativo)
    VALUES($1, $2, true)
    RETURNING id, nome
  `, [nome, descricao || null]);

  res.status(201).json(x.rows[0]);
}));

// ==========================================
// PACIENTES
// ==========================================

r.get('/pacientes', wrap(async (req, res) => {
  const q = req.query.q || '';

  const x = await pool.query(`
    SELECT id,nome,cpf,telefone,email,cidade,estado,ativo
    FROM pacientes
    WHERE ativo=true
    AND (nome ILIKE $1 OR cpf ILIKE $1)
    ORDER BY nome
    LIMIT 300
  `, [`%${q}%`]);

  res.json(x.rows);
}));

r.post('/pacientes', wrap(async (req, res) => {
  const {
    nome,
    cpf,
    data_nascimento,
    sexo,
    telefone,
    email,
    cidade,
    estado
  } = req.body;

  if (!nome || !/^\d{11}$/.test(cpf || '')) {
    return res.status(400).json({
      erro: 'Nome e CPF com 11 números são obrigatórios.'
    });
  }

  const x = await pool.query(`
    INSERT INTO pacientes(
      nome,cpf,data_nascimento,sexo,telefone,email,cidade,estado
    )
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    RETURNING *
  `, [
    nome,
    cpf,
    data_nascimento || null,
    sexo || 'Não informado',
    telefone || null,
    email || null,
    cidade || null,
    estado || null
  ]);

  res.status(201).json(x.rows[0]);
}));

r.put('/pacientes/:id', wrap(async (req, res) => {
  const { nome, cpf, telefone, email } = req.body;

  const x = await pool.query(`
    UPDATE pacientes
    SET nome=$1,cpf=$2,telefone=$3,email=$4
    WHERE id=$5 AND ativo=true
    RETURNING *
  `, [nome, cpf, telefone, email, req.params.id]);

  if (!x.rowCount) {
    return res.status(404).json({
      erro: 'Paciente não encontrado.'
    });
  }

  res.json(x.rows[0]);
}));

r.delete('/pacientes/:id', wrap(async (req, res) => {
  const x = await pool.query(`
    UPDATE pacientes
    SET ativo=false
    WHERE id=$1
    RETURNING id
  `, [req.params.id]);

  if (!x.rowCount) {
    return res.status(404).json({
      erro: 'Paciente não encontrado.'
    });
  }

  res.json({ mensagem: 'Paciente desativado.' });
}));

// ==========================================
// MÉDICOS
// ==========================================

r.get('/medicos', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT
      m.id,
      m.nome,
      m.crm,
      m.uf_crm,
      m.telefone,
      m.email,
      m.valor_consulta,
      MIN(me.especialidade_id) AS especialidade_id,
      COALESCE(string_agg(e.nome,', '),'') especialidades
    FROM medicos m
    LEFT JOIN medico_especialidades me ON me.medico_id=m.id
    LEFT JOIN especialidades e ON e.id=me.especialidade_id
    WHERE m.ativo=true
    GROUP BY m.id
    ORDER BY m.nome
  `);

  res.json(x.rows);
}));

r.post('/medicos', wrap(async (req, res) => {
  const {
    nome,
    crm,
    uf_crm,
    telefone,
    email,
    valor_consulta,
    especialidade_id
  } = req.body;

  if (!nome || !crm || !uf_crm || !especialidade_id) {
    return res.status(400).json({
      erro: 'Preencha nome, CRM, UF e especialidade.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const x = await client.query(`
      INSERT INTO medicos(
        nome,crm,uf_crm,telefone,email,valor_consulta
      )
      VALUES($1,$2,$3,$4,$5,$6)
      RETURNING *
    `, [
      nome,
      crm,
      uf_crm,
      telefone || null,
      email || null,
      valor_consulta || 0
    ]);

    await client.query(`
      INSERT INTO medico_especialidades(medico_id,especialidade_id)
      VALUES($1,$2)
    `, [x.rows[0].id, especialidade_id]);

    await client.query('COMMIT');

    res.status(201).json(x.rows[0]);

  } catch (e) {
    await client.query('ROLLBACK');
    throw e;

  } finally {
    client.release();
  }
}));

// EDITAR MÉDICO

r.put('/medicos/:id', wrap(async (req, res) => {
  const {
    nome,
    crm,
    uf_crm,
    telefone,
    email,
    valor_consulta,
    especialidade_id
  } = req.body;

  if (!nome || !crm || !uf_crm || !especialidade_id) {
    return res.status(400).json({
      erro: 'Preencha nome, CRM, UF e especialidade.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const especialidade = await client.query(
      'SELECT id FROM especialidades WHERE id=$1 AND ativo=true',
      [especialidade_id]
    );

    if (!especialidade.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        erro: 'Especialidade não encontrada ou inativa.'
      });
    }

    const atualizado = await client.query(`
      UPDATE medicos
      SET nome=$1, crm=$2, uf_crm=$3, telefone=$4,
          email=$5, valor_consulta=$6
      WHERE id=$7 AND ativo=true
      RETURNING *
    `, [
      nome,
      crm,
      uf_crm,
      telefone || null,
      email || null,
      valor_consulta || 0,
      req.params.id
    ]);

    if (!atualizado.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        erro: 'Médico não encontrado ou já desativado.'
      });
    }

    await client.query(
      'DELETE FROM medico_especialidades WHERE medico_id=$1',
      [req.params.id]
    );

    await client.query(`
      INSERT INTO medico_especialidades(medico_id, especialidade_id)
      VALUES($1, $2)
    `, [req.params.id, especialidade_id]);

    await client.query('COMMIT');

    res.json({
      ...atualizado.rows[0],
      especialidade_id
    });

  } catch (e) {
    await client.query('ROLLBACK');
    throw e;

  } finally {
    client.release();
  }
}));

// EXCLUIR MÉDICO (DESATIVA, PRESERVANDO O HISTÓRICO)

r.delete('/medicos/:id', wrap(async (req, res) => {
  const x = await pool.query(`
    UPDATE medicos
    SET ativo=false
    WHERE id=$1 AND ativo=true
    RETURNING id
  `, [req.params.id]);

  if (!x.rowCount) {
    return res.status(404).json({
      erro: 'Médico não encontrado ou já desativado.'
    });
  }

  res.json({
    mensagem: 'Médico desativado. O histórico de consultas foi preservado.'
  });
}));

// ==========================================
// CONSULTAS
// ==========================================

r.get('/consultas', wrap(async (req, res) => {
  const { inicio, fim, status } = req.query;

  const x = await pool.query(`
    SELECT
      c.id,
      c.data_hora,
      c.status,
      c.valor,
      c.observacoes,
      p.nome paciente,
      p.id paciente_id,
      m.nome medico,
      m.id medico_id,
      e.nome especialidade,
      e.id especialidade_id
    FROM consultas c
    JOIN pacientes p ON p.id=c.paciente_id
    JOIN medicos m ON m.id=c.medico_id
    JOIN especialidades e ON e.id=c.especialidade_id
    WHERE ($1::date IS NULL OR c.data_hora::date >= $1::date)
    AND ($2::date IS NULL OR c.data_hora::date <= $2::date)
    AND ($3::text IS NULL OR c.status=$3)
    ORDER BY c.data_hora DESC
    LIMIT 500
  `, [inicio || null, fim || null, status || null]);

  res.json(x.rows);
}));

// CADASTRAR CONSULTA COM VALIDAÇÃO DE ESPECIALIDADE

r.post('/consultas', wrap(async (req, res) => {
  const {
    paciente_id,
    medico_id,
    especialidade_id,
    data_hora,
    duracao_minutos,
    valor,
    observacoes
  } = req.body;

  if (!paciente_id || !medico_id || !especialidade_id || !data_hora) {
    return res.status(400).json({
      erro: 'Paciente, médico, especialidade e data são obrigatórios.'
    });
  }

  // Verifica se o médico possui a especialidade selecionada.

  const compatibilidade = await pool.query(`
    SELECT 1
    FROM medico_especialidades me
    INNER JOIN medicos m ON m.id=me.medico_id
    INNER JOIN especialidades e ON e.id=me.especialidade_id
    WHERE me.medico_id=$1
      AND me.especialidade_id=$2
      AND m.ativo=true
      AND e.ativo=true
  `, [medico_id, especialidade_id]);

  if (!compatibilidade.rowCount) {
    return res.status(400).json({
      erro: 'Este médico não está habilitado para atender na especialidade selecionada. Verifique o cadastro do médico e sua especialidade.'
    });
  }

  // Verifica se o paciente está ativo.

  const paciente = await pool.query(`
    SELECT id
    FROM pacientes
    WHERE id=$1 AND ativo=true
  `, [paciente_id]);

  if (!paciente.rowCount) {
    return res.status(400).json({
      erro: 'Paciente não encontrado ou está inativo.'
    });
  }

  // Verifica conflito de horário do médico.

  const conflito = await pool.query(`
    SELECT id
    FROM consultas
    WHERE medico_id=$1
      AND status NOT IN ('cancelada','faltou')
      AND tstzrange(
        data_hora,
        data_hora + (duracao_minutos || ' minutes')::interval,
        '[)'
      ) && tstzrange(
        $2::timestamptz,
        $2::timestamptz + ($3 || ' minutes')::interval,
        '[)'
      )
  `, [medico_id, data_hora, duracao_minutos || 30]);

  if (conflito.rowCount) {
    return res.status(409).json({
      erro: 'O médico já possui consulta nesse intervalo.'
    });
  }

  const x = await pool.query(`
    INSERT INTO consultas(
      paciente_id,
      medico_id,
      especialidade_id,
      data_hora,
      duracao_minutos,
      valor,
      observacoes,
      criado_por
    )
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    RETURNING *
  `, [
    paciente_id,
    medico_id,
    especialidade_id,
    data_hora,
    duracao_minutos || 30,
    valor || 0,
    observacoes || null,
    req.usuario.id
  ]);

  res.status(201).json(x.rows[0]);
}));

// ALTERAR STATUS DA CONSULTA

r.patch('/consultas/:id/status', wrap(async (req, res) => {
  const permitidos = [
    'agendada',
    'confirmada',
    'em_atendimento',
    'realizada',
    'cancelada',
    'faltou'
  ];

  if (!permitidos.includes(req.body.status)) {
    return res.status(400).json({
      erro: 'Status inválido.'
    });
  }

  const x = await pool.query(`
    UPDATE consultas
    SET status=$1
    WHERE id=$2
    RETURNING *
  `, [req.body.status, req.params.id]);

  if (!x.rowCount) {
    return res.status(404).json({
      erro: 'Consulta não encontrada.'
    });
  }

  res.json(x.rows[0]);
}));

// ==========================================
// ATENDIMENTOS
// ==========================================

r.post('/atendimentos', wrap(async (req, res) => {
  const {
    consulta_id,
    queixa_principal,
    diagnostico,
    conduta,
    observacoes
  } = req.body;

  if (!consulta_id || !queixa_principal) {
    return res.status(400).json({
      erro: 'Consulta e queixa principal são obrigatórias.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const a = await client.query(`
      INSERT INTO atendimentos(
        consulta_id,
        queixa_principal,
        diagnostico,
        conduta,
        observacoes,
        finalizado_em
      )
      VALUES($1,$2,$3,$4,$5,NOW())
      RETURNING *
    `, [
      consulta_id,
      queixa_principal,
      diagnostico || null,
      conduta || null,
      observacoes || null
    ]);

    await client.query(`
      UPDATE consultas
      SET status='realizada'
      WHERE id=$1
    `, [consulta_id]);

    await client.query('COMMIT');

    res.status(201).json(a.rows[0]);

  } catch (e) {
    await client.query('ROLLBACK');
    throw e;

  } finally {
    client.release();
  }
}));

// ==========================================
// PAGAMENTOS
// ==========================================

r.get('/pagamentos', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT
      pg.id,
      pg.valor,
      pg.forma_pagamento,
      pg.status,
      pg.pago_em,
      p.nome paciente,
      c.id consulta_id
    FROM pagamentos pg
    JOIN consultas c ON c.id=pg.consulta_id
    JOIN pacientes p ON p.id=c.paciente_id
    ORDER BY pg.criado_em DESC
    LIMIT 300
  `);

  res.json(x.rows);
}));

// CADASTRAR PAGAMENTO

r.post('/pagamentos', wrap(async (req, res) => {
  const {
    consulta_id,
    valor,
    forma_pagamento,
    status
  } = req.body;

  if (!consulta_id || !valor || !forma_pagamento) {
    return res.status(400).json({
      erro: 'Consulta, valor e forma de pagamento são obrigatórios.'
    });
  }

  const situacao = String(status || 'pago').toLowerCase();

  if (!['pago', 'pendente'].includes(situacao)) {
    return res.status(400).json({
      erro: 'Situação do pagamento inválida.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Procura um pagamento pendente da mesma consulta
    const atualizado = await client.query(`
      UPDATE pagamentos
      SET
        valor = $2,
        forma_pagamento = $3,
        status = $4::varchar,
        pago_em = CASE
          WHEN $4::varchar = 'pago' THEN NOW()
          ELSE NULL
        END
      WHERE id = (
        SELECT id
        FROM pagamentos
        WHERE consulta_id = $1
          AND status = 'pendente'
        ORDER BY criado_em DESC, id DESC
        LIMIT 1
      )
      RETURNING *
    `, [
      consulta_id,
      valor,
      forma_pagamento,
      situacao
    ]);

    // Se não encontrou pendência, cria um novo pagamento
    if (!atualizado.rowCount) {
      const novo = await client.query(`
        INSERT INTO pagamentos(
          consulta_id,
          valor,
          forma_pagamento,
          status,
          pago_em
        )
        VALUES(
          $1,
          $2,
          $3,
          $4::varchar,
          CASE
            WHEN $4::varchar = 'pago' THEN NOW()
            ELSE NULL
          END
        )
        RETURNING *
      `, [
        consulta_id,
        valor,
        forma_pagamento,
        situacao
      ]);

      await client.query('COMMIT');

      return res.status(201).json(novo.rows[0]);
    }

    await client.query('COMMIT');

    res.json(atualizado.rows[0]);

  } catch (e) {
    await client.query('ROLLBACK');
    throw e;

  } finally {
    client.release();
  }
}));

// ==========================================
// RELATÓRIOS
// ==========================================

r.get('/relatorios/medicos', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT
      m.nome medico,
      COALESCE(c.consultas_realizadas,0)::int consultas_realizadas,
      COALESCE(p.faturamento,0)::numeric(12,2) faturamento
    FROM medicos m
    LEFT JOIN (
      SELECT
        medico_id,
        COUNT(*) FILTER(
          WHERE status='realizada'
        ) consultas_realizadas
      FROM consultas
      GROUP BY medico_id
    ) c ON c.medico_id=m.id
    LEFT JOIN (
      SELECT
        c.medico_id,
        SUM(pg.valor) faturamento
      FROM consultas c
      JOIN pagamentos pg ON pg.consulta_id=c.id
      WHERE pg.status='pago'
      GROUP BY c.medico_id
    ) p ON p.medico_id=m.id
    WHERE m.ativo=true
    ORDER BY consultas_realizadas DESC
  `);

  res.json(x.rows);
}));

r.get('/relatorios/especialidades', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT
      e.nome especialidade,
      COUNT(c.id)::int atendimentos
    FROM especialidades e
    LEFT JOIN consultas c
      ON c.especialidade_id=e.id
      AND c.status='realizada'
    GROUP BY e.id
    ORDER BY atendimentos DESC
  `);

  res.json(x.rows);
}));

r.get('/relatorios/faturamento', wrap(async (req, res) => {
  const x = await pool.query(`
    SELECT
      COALESCE(SUM(valor),0)::numeric(12,2) faturamento_total,
      COUNT(*) FILTER(
        WHERE status='pago'
      )::int pagamentos_recebidos,
      COUNT(*) FILTER(
        WHERE status='pendente'
      )::int pagamentos_pendentes
    FROM pagamentos
  `);

  res.json(x.rows[0]);
}));

export default r;