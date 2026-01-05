
import { SponsorshipTier } from './types';

export const SPONSORSHIP_TIERS: SponsorshipTier[] = [
  { name: "Aliado Estratégico", cost: 12500, totalStands: 2, color: "#10b981" }, // emerald-500
  { name: "Platino", cost: 10000, totalStands: 3, color: "#22c55e" }, // green-500
  { name: "Diamante", cost: 8125, totalStands: 2, color: "#38bdf8" }, // sky-400
  { name: "Oro", cost: 6250, totalStands: 3, color: "#facc15" }, // yellow-400
  { name: "Plata", cost: 4375, totalStands: 3, color: "#94a3b8" }, // slate-400
  { name: "Bronce", cost: 2500, totalStands: 2, color: "#fb923c" }, // orange-400
  { name: "Registro de Participantes", cost: 0, totalStands: 0, color: "#a855f7" }, // purple-500 - New tier for fixed-cost income
  { name: "Otro Patrocinio", cost: 0, totalStands: 0, color: "#64748b" }, // slate-500
];

export const VAT_RATE = 0.13;
export const ADDITIONAL_IVA_RATE = 0.02; // 2% for specific income types
