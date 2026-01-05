
import React, { useState, useCallback } from 'react';
import { Sponsor, Payment, WaitingListEntry, PaymentMethod } from './types';
import SponsorManagement from './components/SponsorManagement';
import Dashboard from './components/Dashboard';

// Helper function to convert File to Base64
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });

const App: React.FC = () => {
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingListEntry[]>([]);
  const [logoSrc, setLogoSrc] = useState<string | null>(() => localStorage.getItem('congressLogo'));

  const handleAddSponsor = useCallback((sponsorData: Omit<Sponsor, 'id' | 'payments' | 'discount'>, initialPaymentAmount: number, discount: number) => {
    const newSponsor: Sponsor = {
      ...sponsorData,
      id: `sponsor-${Date.now()}-${Math.random()}`,
      payments: [],
      discount: discount > 0 ? discount : undefined,
    };

    if (initialPaymentAmount > 0) {
      const initialPayment: Payment = {
        id: `payment-${Date.now()}-${Math.random()}`,
        amount: initialPaymentAmount,
        date: new Date().toISOString(),
        method: 'transferencia', // Default method for initial payment
      };
      newSponsor.payments.push(initialPayment);
    }

    setSponsors(prevSponsors => [...prevSponsors, newSponsor]);
  }, []);
  
  const handleAddOtherSponsor = useCallback((name: string, agreedCost: number, initialPaymentAmount: number, discount: number) => {
    if (!name.trim() || agreedCost <= 0) return;
    const newSponsor: Sponsor = {
      id: `sponsor-${Date.now()}-${Math.random()}`,
      name,
      tierName: 'Otro Patrocinio',
      agreedCost,
      payments: [],
      discount: discount > 0 ? discount : undefined,
    };

    if (initialPaymentAmount > 0) {
      const initialPayment: Payment = {
        id: `payment-${Date.now()}-${Math.random()}`,
        amount: initialPaymentAmount,
        date: new Date().toISOString(),
        method: 'transferencia', // Default method for initial payment
      };
      newSponsor.payments.push(initialPayment);
    }
    setSponsors(prevSponsors => [...prevSponsors, newSponsor]);
  }, []);

  const handleUpdateSponsor = useCallback((sponsorId: string, updatedSponsor: Partial<Omit<Sponsor, 'payments'>>) => {
    setSponsors(prevSponsors =>
      prevSponsors.map(sponsor =>
        sponsor.id === sponsorId ? { ...sponsor, ...updatedSponsor } : sponsor
      )
    );
  }, []);

  const handleDeleteSponsor = useCallback((sponsorId: string) => {
    setSponsors(prevSponsors => prevSponsors.filter(sponsor => sponsor.id !== sponsorId));
  }, []);

  const handleAddPayment = useCallback((sponsorId: string, paymentData: { amount: number; date: string; method: PaymentMethod; reference?: string; attachment?: string }) => {
    setSponsors(prevSponsors =>
      prevSponsors.map(sponsor => {
        if (sponsor.id === sponsorId) {
          const newPayment: Payment = {
            id: `payment-${Date.now()}-${Math.random()}`,
            ...paymentData,
          };
          return { ...sponsor, payments: [...sponsor.payments, newPayment] };
        }
        return sponsor;
      })
    );
  }, []);

  const handleDeletePayment = useCallback((sponsorId: string, paymentId: string) => {
    setSponsors(prevSponsors =>
      prevSponsors.map(sponsor => {
        if (sponsor.id === sponsorId) {
          const updatedPayments = sponsor.payments.filter(p => p.id !== paymentId);
          return { ...sponsor, payments: updatedPayments };
        }
        return sponsor;
      })
    );
  }, []);

  const handleAddWaitingList = useCallback((companyName: string, desiredTier: string) => {
    if (!companyName.trim() || !desiredTier.trim()) return;
    const newEntry: WaitingListEntry = {
      id: `wait-${Date.now()}-${Math.random()}`,
      companyName,
      desiredTier,
    };
    setWaitingList(prev => [...prev, newEntry]);
  }, []);

  const handleDeleteWaitingList = useCallback((id: string) => {
    setWaitingList(prev => prev.filter(entry => entry.id !== id));
  }, []);

  const handleLogoUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setLogoSrc(base64);
        localStorage.setItem('congressLogo', base64);
      } catch (error) {
        console.error("Error converting file to base64:", error);
        alert("Hubo un error al subir el logo. Intente de nuevo.");
      }
    }
  }, []);

  const handleRemoveLogo = useCallback(() => {
    setLogoSrc(null);
    localStorage.removeItem('congressLogo');
  }, []);


  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 text-center flex flex-col items-center">
          {logoSrc && (
            <img
              src={logoSrc}
              alt="Logo del Congreso"
              className="h-60 w-auto object-contain mb-4 max-w-full"
            />
          )}
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight">
            Dashboard de Patrocinios
          </h1>
          <p className="mt-2 text-lg text-slate-600">
            Gestión en tiempo real de patrocinadores y stands para el congreso.
          </p>
          <div className="mt-4 flex gap-2">
            <label htmlFor="logo-upload" className="cursor-pointer bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors duration-200 text-sm">
              {logoSrc ? 'Cambiar Logo' : 'Subir Logo'}
              <input
                id="logo-upload"
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
            {logoSrc && (
              <button
                onClick={handleRemoveLogo}
                className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors duration-200 text-sm"
              >
                Quitar Logo
              </button>
            )}
          </div>
        </header>
        <main className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3">
            <SponsorManagement
              sponsors={sponsors}
              onAddSponsor={handleAddSponsor}
              onAddOtherSponsor={handleAddOtherSponsor}
              onUpdateSponsor={handleUpdateSponsor}
              onDeleteSponsor={handleDeleteSponsor}
              onAddPayment={handleAddPayment}
              onDeletePayment={handleDeletePayment}
              waitingList={waitingList}
              onAddWaitingList={handleAddWaitingList}
              onDeleteWaitingList={handleDeleteWaitingList}
            />
          </div>
          <div className="lg:col-span-2">
            <Dashboard sponsors={sponsors} />
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;