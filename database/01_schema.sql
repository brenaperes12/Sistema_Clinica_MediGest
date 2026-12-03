-- MediGest | PostgreSQL 14+
-- Execute em um banco vazio chamado medigest_db.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE especialidades (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(100) NOT NULL UNIQUE,
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pacientes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(160) NOT NULL,
  cpf CHAR(11) NOT NULL UNIQUE,
  data_nascimento DATE,
  sexo VARCHAR(20) CHECK (sexo IN ('Feminino','Masculino','Outro','Não informado')),
  telefone VARCHAR(20),
  email VARCHAR(160),
  cep CHAR(8),
  logradouro VARCHAR(180),
  numero VARCHAR(20),
  complemento VARCHAR(100),
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  estado CHAR(2),
  observacoes TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE medicos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(160) NOT NULL,
  crm VARCHAR(30) NOT NULL UNIQUE,
  uf_crm CHAR(2) NOT NULL,
  telefone VARCHAR(20),
  email VARCHAR(160),
  valor_consulta NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (valor_consulta >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Relação N:N: um médico pode ter várias especialidades e vice-versa.
CREATE TABLE medico_especialidades (
  medico_id BIGINT NOT NULL REFERENCES medicos(id) ON DELETE CASCADE,
  especialidade_id BIGINT NOT NULL REFERENCES especialidades(id) ON DELETE RESTRICT,
  PRIMARY KEY (medico_id, especialidade_id)
);

CREATE TABLE usuarios (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil VARCHAR(20) NOT NULL DEFAULT 'recepcao' CHECK (perfil IN ('admin','recepcao','medico','financeiro')),
  medico_id BIGINT UNIQUE REFERENCES medicos(id) ON DELETE SET NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consultas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  paciente_id BIGINT NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  medico_id BIGINT NOT NULL REFERENCES medicos(id) ON DELETE RESTRICT,
  especialidade_id BIGINT NOT NULL REFERENCES especialidades(id) ON DELETE RESTRICT,
  data_hora TIMESTAMPTZ NOT NULL,
  duracao_minutos SMALLINT NOT NULL DEFAULT 30 CHECK (duracao_minutos BETWEEN 5 AND 240),
  status VARCHAR(20) NOT NULL DEFAULT 'agendada' CHECK (status IN ('agendada','confirmada','em_atendimento','realizada','cancelada','faltou')),
  valor NUMERIC(10,2) NOT NULL CHECK (valor >= 0),
  observacoes TEXT,
  criado_por BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE atendimentos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consulta_id BIGINT NOT NULL UNIQUE REFERENCES consultas(id) ON DELETE RESTRICT,
  queixa_principal TEXT NOT NULL,
  diagnostico TEXT,
  conduta TEXT,
  observacoes TEXT,
  iniciado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalizado_em TIMESTAMPTZ
);

CREATE TABLE pagamentos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consulta_id BIGINT NOT NULL REFERENCES consultas(id) ON DELETE RESTRICT,
  valor NUMERIC(10,2) NOT NULL CHECK (valor > 0),
  forma_pagamento VARCHAR(20) NOT NULL CHECK (forma_pagamento IN ('dinheiro','pix','credito','debito','transferencia','convenio')),
  status VARCHAR(20) NOT NULL DEFAULT 'pago' CHECK (status IN ('pago','pendente','estornado')),
  pago_em TIMESTAMPTZ,
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_consultas_data ON consultas(data_hora);
CREATE INDEX idx_consultas_paciente ON consultas(paciente_id);
CREATE INDEX idx_consultas_medico_data ON consultas(medico_id, data_hora);
CREATE INDEX idx_pagamentos_status_data ON pagamentos(status, pago_em);
CREATE INDEX idx_pacientes_nome ON pacientes(nome);

-- Impede conflito de agenda para o mesmo médico no mesmo horário/duração.
-- A validação de sobreposição também é feita na API em transação; esta constraint
-- protege contra dois agendamentos com início idêntico.
CREATE UNIQUE INDEX uq_medico_horario_ativo ON consultas(medico_id, data_hora)
  WHERE status NOT IN ('cancelada','faltou');

CREATE OR REPLACE FUNCTION atualizar_timestamp()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.atualizado_em = NOW();
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_pacientes_atualizado BEFORE UPDATE ON pacientes
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();
CREATE TRIGGER trg_consultas_atualizado BEFORE UPDATE ON consultas
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();

-- Dados iniciais para demonstração.
INSERT INTO especialidades (nome, descricao) VALUES
('Clínica Geral','Atendimento clínico geral'),
('Cardiologia','Diagnóstico e tratamento do sistema cardiovascular'),
('Dermatologia','Cuidados com pele, cabelos e unhas'),
('Pediatria','Acompanhamento da saúde infantil');

INSERT INTO medicos (nome, crm, uf_crm, telefone, email, valor_consulta) VALUES
('Dra. Ana Oliveira','12345','CE','85999990001','ana@medigest.local',220.00),
('Dr. Bruno Martins','23456','CE','85999990002','bruno@medigest.local',250.00),
('Dra. Carla Souza','34567','CE','85999990003','carla@medigest.local',200.00);

INSERT INTO medico_especialidades (medico_id, especialidade_id) VALUES
(1,1),(1,2),(2,2),(3,3),(3,4);

INSERT INTO pacientes (nome,cpf,data_nascimento,sexo,telefone,email,cidade,estado) VALUES
('Mariana Lima','11111111111','1992-05-14','Feminino','85988880001','mariana@email.com','Fortaleza','CE'),
('Pedro Costa','22222222222','1985-09-22','Masculino','85988880002','pedro@email.com','Fortaleza','CE'),
('Julia Ferreira','33333333333','2015-02-10','Feminino','85988880003','responsavel@email.com','Caucaia','CE'),
('Lucas Almeida','44444444444','1978-12-03','Masculino','85988880004','lucas@email.com','Fortaleza','CE');

INSERT INTO consultas (paciente_id,medico_id,especialidade_id,data_hora,status,valor,observacoes) VALUES
(1,1,1,NOW() + INTERVAL '1 day','agendada',220,'Primeira consulta'),
(2,2,2,NOW() - INTERVAL '5 days','realizada',250,'Retorno cardiológico'),
(3,3,4,NOW() + INTERVAL '2 days','confirmada',200,'Consulta pediátrica'),
(1,1,2,NOW() - INTERVAL '20 days','realizada',220,'Avaliação cardiológica');

INSERT INTO atendimentos (consulta_id,queixa_principal,diagnostico,conduta) VALUES
(2,'Palpitações','Avaliação clínica sem alterações agudas','Solicitados exames de rotina'),
(4,'Cansaço aos esforços','Em investigação','Retorno após exames');

INSERT INTO pagamentos (consulta_id,valor,forma_pagamento,status,pago_em) VALUES
(2,250,'pix','pago',NOW() - INTERVAL '5 days'),
(4,220,'credito','pago',NOW() - INTERVAL '20 days'),
(1,220,'pix','pendente',NULL);
