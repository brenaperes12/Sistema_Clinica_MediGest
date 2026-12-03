# MediGest — Sistema de gerenciamento de clínica médica

Projeto acadêmico Full Stack para a Narrativa 1 da avaliação prática de Banco de Dados. Stack: React + Bootstrap 5, Node.js + Express e PostgreSQL.

> **Importante:** o projeto é uma base funcional de demonstração acadêmica. Não utilize dados reais de pacientes nem coloque em produção sem revisão de segurança, privacidade, LGPD, auditoria, backups, controle de acesso por função e validação clínica. O conteúdo clínico deve ser fictício na apresentação.

## 1. Análise do problema e solução

A clínica mantém pacientes, médicos, especialidades, consultas e pagamentos em planilhas separadas. Isso causa duplicidade, divergência de nomes, repetição de dados médicos, dificuldade de localizar agendamentos e falta de relatórios confiáveis.

O MediGest centraliza os cadastros e estabelece relacionamentos por identificadores numéricos (PK/FK). O CPF do paciente e o CRM/UF do médico são identificadores únicos. A agenda associa paciente, médico e especialidade. Atendimentos registram informações clínicas separadamente e pagamentos registram recebimentos, inclusive pagamentos parciais ou pendentes.

### Requisitos funcionais implementados
- Login com senha armazenada em hash bcrypt e token JWT.
- Dashboard com totais de pacientes, médicos, consultas realizadas no mês, consultas do dia e faturamento recebido no mês.
- Cadastro, pesquisa e desativação lógica de pacientes (não apaga histórico).
- Cadastro de médicos e associação à especialidade.
- Agendamento de consultas, listagem e atualização de status; validação de conflito de horário do médico.
- Registro de atendimento clínico vinculado a uma consulta.
- Registro e consulta de pagamentos.
- Relatórios de consultas por médico, atendimentos por especialidade e faturamento.

## 2. Modelo relacional e relacionamentos

```mermaid
erDiagram
  PACIENTES ||--o{ CONSULTAS : agenda
  MEDICOS ||--o{ CONSULTAS : atende
  ESPECIALIDADES ||--o{ CONSULTAS : classifica
  MEDICOS ||--o{ MEDICO_ESPECIALIDADES : possui
  ESPECIALIDADES ||--o{ MEDICO_ESPECIALIDADES : contempla
  CONSULTAS ||--o| ATENDIMENTOS : gera
  CONSULTAS ||--o{ PAGAMENTOS : recebe
  USUARIOS o|--o{ CONSULTAS : registra
  MEDICOS o|--o| USUARIOS : vincula
```

### Entidades
- **pacientes:** dados cadastrais e contato do paciente.
- **medicos:** dados profissionais, CRM, contato e valor de consulta.
- **especialidades:** catálogo único de especialidades.
- **medico_especialidades:** tabela associativa para o relacionamento N:N entre médicos e especialidades.
- **consultas:** evento de agenda, com paciente, médico, especialidade, data/hora, duração, status e valor.
- **atendimentos:** registro clínico de uma consulta; uma consulta pode ter no máximo um registro de atendimento neste modelo.
- **pagamentos:** recebimentos ligados à consulta; permite vários pagamentos para a mesma consulta.
- **usuarios:** contas de acesso do sistema, com perfil e senha em hash.

## 3. Normalização: 1FN, 2FN e 3FN

### Primeira Forma Normal (1FN)
Cada campo contém um único valor atômico. Não guardamos uma lista de especialidades dentro de `medicos`, nem uma lista de pagamentos dentro de `consultas`. Cada consulta e cada pagamento ocupam sua própria linha. A tabela `medico_especialidades` representa cada associação médico-especialidade em uma linha.

### Segunda Forma Normal (2FN)
As tabelas possuem chave primária. Na tabela associativa `medico_especialidades`, a chave é composta (`medico_id`, `especialidade_id`) e não há atributos não-chave que dependam apenas de parte dessa chave. Os dados do médico ficam em `medicos`; os dados da especialidade ficam em `especialidades`.

### Terceira Forma Normal (3FN)
Os atributos não-chave dependem da chave, da chave toda e de nada além da chave. Por exemplo, o nome da especialidade não é repetido em cada consulta: a consulta guarda `especialidade_id` e o nome fica em `especialidades`. O nome e CPF do paciente não são copiados para consultas. Dados do médico não são repetidos em pagamentos. Isso reduz anomalias de inserção, atualização e exclusão.

## 4. Integridade e regras de negócio

- `PRIMARY KEY`: identifica cada linha.
- `FOREIGN KEY`: impede consulta sem paciente, médico e especialidade válidos; impede pagamento sem consulta.
- `UNIQUE`: CPF, CRM e e-mail de usuário não podem se repetir.
- `NOT NULL`: campos indispensáveis não podem ficar vazios.
- `CHECK`: valida status, perfil, sexo, valores e duração.
- `ON DELETE RESTRICT`: impede apagar paciente/médico/consulta com histórico dependente.
- Desativação lógica de pacientes preserva o histórico e evita perda de informação.
- Índices aceleram buscas por nome, paciente, médico e data.
- Há bloqueio de horário inicial duplicado e checagem de sobreposição na API. Em cenário de concorrência real, recomenda-se migrar essa regra para uma constraint de exclusão PostgreSQL com extensão `btree_gist` e transação serializável, além de testar corridas simultâneas.

## 5. Instalação e execução local

### Pré-requisitos
- Node.js LTS (18 ou superior) e npm.
- PostgreSQL 14+ e pgAdmin 4.
- VS Code.

### Etapa A — Banco de dados
1. Abra o pgAdmin e conecte ao servidor PostgreSQL.
2. Clique com o botão direito em **Databases → Create → Database**.
3. Nome: `medigest_db`; salve.
4. Selecione `medigest_db`, abra **Tools → Query Tool**.
5. Abra e execute todo o arquivo `database/01_schema.sql` (botão Execute/F5). Ele cria as tabelas, restrições, índices, gatilhos e dados fictícios.
6. Execute `database/02_consultas.sql` para demonstrar as consultas SQL exigidas.

### Etapa B — API Node/Express
1. Abra a pasta `backend` no terminal do VS Code.
2. Execute `npm install`.
3. Copie `.env.example` para `.env`.
4. Edite `DATABASE_URL` com usuário, senha e porta do seu PostgreSQL. Exemplo local: `postgresql://postgres:SUA_SENHA@localhost:5432/medigest_db`.
5. Defina um `JWT_SECRET` longo e aleatório. Não compartilhe o `.env`.
6. Acrescente ao `.env` os dados de criação do administrador:
   `ADMIN_NAME=Administrador MediGest`
   `ADMIN_EMAIL=admin@medigest.local`
   `ADMIN_PASSWORD=EscolhaUmaSenhaForte123`
7. Execute `npm run admin` para criar a conta com senha em hash no banco.
8. Execute `npm run dev`. A API ficará em `http://localhost:3001`.
9. Teste `http://localhost:3001/api/health`; deve retornar status `ok` e banco `connected`.

### Etapa C — Front-end React
1. Abra outro terminal e entre em `frontend`.
2. Execute `npm install`.
3. Copie `.env.example` para `.env` (padrão já aponta para `http://localhost:3001/api`).
4. Execute `npm run dev`.
5. Abra o endereço informado pelo Vite, normalmente `http://localhost:5173`.
6. Entre com o e-mail e a senha que definiu no `.env` do backend.

## 6. Scripts SQL exigidos na avaliação

O arquivo `database/01_schema.sql` contém `CREATE TABLE`, PK, FK, UNIQUE, NOT NULL, CHECK, índices, gatilhos e dados de demonstração.
O arquivo `database/02_consultas.sql` contém consultas com `SELECT`, `WHERE`, `ORDER BY`, `GROUP BY`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `INNER JOIN`, `LEFT JOIN` e `RIGHT JOIN`.

### INSERT, UPDATE e DELETE
Exemplo seguro para demonstrar os três comandos (execute separadamente):

```sql
-- INSERT
INSERT INTO pacientes (nome, cpf, telefone)
VALUES ('Paciente de Teste', '55555555555', '85990000000');

-- UPDATE
UPDATE pacientes
SET telefone = '85991112222'
WHERE cpf = '55555555555';

-- DELETE: só funciona se não houver consulta vinculada ao paciente.
DELETE FROM pacientes
WHERE cpf = '55555555555';
```

No sistema cotidiano, a exclusão de paciente é lógica (`ativo=false`) para preservar o histórico clínico e financeiro.

## 7. Como as cinco perguntas da narrativa são respondidas

1. **Pacientes com consultas agendadas:** `consultas` + `pacientes` + `medicos` + `especialidades`, filtrando `agendada` e `confirmada`.
2. **Consultas realizadas por médico:** `medicos LEFT JOIN consultas`, `COUNT` condicionado a status `realizada` e `GROUP BY`. LEFT JOIN mantém médicos com zero atendimentos.
3. **Especialidade com mais atendimentos:** `especialidades LEFT JOIN consultas`, `COUNT`, `GROUP BY` e ordenação decrescente.
4. **Faturamento total:** `SUM(pagamentos.valor)` filtrando `status='pago'`. Faturamento recebido é diferente do valor simplesmente agendado.
5. **Pacientes sem consultas:** `pacientes LEFT JOIN consultas` e filtro `WHERE consultas.id IS NULL`.

## 8. Criticidade, limitações e melhorias futuras

- CPF/CRM únicos reduzem duplicidade, mas a aplicação real também deve validar dígitos verificadores e normalizar entrada (remover pontuação e espaços).
- Não se deve apagar fisicamente dados clínicos vinculados. A desativação preserva o histórico.
- A soma de pagamentos pagos é o faturamento recebido; valores de consultas agendadas não são receita recebida.
- O cadastro de médico neste protótipo vincula uma especialidade principal pela tela, embora o banco aceite várias especialidades por médico. Pode-se evoluir o formulário para seleção múltipla.
- O protótipo não implementa prontuário completo, anexos, prescrições, convênios, emissão fiscal, confirmação por SMS/e-mail, auditoria imutável, recuperação de senha ou gestão de permissões por tela.
- Em produção, dados de saúde são dados pessoais sensíveis pela LGPD. É necessário consentimento/base legal adequada, política de acesso mínimo, logs de auditoria, criptografia em trânsito e repouso, backups testados, retenção e descarte seguros e revisão jurídica/técnica.
- A autenticação usa JWT no armazenamento local do navegador neste protótipo. Em produção, prefira cookies `HttpOnly`, `Secure`, `SameSite`, proteção CSRF, rate limiting, MFA e política de expiração/renovação.
- Relatórios de faturamento por médico devem evitar multiplicar pagamentos quando uma consulta possuir vários pagamentos; a consulta SQL de demonstração agrupa por médico e pode duplicar a contagem de consultas nesse cenário. Uma versão de produção usaria subconsultas agregadas independentes.

## 9. Roteiro de demonstração para o professor

1. Mostrar o DER e explicar cardinalidades e chaves.
2. Abrir pgAdmin e mostrar as tabelas e restrições.
3. Executar `02_consultas.sql` e explicar cada resultado.
4. Mostrar no React o dashboard, cadastrar paciente, cadastrar médico e agendar consulta.
5. Tentar agendar outro compromisso no mesmo horário do médico para demonstrar a regra de conflito.
6. Mudar a consulta para `em_atendimento`, registrar queixa/diagnóstico/conduta e concluir atendimento.
7. Registrar pagamento e abrir relatórios.
8. Explicar 1FN, 2FN e 3FN, a diferença entre INNER JOIN e LEFT JOIN e por que o histórico não deve ser apagado.

## 10. Correspondência com a rubrica (10 pontos)

| Critério do enunciado | Evidência no projeto |
|---|---|
| Análise do problema (1,0) | Seção 1 deste documento |
| Modelagem e normalização (1,5) | DER e seção 3 |
| Criação e integridade (1,0) | `01_schema.sql` |
| Manipulação (0,5) | INSERT, UPDATE e DELETE na seção 6 |
| Consultas SQL (1,0) | `02_consultas.sql` |
| Junções e agregações (1,5) | INNER/LEFT/RIGHT JOIN e funções de agregação |
| Criticidade (1,5) | Seções 4 e 8 |
| Adequação (1,0) | Seções 7 e 9 e aplicação React |
| Apresentação/justificativa (1,0) | Roteiro de demonstração |

---

**Arquivos principais:** `database/01_schema.sql`, `database/02_consultas.sql`, `backend/`, `frontend/`.
