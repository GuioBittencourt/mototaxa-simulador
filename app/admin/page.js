'use client';

import React, { useState } from 'react';
import { Lock, ChevronDown, ChevronUp, MessageCircle } from 'lucide-react';

const GOLD = '#F5C107';
const LOSS = '#FF5C4D';
const GAIN = '#34D399';

function formatBRL(value) {
  if (value === null || value === undefined || !isFinite(value)) return 'R$ 0';
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [leads, setLeads] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState({});

  async function handleLogin() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível entrar.');
        setLoading(false);
        return;
      }
      setLeads(data.leads);
    } catch (e) {
      console.error(e);
      setError('Erro de conexão.');
    } finally {
      setLoading(false);
    }
  }

  function toggleExpand(id) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function whatsappLink(whats, nome) {
    const txt = `Oi! Vi que você fez o diagnóstico do MotoTaxa pra ${nome}. Bora falar sobre como economizar isso?`;
    return `https://wa.me/${whats}?text=${encodeURIComponent(txt)}`;
  }

  if (!leads) {
    return (
      <div style={pageWrap}>
        <div style={{ textAlign: 'center', maxWidth: 320, width: '100%' }}>
          <Lock size={22} color="#8B8B95" style={{ marginBottom: 14 }} />
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, margin: '0 0 16px' }}>
            Painel de leads
          </h1>
          <input
            type="password"
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            style={inputStyle}
            autoFocus
          />
          {error && <p style={{ color: LOSS, fontSize: 13, marginTop: 8 }}>{error}</p>}
          <button onClick={handleLogin} disabled={loading} style={{ ...btnPrimary, width: '100%', marginTop: 16 }}>
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={pageWrap}>
      <div style={{ width: '100%', maxWidth: 780 }}>
        <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 24, margin: '0 0 4px' }}>
          Leads capturados
        </h1>
        <p style={{ color: '#8B8B95', fontSize: 14, margin: '0 0 24px' }}>{leads.length} simulações no total</p>

        {leads.length === 0 && <p style={{ color: '#8B8B95' }}>Nenhum lead ainda.</p>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {leads.map((l) => (
            <div key={l.id} style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 16 }}>{l.nome_negocio}</div>
                  <div style={{ color: '#8B8B95', fontSize: 13 }}>{l.whatsapp}</div>
                  <div style={{ color: '#5c5c64', fontSize: 11, marginTop: 2 }}>
                    {new Date(l.created_at).toLocaleString('pt-BR')}
                  </div>
                </div>
                <a href={whatsappLink(l.whatsapp, l.nome_negocio)} target="_blank" rel="noopener noreferrer" style={btnGhostSmall}>
                  <MessageCircle size={14} style={{ marginRight: 6 }} /> Chamar
                </a>
              </div>

              <div style={statsRow}>
                <Stat label="Perde/mês" value={formatBRL(l.custo_total_mes)} color={LOSS} />
                <Stat label="Perde/ano" value={formatBRL(l.custo_total_ano)} color={LOSS} />
                <Stat label="Economiza/mês" value={formatBRL(l.economia_mensal)} color={GAIN} />
              </div>

              <button onClick={() => toggleExpand(l.id)} style={expandBtn}>
                {expanded[l.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {expanded[l.id] ? ' Ver menos' : ' Ver todos os dados'}
              </button>

              {expanded[l.id] && (
                <div style={detailGrid}>
                  <Detail label="Salário fechamento" value={formatBRL(l.salario)} />
                  <Detail label="Min. por turno" value={`${l.minutos_fechamento} min`} />
                  <Detail label="Turnos/dia" value={l.turnos_dia} />
                  <Detail label="Erros/semana" value={l.erros_semana} />
                  <Detail label="Ticket médio" value={formatBRL(l.ticket_medio)} />
                  <Detail label="Motoboys" value={l.motoboys} />
                  <Detail label="Custo fechamento/mês" value={formatBRL(l.custo_fechamento_mes)} />
                  <Detail label="Custo erros/mês" value={formatBRL(l.custo_erros_mes)} />
                  <Detail label="Preço MotoTaxa" value={formatBRL(l.preco_mototaxa)} />
                  <Detail label="% do que já perde" value={`${l.percentual_economia}%`} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 10, letterSpacing: '0.08em', color: '#8B8B95', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 16, color }}>{value}</div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#5c5c64' }}>{label}</div>
      <div style={{ fontSize: 13, color: '#c8c8ce' }}>{value}</div>
    </div>
  );
}

const pageWrap = {
  minHeight: '100vh',
  width: '100%',
  background: '#0B0B0E',
  color: '#F5F3EE',
  fontFamily: "'IBM Plex Sans', sans-serif",
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '48px 20px',
  boxSizing: 'border-box',
};

const cardStyle = {
  background: '#16161B',
  border: '1px solid #2A2A31',
  borderRadius: 12,
  padding: '16px 18px',
};

const statsRow = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: 12,
  marginTop: 14,
  paddingTop: 14,
  borderTop: '1px solid #2A2A31',
};

const detailGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
  gap: 10,
  marginTop: 12,
  paddingTop: 12,
  borderTop: '1px solid #2A2A31',
};

const expandBtn = {
  display: 'flex',
  alignItems: 'center',
  background: 'none',
  border: 'none',
  color: '#8B8B95',
  fontSize: 12,
  cursor: 'pointer',
  marginTop: 10,
  padding: 0,
};

const btnPrimary = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: GOLD,
  color: '#0B0B0E',
  border: 'none',
  borderRadius: 10,
  padding: '14px 22px',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
};

const btnGhostSmall = {
  display: 'inline-flex',
  alignItems: 'center',
  background: 'transparent',
  color: GAIN,
  border: `1px solid ${GAIN}44`,
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
};

const inputStyle = {
  width: '100%',
  background: '#16161B',
  border: '1px solid #2A2A31',
  borderRadius: 10,
  padding: '14px 16px',
  color: '#F5F3EE',
  fontSize: 15,
  outline: 'none',
  boxSizing: 'border-box',
};