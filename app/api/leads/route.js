import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

// Colunas do diagnóstico financeiro (ver supabase/migrations).
// Se a migração ainda não foi rodada no Supabase, o insert completo falha
// por coluna inexistente e caímos para o subconjunto de colunas que já
// existia na tabela, para o lead nunca se perder.
const NEW_COLUMNS = [
  'faturamento_mensal',
  'salario_financeiro',
  'horas_manual_mes',
  'multa_juros_mes',
  'vazamento_mes',
  'funcionarios',
  'custo_tempo_manual_mes',
  'custo_multa_juros_mes',
  'custo_vazamento_mes',
  'recuperavel_mes',
  'preco_gestao',
];

const LEGACY_COLUMNS = [
  'nome_negocio',
  'whatsapp',
  'custo_total_mes',
  'custo_total_ano',
  'economia_mensal',
  'percentual_economia',
];

function pick(body, columns) {
  const out = {};
  for (const col of columns) {
    if (body[col] !== undefined) out[col] = body[col];
  }
  return out;
}

export async function POST(request) {
  try {
    const body = await request.json();

    if (!body.nome_negocio || !body.whatsapp) {
      return NextResponse.json({ error: 'Nome do negócio e WhatsApp são obrigatórios' }, { status: 400 });
    }

    const fullLead = pick(body, [...LEGACY_COLUMNS, ...NEW_COLUMNS]);
    const { error } = await supabaseAdmin.from('simulador_leads').insert(fullLead);

    if (!error) {
      return NextResponse.json({ ok: true });
    }

    // Coluna inexistente: migração ainda não rodada. Salva o essencial.
    const missingColumn = error.code === 'PGRST204' || error.code === '42703';
    if (!missingColumn) {
      console.error('Erro ao salvar lead:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const legacyLead = pick(body, LEGACY_COLUMNS);
    const { error: legacyError } = await supabaseAdmin.from('simulador_leads').insert(legacyLead);

    if (legacyError) {
      console.error('Erro ao salvar lead (fallback):', legacyError);
      return NextResponse.json({ error: legacyError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, partial: true });
  } catch (e) {
    console.error('Erro na rota /api/leads:', e);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
