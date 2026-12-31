'use client';

import React, { useState, useMemo } from 'react';
import { ArrowRight, ArrowLeft, MessageCircle, CheckCircle2 } from 'lucide-react';

// Paleta: preto profundo e amarelo vibrante do BPO do Lucas,
// com o dourado da identidade do Guilherme e texto off-white.
const YELLOW = '#FFD400';
const GOLD = '#C9A84C';
const LOSS = '#FF5C4D';
const GAIN = '#34D399';
const BG = '#0A0A0B';
const SURFACE = '#141416';
const BORDER = '#26262B';
const TEXT = '#F5F0E8';
const MUTED = '#9A968C';

// WhatsApp que recebe o lead do diagnóstico (com DDI e DDD, só números).
// Por enquanto é o número do Guilherme; trocar pelo da Avante quando definirem.
const AVANTE_WHATSAPP = '5512991472589';

// Premissa de credibilidade: gestão ativa não elimina 100% do vazamento.
// Trabalhamos com recuperar 70% dele.
const RECOVERABLE_RATE = 0.7;

// Preço de referência da gestão por faturamento mensal da empresa.
// A carteira da Avante fatura de uns R$ 200 mil a R$ 3 milhões por mês.
// Valores para o Lucas ajustar conforme a tabela dele.
const PRICE_TIERS = [
  { maxFaturamento: 300000, preco: 2497 },
  { maxFaturamento: 800000, preco: 3997 },
  { maxFaturamento: 1500000, preco: 5997 },
  { maxFaturamento: Infinity, preco: 8997 },
];

function precoGestao(faturamento) {
  const faixa = PRICE_TIERS.find((t) => faturamento <= t.maxFaturamento);
  return faixa ? faixa.preco : PRICE_TIERS[PRICE_TIERS.length - 1].preco;
}

const QUESTIONS = [
  { key: 'faturamento', n: '01', label: 'Qual o faturamento mensal médio da empresa?', hint: 'Uma média dos últimos meses já serve', prefix: 'R$', placeholder: '350000' },
  { key: 'salarioFinanceiro', n: '02', label: 'Quem cuida do financeiro hoje ganha quanto por mês?', hint: 'Se é você, coloque quanto vale o seu tempo', prefix: 'R$', placeholder: '3500' },
  { key: 'horasManual', n: '03', label: 'Quantas horas por mês vão pro financeiro manual?', hint: 'Extrato, boleto, cobrança, planilha, conferência', suffix: 'h/mês', placeholder: '40' },
  { key: 'multaJuros', n: '04', label: 'Quanto você paga por mês de multa e juros por atraso?', hint: 'Conta vencida, imposto atrasado, cartão da empresa', prefix: 'R$', placeholder: '1200' },
  { key: 'vazamento', n: '05', label: 'Quanto escapa por mês sem você ver?', hint: 'Cobrança esquecida, cliente que não pagou, desconto dado sem controle. Se não sabe, estime 2% do faturamento', prefix: 'R$', placeholder: '6000' },
  { key: 'funcionarios', n: '06', label: 'Quantos funcionários a empresa tem hoje?', hint: 'Isso define o tamanho da gestão que sua empresa precisa', suffix: 'funcionários', placeholder: '25' },
];

function formatBRL(value) {
  if (!isFinite(value)) return 'R$ 0';
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

function cleanWhats(v) {
  const digits = (v || '').replace(/\D/g, '');
  if (digits.length >= 12) return digits;
  if (digits.length >= 10) return '55' + digits;
  return digits;
}

function Gauge({ ratio, label }) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const angle = -90 + clamped * 180;
  const zoneColor = clamped < 0.35 ? GAIN : clamped < 0.7 ? YELLOW : LOSS;
  return (
    <div style={{ width: 220, margin: '0 auto', textAlign: 'center' }}>
      <svg viewBox="0 0 200 110" width="220" height="121">
        <defs>
          <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={GAIN} />
            <stop offset="50%" stopColor={YELLOW} />
            <stop offset="100%" stopColor={LOSS} />
          </linearGradient>
        </defs>
        <path d="M 15 100 A 85 85 0 0 1 185 100" fill="none" stroke={BORDER} strokeWidth="14" strokeLinecap="round" />
        <path d="M 15 100 A 85 85 0 0 1 185 100" fill="none" stroke="url(#arcGrad)" strokeWidth="14" strokeLinecap="round" opacity="0.9" />
        <g transform={`rotate(${angle} 100 100)`} style={{ transition: 'transform 1.1s cubic-bezier(.2,.8,.2,1)' }}>
          <line x1="100" y1="100" x2="100" y2="28" stroke={TEXT} strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="7" fill={TEXT} />
      </svg>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.12em', color: zoneColor, marginTop: 4, textTransform: 'uppercase' }}>
        {label}
      </div>
    </div>
  );
}

export default function DiagnosticoPage() {
  const [step, setStep] = useState('intro');
  const [answers, setAnswers] = useState({});
  const [lead, setLead] = useState({ nome: '', whats: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const qIndex = step.startsWith('q') ? parseInt(step.slice(1), 10) : -1;
  const currentQ = qIndex >= 0 ? QUESTIONS[qIndex] : null;

  const results = useMemo(() => {
    const faturamento = parseFloat(answers.faturamento) || 0;
    const salarioFinanceiro = parseFloat(answers.salarioFinanceiro) || 0;
    const horasManual = parseFloat(answers.horasManual) || 0;
    const multaJuros = parseFloat(answers.multaJuros) || 0;
    const vazamento = parseFloat(answers.vazamento) || 0;
    const funcionarios = parseFloat(answers.funcionarios) || 0;

    const custoTempoManual = (salarioFinanceiro / 220) * horasManual;
    const custoMultaJuros = multaJuros;
    const custoVazamento = vazamento;
    const custoTotalMes = custoTempoManual + custoMultaJuros + custoVazamento;
    const custoTotalAno = custoTotalMes * 12;
    const recuperavelMes = custoTotalMes * RECOVERABLE_RATE;
    const preco = precoGestao(faturamento);
    const percentual = custoTotalMes > 0 ? Math.min(100, (preco / custoTotalMes) * 100) : 0;
    const percentualArredondado = Math.max(5, Math.ceil(percentual / 5) * 5);
    const economiaMensal = recuperavelMes - preco;
    const percentualFaturamento = faturamento > 0 ? (custoTotalMes / faturamento) * 100 : 0;
    const selo = custoTotalMes > preco * 3 ? 'Vazamento alto' : custoTotalMes > preco ? 'Vazamento moderado' : 'Sob controle';

    return {
      faturamento, salarioFinanceiro, horasManual, multaJuros, vazamento, funcionarios,
      custoTempoManual, custoMultaJuros, custoVazamento, custoTotalMes, custoTotalAno,
      recuperavelMes, precoGestao: preco, percentualArredondado, economiaMensal,
      percentualFaturamento, selo,
    };
  }, [answers]);

  function goNext() {
    if (step === 'intro') return setStep('q0');
    if (qIndex >= 0 && qIndex < QUESTIONS.length - 1) return setStep('q' + (qIndex + 1));
    if (qIndex === QUESTIONS.length - 1) return setStep('capture');
  }
  function goBack() {
    if (step === 'capture') return setStep('q' + (QUESTIONS.length - 1));
    if (qIndex > 0) return setStep('q' + (qIndex - 1));
    if (qIndex === 0) return setStep('intro');
  }
  function restart() {
    setAnswers({});
    setLead({ nome: '', whats: '' });
    setSaveError('');
    setStep('intro');
  }

  const currentValue = currentQ ? answers[currentQ.key] || '' : '';
  const canAdvance = currentQ ? parseFloat(currentValue) > 0 : true;

  async function handleSubmitLead() {
    if (!lead.nome.trim() || cleanWhats(lead.whats).length < 12) return;
    setSaving(true);
    setSaveError('');

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome_negocio: lead.nome.trim(),
          whatsapp: cleanWhats(lead.whats),
          faturamento_mensal: results.faturamento,
          salario_financeiro: results.salarioFinanceiro,
          horas_manual_mes: results.horasManual,
          multa_juros_mes: results.multaJuros,
          vazamento_mes: results.vazamento,
          funcionarios: results.funcionarios,
          custo_tempo_manual_mes: results.custoTempoManual,
          custo_multa_juros_mes: results.custoMultaJuros,
          custo_vazamento_mes: results.custoVazamento,
          custo_total_mes: results.custoTotalMes,
          custo_total_ano: results.custoTotalAno,
          recuperavel_mes: results.recuperavelMes,
          preco_gestao: results.precoGestao,
          economia_mensal: results.economiaMensal,
          percentual_economia: results.percentualArredondado,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.error('Erro ao salvar lead:', data);
        setSaveError('Não consegui salvar, mas seu resultado está aqui embaixo.');
      }
    } catch (e) {
      console.error('Erro de rede ao salvar lead:', e);
      setSaveError('Não consegui salvar, mas seu resultado está aqui embaixo.');
    } finally {
      setSaving(false);
      setStep('result');
    }
  }

  function talkToAvante() {
    const r = results;
    const linhas = [
      `Oi! Fiz o diagnóstico financeiro da ${lead.nome}.`,
      '',
      `O resultado mostrou um vazamento de ${formatBRL(r.custoTotalMes)}/mês, que vira ${formatBRL(r.custoTotalAno)} em 1 ano:`,
      `- ${formatBRL(r.custoTempoManual)}/mês com financeiro manual`,
      `- ${formatBRL(r.custoMultaJuros)}/mês com multa e juros`,
      `- ${formatBRL(r.custoVazamento)}/mês escapando sem controle`,
    ];
    if (r.economiaMensal > 0) {
      linhas.push('', `A economia estimada com gestão ativa ficou em ${formatBRL(r.economiaMensal)}/mês. Quero entender como funciona.`);
    } else {
      linhas.push('', 'Quero entender como organizar o financeiro da empresa com gestão ativa.');
    }
    window.open(`https://wa.me/${AVANTE_WHATSAPP}?text=${encodeURIComponent(linhas.join('\n'))}`, '_blank');
  }

  const progressPct = qIndex >= 0 ? ((qIndex + 1) / QUESTIONS.length) * 100 : 0;

  return (
    <div style={{ minHeight: '100vh', background: BG, color: TEXT, fontFamily: "'IBM Plex Sans', sans-serif", display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 20px', boxSizing: 'border-box' }}>
      {qIndex >= 0 && (
        <div style={{ width: '100%', maxWidth: 460, marginBottom: 28 }}>
          <div style={{ height: 2, background: BORDER, borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progressPct}%`, background: YELLOW, transition: 'width .4s ease' }} />
          </div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.1em', color: MUTED, marginTop: 8 }}>
            PERGUNTA {qIndex + 1} DE {QUESTIONS.length}
          </div>
        </div>
      )}

      <div style={{ width: '100%', maxWidth: 460, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {step === 'intro' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: GOLD, marginBottom: 14 }}>
              FINANCEIRO AVANTE
            </div>
            <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 34, lineHeight: 1.15, margin: '0 0 16px' }}>
              Quanto a falta de gestão financeira está <span style={{ color: YELLOW }}>te custando</span> todo mês?
            </h1>
            <p style={{ color: MUTED, fontSize: 15, lineHeight: 1.6, margin: '0 0 32px' }}>
              6 perguntas rápidas sobre o financeiro da sua empresa. No fim, você vê o número saindo do seu caixa todo mês, e quanto dá pra recuperar.
            </p>
            <button onClick={goNext} style={btnPrimary}>
              Começar diagnóstico <ArrowRight size={17} style={{ marginLeft: 6 }} />
            </button>
            <div style={{ marginTop: 48 }}>
              <a
                href="/admin"
                style={{
                  color: '#3a3a40',
                  fontSize: 11,
                  fontFamily: "'IBM Plex Mono', monospace",
                  letterSpacing: '0.1em',
                  textDecoration: 'none',
                }}
              >
                painel
              </a>
            </div>
          </div>
        )}

        {currentQ && (
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 48, color: BORDER, lineHeight: 1, marginBottom: 8 }}>
              {currentQ.n}
            </div>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 24, lineHeight: 1.3, margin: '0 0 8px' }}>
              {currentQ.label}
            </h2>
            <p style={{ color: MUTED, fontSize: 14, margin: '0 0 28px' }}>{currentQ.hint}</p>
            <div style={{ display: 'flex', alignItems: 'center', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '14px 18px', marginBottom: 28 }}>
              {currentQ.prefix && <span style={{ color: YELLOW, fontWeight: 600, marginRight: 8 }}>{currentQ.prefix}</span>}
              <input
                type="number"
                inputMode="decimal"
                autoFocus
                value={currentValue}
                placeholder={currentQ.placeholder}
                onChange={(e) => setAnswers({ ...answers, [currentQ.key]: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && canAdvance) goNext(); }}
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: TEXT, fontSize: 20, fontFamily: "'Space Grotesk', sans-serif" }}
              />
              {currentQ.suffix && <span style={{ color: MUTED, fontSize: 13, marginLeft: 8 }}>{currentQ.suffix}</span>}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={goBack} style={btnGhost} aria-label="Voltar"><ArrowLeft size={18} /></button>
              <button onClick={goNext} disabled={!canAdvance} style={{ ...btnPrimary, flex: 1, opacity: canAdvance ? 1 : 0.4 }}>
                {qIndex === QUESTIONS.length - 1 ? 'Ver resultado' : 'Próxima'} <ArrowRight size={17} style={{ marginLeft: 6 }} />
              </button>
            </div>
          </div>
        )}

        {step === 'capture' && (
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: GOLD, marginBottom: 14 }}>QUASE LÁ</div>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 26, margin: '0 0 8px' }}>Pra onde mando seu relatório?</h2>
            <p style={{ color: MUTED, fontSize: 14, margin: '0 0 24px' }}>Só isso. Sem cadastro, sem senha.</p>
            <input type="text" placeholder="Nome do negócio" value={lead.nome} onChange={(e) => setLead({ ...lead, nome: e.target.value })} style={inputStyle} />
            <input type="tel" placeholder="WhatsApp com DDD (ex: 12 99999-9999)" value={lead.whats} onChange={(e) => setLead({ ...lead, whats: e.target.value })} style={{ ...inputStyle, marginTop: 12 }} />
            {saveError && <p style={{ color: LOSS, fontSize: 13, marginTop: 8 }}>{saveError}</p>}
            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              <button onClick={goBack} style={btnGhost} aria-label="Voltar"><ArrowLeft size={18} /></button>
              <button
                onClick={handleSubmitLead}
                disabled={!lead.nome.trim() || cleanWhats(lead.whats).length < 12 || saving}
                style={{ ...btnPrimary, flex: 1, opacity: !lead.nome.trim() || cleanWhats(lead.whats).length < 12 || saving ? 0.4 : 1 }}
              >
                {saving ? 'Calculando...' : 'Ver quanto eu perco'} <ArrowRight size={17} style={{ marginLeft: 6 }} />
              </button>
            </div>
          </div>
        )}

        {step === 'result' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: GOLD, marginBottom: 6 }}>
              SEU RELATÓRIO
            </div>
            <p style={{ color: MUTED, fontSize: 15, margin: '0 0 10px' }}>
              {lead.nome}, olha o tamanho do vazamento:
            </p>
            <Gauge
              ratio={results.custoTotalMes > 0 ? 1 - results.precoGestao / (results.precoGestao + results.custoTotalMes) : 0}
              label={results.selo}
            />
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 44, color: LOSS, margin: '12px 0 2px', lineHeight: 1 }}>
              {formatBRL(results.custoTotalMes)}
            </div>
            <div style={{ color: MUTED, fontSize: 14, marginBottom: 14 }}>
              saindo do seu caixa todo mês por falta de gestão
              {results.percentualFaturamento > 0 && (
                <span> ({results.percentualFaturamento.toFixed(1).replace('.', ',')}% do seu faturamento)</span>
              )}
            </div>
            <div style={{ display: 'inline-block', background: `${LOSS}14`, border: `1px solid ${LOSS}44`, borderRadius: 999, padding: '8px 16px', marginBottom: 28 }}>
              <span style={{ color: '#c8c8ce', fontSize: 13 }}>Em 1 ano, isso vira </span>
              <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, color: LOSS, fontSize: 15 }}>{formatBRL(results.custoTotalAno)}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', marginBottom: 24 }}>
              <ResultRow label="Tempo com financeiro manual" value={formatBRL(results.custoTempoManual) + '/mês'} />
              <ResultRow label="Multa e juros por atraso" value={formatBRL(results.custoMultaJuros) + '/mês'} />
              <ResultRow label="Escapando sem controle" value={formatBRL(results.custoVazamento) + '/mês'} />
            </div>
            <div style={{ background: SURFACE, border: `1px solid ${GOLD}55`, borderRadius: 14, padding: '20px 18px', textAlign: 'left', marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <CheckCircle2 size={18} color={GOLD} />
                <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17 }}>A Avante resolve isso com gestão financeira ativa</span>
              </div>
              <p style={{ color: '#c8c8ce', fontSize: 14, lineHeight: 1.6, margin: '0 0 10px' }}>
                Por {formatBRL(results.precoGestao)}/mês, menos de{' '}
                <span style={{ color: YELLOW, fontWeight: 600 }}>{results.percentualArredondado}%</span> do que você já perde.
              </p>
              {results.economiaMensal > 0 ? (
                <>
                  <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, color: GAIN }}>
                    Economia estimada: {formatBRL(results.economiaMensal)}/mês
                  </div>
                  <div style={{ color: MUTED, fontSize: 12, marginTop: 6 }}>
                    Estimativa considerando recuperar 70% do vazamento. Ninguém recupera 100%, e é melhor você saber disso agora.
                  </div>
                </>
              ) : (
                <p style={{ color: '#c8c8ce', fontSize: 14, lineHeight: 1.6, margin: 0 }}>
                  No papel, a conta da economia direta fica apertada. Mesmo assim, gestão ativa se paga em organização, decisão com número na mão e menos surpresa no caixa no fim do mês.
                </p>
              )}
            </div>
            <button onClick={talkToAvante} style={{ ...btnWhats, width: '100%' }}>
              <MessageCircle size={17} style={{ marginRight: 8 }} /> Falar com a Avante no WhatsApp
            </button>
            <div style={{ marginTop: 18 }}>
              <button onClick={restart} style={{ background: 'none', border: 'none', color: MUTED, fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}>
                Refazer diagnóstico
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '14px 16px' }}>
      <span style={{ fontSize: 14, color: '#c8c8ce' }}>{label}</span>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 16 }}>{value}</div>
    </div>
  );
}

const btnPrimary = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: YELLOW, color: BG, border: 'none', borderRadius: 10, padding: '14px 22px', fontSize: 15, fontWeight: 600, fontFamily: "'IBM Plex Sans', sans-serif", cursor: 'pointer' };
const btnWhats = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#1FA855', color: '#FFFFFF', border: 'none', borderRadius: 10, padding: '14px 22px', fontSize: 15, fontWeight: 600, fontFamily: "'IBM Plex Sans', sans-serif", cursor: 'pointer' };
const btnGhost = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: MUTED, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '14px 16px', cursor: 'pointer' };
const inputStyle = { width: '100%', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '14px 16px', color: TEXT, fontSize: 15, fontFamily: "'IBM Plex Sans', sans-serif", outline: 'none', boxSizing: 'border-box' };
