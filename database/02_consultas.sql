-- MediGest

-- 1. Pacientes com consultas agendadas.
SELECT p.id, p.nome, p.cpf, c.data_hora, c.status, m.nome AS medico, e.nome AS especialidade
FROM consultas c
INNER JOIN pacientes p ON p.id = c.paciente_id
INNER JOIN medicos m ON m.id = c.medico_id
INNER JOIN especialidades e ON e.id = c.especialidade_id
WHERE c.status IN ('agendada','confirmada')
ORDER BY c.data_hora;

-- 2. Quantidade de consultas realizadas por médico (inclui médicos com zero).
SELECT m.id, m.nome, COUNT(c.id) AS total_realizadas
FROM medicos m
LEFT JOIN consultas c ON c.medico_id = m.id AND c.status = 'realizada'
GROUP BY m.id, m.nome
ORDER BY total_realizadas DESC, m.nome;

-- 3. Especialidade com maior quantidade de atendimentos.
SELECT e.id, e.nome, COUNT(c.id) AS total_atendimentos
FROM especialidades e
LEFT JOIN consultas c ON c.especialidade_id = e.id AND c.status = 'realizada'
GROUP BY e.id, e.nome
ORDER BY total_atendimentos DESC, e.nome;

-- 4. Faturamento total efetivamente recebido (pagamentos pagos).
SELECT COALESCE(SUM(valor),0) AS faturamento_total
FROM pagamentos
WHERE status = 'pago';

-- 5. Pacientes sem nenhuma consulta registrada.
SELECT p.id, p.nome, p.cpf
FROM pacientes p
LEFT JOIN consultas c ON c.paciente_id = p.id
WHERE c.id IS NULL
ORDER BY p.nome;

-- Consultas adicionais para demonstrar SELECT, WHERE, ORDER BY e GROUP BY.
SELECT status, COUNT(*) AS quantidade
FROM consultas
WHERE data_hora >= CURRENT_DATE
GROUP BY status
ORDER BY quantidade DESC;

SELECT forma_pagamento, COUNT(*) AS transacoes, SUM(valor) AS total
FROM pagamentos
WHERE status = 'pago'
GROUP BY forma_pagamento
ORDER BY total DESC;

SELECT AVG(valor) AS ticket_medio, MIN(valor) AS menor_valor, MAX(valor) AS maior_valor
FROM consultas
WHERE status = 'realizada';

-- INNER JOIN: consultas com paciente e médico existentes.
SELECT c.id, p.nome AS paciente, m.nome AS medico, c.data_hora, c.status
FROM consultas c
INNER JOIN pacientes p ON p.id = c.paciente_id
INNER JOIN medicos m ON m.id = c.medico_id;

-- LEFT JOIN: médicos mesmo sem consultas.
SELECT m.nome, COUNT(c.id) AS quantidade
FROM medicos m LEFT JOIN consultas c ON c.medico_id = m.id
GROUP BY m.id, m.nome ORDER BY m.nome;

-- RIGHT JOIN: demonstração equivalente para listar todas as especialidades.
SELECT e.nome AS especialidade, COUNT(c.id) AS consultas
FROM consultas c RIGHT JOIN especialidades e ON e.id = c.especialidade_id
GROUP BY e.id, e.nome ORDER BY e.nome;

-- Exemplos de manipulação: execute individualmente e adapte os dados.
-- INSERT INTO pacientes (nome,cpf,telefone) VALUES ('Paciente Teste','55555555555','85990000000');
-- UPDATE pacientes SET telefone='85991112222' WHERE cpf='55555555555';
-- DELETE FROM pacientes WHERE cpf='55555555555'; -- somente se não houver consultas vinculadas.
