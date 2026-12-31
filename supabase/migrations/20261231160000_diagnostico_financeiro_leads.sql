-- Diagnóstico Financeiro (ferramenta de aquisição do Lucas)
--
-- Como rodar: Supabase Dashboard, SQL Editor, cole este arquivo inteiro, Run.
-- É idempotente: pode rodar mais de uma vez sem erro e sem apagar dados.
-- Enquanto não rodar, a captura salva só o essencial (nome, WhatsApp e os
-- totais) nas colunas que já existiam. Rodando, passa a salvar tudo.

alter table public.simulador_leads
  add column if not exists faturamento_mensal numeric,
  add column if not exists salario_financeiro numeric,
  add column if not exists horas_manual_mes numeric,
  add column if not exists multa_juros_mes numeric,
  add column if not exists vazamento_mes numeric,
  add column if not exists funcionarios numeric,
  add column if not exists custo_tempo_manual_mes numeric,
  add column if not exists custo_multa_juros_mes numeric,
  add column if not exists custo_vazamento_mes numeric,
  add column if not exists recuperavel_mes numeric,
  add column if not exists preco_gestao numeric;
