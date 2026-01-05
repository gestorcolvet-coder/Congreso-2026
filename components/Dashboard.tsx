
import React, { useMemo, useState } from 'react';
import { Sponsor } from '../types';
import { SPONSORSHIP_TIERS, VAT_RATE, ADDITIONAL_IVA_RATE } from '../constants'; // Import ADDITIONAL_IVA_RATE
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import PaymentCalendar from './PaymentCalendar';

interface DashboardProps {
  sponsors: Sponsor[];
}

interface CalendarEvent {
  date: Date;
  description: string;
  amount: number;
  sponsorName: string;
}

const AvailableStandsModal: React.FC<{
  onClose: () => void;
  availability: Array<{ name: string; available: number; total: number; color: string; }>;
}> = ({ onClose, availability }) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md animate-fade-in" onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-center mb-4 border-b pb-3">
        <h3 className="text-xl font-bold text-slate-800">Disponibilidad de Stands</h3>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-2xl font-bold leading-none">&times;</button>
      </div>
      <div className="space-y-4">
        {availability.map(tier => (
          <div key={tier.name}>
            <div className="flex justify-between items-center mb-1">
              <span className="font-semibold text-slate-700">{tier.name}</span>
              <span className="text-sm font-mono text-slate-500">{tier.available} de {tier.total} disponibles</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5">
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${((tier.total - tier.available) / tier.total) * 100}%`, backgroundColor: tier.color }}></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);


const StatCard: React.FC<{ title: string; value: string; subValue?: string; className?: string }> = ({ title, value, subValue, className }) => (
  <div className={`p-4 rounded-xl ${className}`}>
    <h3 className="text-sm font-medium opacity-70">{title}</h3>
    <p className="mt-1 text-2xl font-semibold">{value}</p>
    {subValue && <p className="text-xs opacity-70 mt-1">{subValue}</p>}
  </div>
);

const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const goal = payload.find((p: any) => p.dataKey === 'goal');
    const collected = payload.find((p: any) => p.dataKey === 'collected');
    const percentage = goal?.value > 0 ? ((collected?.value / goal.value) * 100).toFixed(1) : 0;
    
    return (
      <div className="bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-xl">
        <p className="font-bold text-slate-800">{label}</p>
        <p className="text-slate-500">
          Meta Neta (post-desc.): {goal?.value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
        </p>
        <p style={{ color: collected?.payload.color, fontWeight: 'bold' }}>
          Recaudado Neto: {collected?.value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })} ({percentage}%)
        </p>
      </div>
    );
  }
  return null;
};

const Dashboard: React.FC<DashboardProps> = ({ sponsors }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const { 
    netGoal,
    netCollected,
    totalVATCollected,
    totalAdditionalIVACollected, // New variable for additional IVA
    totalStands, 
    standsSold, 
    chartData,
    standsAvailability,
    calendarPaymentEvents
  } = useMemo(() => {
    let calculatedNetGoal = 0;
    let calculatedNetCollected = 0;
    let calculatedVATCollected = 0; // For 13% VAT
    let calculatedAdditionalIVACollected = 0; // For 2% IVA (e.g., registrations)
    const allCalendarEvents: CalendarEvent[] = [];

    sponsors.forEach(sponsor => {
      const tier = SPONSORSHIP_TIERS.find(t => t.name === sponsor.tierName);
      const isRegistroDeParticipantesTier = sponsor.tierName === "Registro de Participantes";

      const baseCost = sponsor.agreedCost ?? tier?.cost ?? 0;
      const discountPercentage = sponsor.discount ?? 0;
      const discountAmount = baseCost * (discountPercentage / 100);
      const netCost = baseCost - discountAmount;
      
      calculatedNetGoal += netCost;
      
      sponsor.payments.forEach(payment => {
          let netPayment: number;
          let vatOnPayment: number;

          if (isRegistroDeParticipantesTier) {
            // For "Registro de Participantes", apply 2% IVA
            netPayment = payment.amount / (1 + ADDITIONAL_IVA_RATE);
            vatOnPayment = payment.amount - netPayment;
            calculatedAdditionalIVACollected += vatOnPayment;
          } else {
            // For other tiers, apply 13% VAT
            netPayment = payment.amount / (1 + VAT_RATE);
            vatOnPayment = payment.amount - netPayment;
            calculatedVATCollected += vatOnPayment;
          }
          calculatedNetCollected += netPayment;

          allCalendarEvents.push({
            date: new Date(payment.date),
            description: `Pago de ${sponsor.name} (${sponsor.tierName})`,
            amount: payment.amount,
            sponsorName: sponsor.name,
          });
      });
    });

    // Stand counts
    const sharedStands = 3;
    const nonSharedStands = SPONSORSHIP_TIERS
        .filter(t => t.totalStands > 0 && t.name !== "Aliado Estratégico" && t.name !== "Platino")
        .reduce((sum, tier) => sum + tier.totalStands, 0);
    const totalStands = sharedStands + nonSharedStands;
    const standsSold = sponsors.filter(s => {
      const tier = SPONSORSHIP_TIERS.find(t => t.name === s.tierName);
      return tier && tier.totalStands > 0;
    }).length;

    // Chart data
    const chartData = SPONSORSHIP_TIERS
      .filter(tier => tier.name !== 'Otro Patrocinio') // "Otro Patrocinio" is usually not charted explicitly
      .map(tier => {
        const sponsorsInTier = sponsors.filter(s => s.tierName === tier.name);
        const isRegistroDeParticipantesTier = tier.name === "Registro de Participantes";
        
        const netCollectedInTier = sponsorsInTier.reduce((sum, s) => {
            const paymentsSum = s.payments.reduce((pSum, p) => pSum + p.amount, 0);
            return sum + (paymentsSum / (isRegistroDeParticipantesTier ? (1 + ADDITIONAL_IVA_RATE) : (1 + VAT_RATE)));
        }, 0);

        const netGoalInTier = sponsorsInTier.reduce((sum, s) => {
            const cost = s.agreedCost ?? tier.cost;
            const discount = s.discount ?? 0;
            const discountAmount = cost * (discount / 100);
            return sum + (cost - discountAmount);
        }, 0);

        return { name: tier.name, goal: netGoalInTier, collected: netCollectedInTier, color: tier.color };
    });

    // Stand availability for modal
    const sharedSponsorsCount = sponsors.filter(s => s.tierName === 'Aliado Estratégico' || s.tierName === 'Platino').length;
    const standsAvailability = SPONSORSHIP_TIERS
        .filter(tier => tier.totalStands > 0 && tier.name !== 'Aliado Estratégico' && tier.name !== 'Platino')
        .map(tier => {
            const sponsorsInTier = sponsors.filter(s => s.tierName === tier.name);
            return { name: tier.name, available: tier.totalStands - sponsorsInTier.length, total: tier.totalStands, color: tier.color };
        });
    standsAvailability.unshift({ name: 'Aliado Estratégico / Platino', available: sharedStands - sharedSponsorsCount, total: sharedStands, color: SPONSORSHIP_TIERS.find(t => t.name === 'Aliado Estratégico')?.color ?? '#10b981' });

    return { 
        netGoal: calculatedNetGoal,
        netCollected: calculatedNetCollected,
        totalVATCollected: calculatedVATCollected,
        totalAdditionalIVACollected: calculatedAdditionalIVACollected, // Return the new IVA collected
        totalStands, 
        standsSold, 
        chartData, 
        standsAvailability,
        calendarPaymentEvents: allCalendarEvents,
    };
  }, [sponsors]);
  
  const formatCurrency = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 });
  const overallProgress = netGoal > 0 ? (netCollected / netGoal) * 100 : 0;
  const standsSoldProgress = totalStands > 0 ? (standsSold / totalStands) * 100 : 0;

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg sticky top-8">
      {isModalOpen && <AvailableStandsModal onClose={() => setIsModalOpen(false)} availability={standsAvailability} />}
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-slate-900">Resumen Financiero</h2>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-slate-300 transition-colors"
        >
          Ver Stands Disponibles
        </button>
      </div>
      
      <div className="mb-6">
          <div className="flex justify-between mb-1">
              <span className="text-base font-medium text-sky-600">Progreso Ingresos Netos</span>
              <span className="text-sm font-medium text-sky-600">{overallProgress.toFixed(2)}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-4">
              <div className="bg-sky-500 h-4 rounded-full transition-all duration-500" style={{ width: `${overallProgress}%` }}></div>
          </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <StatCard title="Meta Ingresos (Neto)" value={formatCurrency(netGoal)} className="bg-sky-100 text-sky-900" />
        <StatCard title="Ingresos Totales (Neto)" value={formatCurrency(netCollected)} subValue={`${overallProgress.toFixed(1)}% de la meta`} className="bg-green-100 text-green-900" />
        <StatCard title="Ingresos Pendientes (Neto)" value={formatCurrency(netGoal - netCollected)} className="bg-amber-100 text-amber-900" />
        <StatCard title="IVA Recaudado (13%)" value={formatCurrency(totalVATCollected)} className="bg-slate-200 text-slate-900" />
        <StatCard title="IVA Adicional (2%) Recaudado" value={formatCurrency(totalAdditionalIVACollected)} className="bg-purple-100 text-purple-900" /> {/* New StatCard for additional IVA */}
         <StatCard 
            title="Ocupación de Stands" 
            value={`${standsSold} / ${totalStands}`} 
            subValue={`(${standsSoldProgress.toFixed(1)}%)`}
            className="bg-violet-100 text-violet-900"
        />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-4">Progreso por Patrocinio (Neto)</h2>
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 30, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fill: '#64748b' }} fontSize={12} interval={0} angle={-20} textAnchor="end" height={60} />
            <YAxis tick={{ fill: '#64748b' }} tickFormatter={(value) => `$${Number(value)/1000}k`} />
            <Tooltip content={<CustomTooltip />} cursor={{fill: 'rgba(100, 116, 139, 0.1)'}} />
            <Legend wrapperStyle={{ color: '#475569' }} />
            <Bar dataKey="goal" name="Meta Neta" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
            <Bar dataKey="collected" name="Recaudado Neto" radius={[4, 4, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2 className="text-2xl font-bold text-slate-900 mt-8 mb-4">Calendario de Pagos</h2>
      <PaymentCalendar paymentEvents={calendarPaymentEvents} />
    </div>
  );
};

export default Dashboard;
