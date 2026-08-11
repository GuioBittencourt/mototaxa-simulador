'use client';

import React, { useState, useMemo } from 'react';
import { ArrowRight, ArrowLeft, Share2, CheckCircle2 } from 'lucide-react';

const GOLD = '#F5C107';
const LOSS = '#FF5C4D';
const GAIN = '#34D399';
const PRICE_PER_MOTOBOY = 30;

const QUESTIONS = [
  { key: 'salario', n: '01', label: 'Qual o salário mensal de quem fecha o turno?', hint: 'Quem confere e fecha os pedidos manualmente no fim do turno', prefix: 'R$', placeholder: '1800' },
  { key: 'minutos', n: '02', label: 'Quantos minutos leva pra fechar CADA turno na mão?', hint: 'Do início da conferência até tudo batido', suffix: 'min', placeholder: '25' },
  { key: 'turnos', n: '03', label: 'Quantos turnos vocês fecham por dia?', hint: 'Ex: almoço + janta = 2', suffix: 'turnos/dia', placeholder: '2' },
  { key: 'erros', n: '04', label: 'Quantos pedidos com erro ou cancelamento acontecem por semana?', hint: 'Endereço errado, motoboy sem repasse, cliente que não recebeu', suffix: '/semana', placeholder: '6' },
  { key: 'ticket', n: '05', label: 'Qual o ticket médio de um pedido?', hint: 'Valor médio que o cliente paga por entrega', prefix: 'R$', placeholder: '45' },
  { key: 'motoboys', n: '06', label: 'Quantos motoboys ativos tem na operação hoje?', hint: 'Isso define o valor do MotoTaxa pra sua operação', suffix: 'motoboys', placeholder: '5' },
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
  const zoneColor = clamped < 0.35 ? GAIN : clamped < 0.7 ? GOLD : LOSS;
  return (
    <div style={{ width: 220, margin: '0 auto', textAlign: 'center' }}>
      <svg viewBox="0 0 200 110" width="220" height="121">
        <defs>
          <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={GAIN} />
            <stop offset="50%" stopColor={GOLD} />
            <stop offset="100%" stopColor={LOSS} />
          </linearGradient>
        </defs>
        <path d="M 15 100 A 85 85 0 0 1 185 100" fill="none" stroke="#2A2A31" strokeWidth="14" strokeLinecap="round" />
        <path d="M 15 100 A 85 85 0 0 1 185 100" fill="none" stroke="url(#arcGrad)" strokeWidth="14" strokeLinecap="round" opacity="0.9" />
        <g transform={`rotate(${angle} 100 100)`} style={{ transition: 'transform 1.1s cubic-bezier(.2,.8,.2,1)' }}>
          <line x1="100" y1="100" x2="100" y2="28" stroke="#F5F3EE" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="7" fill="#F5F3EE" />
      </svg>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.12em', color: zoneColor, marginTop: 4, textTransform: 'uppercase' }}>
        {label}
      </div>
    </div>
  );
}

export default function SimuladorPage() {
  const [step, setStep] = useState('intro');
  const [answers, setAnswers] = useState({});
  const [lead, setLead] = useState({ nome: '', whats: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const qIndex = step.startsWith('q') ? parseInt(step.slice(1), 10) : -1;
  const currentQ = qIndex >= 0 ? QUESTIONS[qIndex] : null;

  const results = useMemo(() => {
    const salario = parseFloat(answers.salario) || 0;
    const minutos = parseFloat(answers.minutos) || 0;
    const turnos = parseFloat(answers.turnos) || 0;
    const erros = parseFloat(answers.erros) || 0;
    const ticket = parseFloat(answers.ticket) || 0;
    const motoboys = parseFloat(answers.motoboys) || 0;

    const custoPorMinuto = salario / 220 / 60;
    const custoMensalFechamento = minutos * turnos * 22 * custoPorMinuto;
    const perdaErros = erros * 4.3 * ticket;
    const custoTotalMes = custoMensalFechamento + perdaErros;
    const custoTotalAno = custoTotalMes * 12;
    const precoMotoTaxa = motoboys * PRICE_PER_MOTOBOY;
    const percentual = custoTotalMes > 0 ? Math.min(100, (precoMotoTaxa / custoTotalMes) * 100) : 0;
    const percentualArredondado = Math.max(5, Math.ceil(percentual / 5) * 5);
    const economiaMensal = Math.max(0, custoTotalMes - precoMotoTaxa);

    return { custoMensalFechamento, perdaErros, custoTotalMes, custoTotalAno, precoMotoTaxa, percentualArredondado, economiaMensal, motoboys };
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
          salario: parseFloat(answers.salario) || 0,
          minutos_fechamento: parseFloat(answers.minutos) || 0,
          turnos_dia: parseFloat(answers.turnos) || 0,
          erros_semana: parseFloat(answers.erros) || 0,
          ticket_medio: parseFloat(answers.ticket) || 0,
          motoboys: parseFloat(answers.motoboys) || 0,
          custo_fechamento_mes: results.custoMensalFechamento,
          custo_erros_mes: results.perdaErros,
          custo_total_mes: results.custoTotalMes,
          custo_total_ano: results.custoTotalAno,
          preco_mototaxa: results.precoMotoTaxa,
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

  function shareMessage() {
    const r = results;
    const txt =
      `📊 Diagnóstico MotoTaxa — ${lead.nome}\n\n` +
      `Sua operação perde ${formatBRL(r.custoTotalMes)}/mês com controle manual:\n` +
      `• ${formatBRL(r.custoMensalFechamento)}/mês fechando turno na mão\n` +
      `• ${formatBRL(r.perdaErros)}/mês com erros e cancelamentos\n\n` +
      `O MotoTaxa resolve isso por ${formatBRL(r.precoMotoTaxa)}/mês — menos de ${r.percentualArredondado}% do que você já perde.\n\n` +
      `Quer economizar ${formatBRL(r.economiaMensal)}/mês? Responde essa mensagem.`;
    const num = cleanWhats(lead.whats);
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(txt)}`, '_blank');
  }

  const progressPct = qIndex >= 0 ? ((qIndex + 1) / QUESTIONS.length) * 100 : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#0B0B0E', color: '#F5F3EE', fontFamily: "'IBM Plex Sans', sans-serif", display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 20px', boxSizing: 'border-box' }}>
      {qIndex >= 0 && (
        <div style={{ width: '100%', maxWidth: 460, marginBottom: 28 }}>
          <div style={{ height: 2, background: '#232329', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progressPct}%`, background: GOLD, transition: 'width .4s ease' }} />
          </div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.1em', color: '#8B8B95', marginTop: 8 }}>
            PERGUNTA {qIndex + 1} DE {QUESTIONS.length}
          </div>
        </div>
      )}

      <div style={{ width: '100%', maxWidth: 460, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {step === 'intro' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: GOLD, marginBottom: 14 }}>
              DIAGNÓSTICO MOTOTAXA
            </div>
            <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 34, lineHeight: 1.15, margin: '0 0 16px' }}>
              Quanto o controle manual está <span style={{ color: LOSS }}>te custando</span> todo mês?
            </h1>
            <p style={{ color: '#8B8B95', fontSize: 15, lineHeight: 1.6, margin: '0 0 32px' }}>
              6 perguntas rápidas sobre sua operação. No fim, você vê o número exato saindo do seu caixa — e quanto dá pra economizar.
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
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 48, color: '#232329', lineHeight: 1, marginBottom: 8 }}>
              {currentQ.n}
            </div>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 24, lineHeight: 1.3, margin: '0 0 8px' }}>
              {currentQ.label}
            </h2>
            <p style={{ color: '#8B8B95', fontSize: 14, margin: '0 0 28px' }}>{currentQ.hint}</p>
            <div style={{ display: 'flex', alignItems: 'center', background: '#16161B', border: '1px solid #2A2A31', borderRadius: 12, padding: '14px 18px', marginBottom: 28 }}>
              {currentQ.prefix && <span style={{ color: GOLD, fontWeight: 600, marginRight: 8 }}>{currentQ.prefix}</span>}
              <input
                type="number"
                inputMode="decimal"
                autoFocus
                value={currentValue}
                placeholder={currentQ.placeholder}
                onChange={(e) => setAnswers({ ...answers, [currentQ.key]: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && canAdvance) goNext(); }}
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#F5F3EE', fontSize: 20, fontFamily: "'Space Grotesk', sans-serif" }}
              />
              {currentQ.suffix && <span style={{ color: '#8B8B95', fontSize: 13, marginLeft: 8 }}>{currentQ.suffix}</span>}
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
            <p style={{ color: '#8B8B95', fontSize: 14, margin: '0 0 24px' }}>Só isso. Sem cadastro, sem senha.</p>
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
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: '#8B8B95', marginBottom: 6 }}>
              RESULTADO — {lead.nome.toUpperCase()}
            </div>
            <Gauge
              ratio={results.custoTotalMes > 0 ? (results.precoMotoTaxa / (results.precoMotoTaxa + results.custoTotalMes)) * -1 + 1 : 0}
              label={results.custoTotalMes > results.precoMotoTaxa * 3 ? 'Vazamento alto' : results.custoTotalMes > results.precoMotoTaxa ? 'Vazamento moderado' : 'Sob controle'}
            />
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 44, color: LOSS, margin: '12px 0 2px', lineHeight: 1 }}>
              {formatBRL(results.custoTotalMes)}
            </div>
            <div style={{ color: '#8B8B95', fontSize: 14, marginBottom: 14 }}>saindo do seu caixa todo mês por falta de controle</div>
            <div style={{ display: 'inline-block', background: `${LOSS}14`, border: `1px solid ${LOSS}44`, borderRadius: 999, padding: '8px 16px', marginBottom: 28 }}>
              <span style={{ color: '#c8c8ce', fontSize: 13 }}>Em 1 ano, isso vira </span>
              <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, color: LOSS, fontSize: 15 }}>{formatBRL(results.custoTotalAno)}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', marginBottom: 24 }}>
              <ResultRow label="Fechamento manual de turno" value={formatBRL(results.custoMensalFechamento) + '/mês'} />
              <ResultRow label="Erros e cancelamentos" value={formatBRL(results.perdaErros) + '/mês'} />
            </div>
            <div style={{ background: '#16161B', border: `1px solid ${GAIN}33`, borderRadius: 14, padding: '20px 18px', textAlign: 'left', marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <CheckCircle2 size={18} color={GAIN} />
                <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17 }}>O MotoTaxa resolve isso</span>
              </div>
              <p style={{ color: '#c8c8ce', fontSize: 14, lineHeight: 1.6, margin: '0 0 10px' }}>
                Por {formatBRL(results.precoMotoTaxa)}/mês ({results.motoboys} motoboys × R${PRICE_PER_MOTOBOY}) — menos de{' '}
                <span style={{ color: GAIN, fontWeight: 600 }}>{results.percentualArredondado}%</span> do que você já perde.
              </p>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, color: GAIN }}>
                Economia: {formatBRL(results.economiaMensal)}/mês
              </div>
            </div>
            <button onClick={shareMessage} style={{ ...btnPrimary, width: '100%' }}>
              <Share2 size={17} style={{ marginRight: 8 }} /> Enviar relatório pro meu WhatsApp
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', background: '#16161B', border: '1px solid #2A2A31', borderRadius: 10, padding: '14px 16px' }}>
      <span style={{ fontSize: 14, color: '#c8c8ce' }}>{label}</span>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 16 }}>{value}</div>
    </div>
  );
}

const btnPrimary = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: GOLD, color: '#0B0B0E', border: 'none', borderRadius: 10, padding: '14px 22px', fontSize: 15, fontWeight: 600, fontFamily: "'IBM Plex Sans', sans-serif", cursor: 'pointer' };
const btnGhost = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: '#8B8B95', border: '1px solid #2A2A31', borderRadius: 10, padding: '14px 16px', cursor: 'pointer' };
const inputStyle = { width: '100%', background: '#16161B', border: '1px solid #2A2A31', borderRadius: 10, padding: '14px 16px', color: '#F5F3EE', fontSize: 15, fontFamily: "'IBM Plex Sans', sans-serif", outline: 'none', boxSizing: 'border-box' };