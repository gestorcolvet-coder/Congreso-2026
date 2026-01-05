
import React, { useState, useMemo, useEffect } from 'react';
import { Sponsor, Payment, WaitingListEntry, SponsorshipTier, PaymentMethod } from '../types';
import { SPONSORSHIP_TIERS, VAT_RATE, ADDITIONAL_IVA_RATE } from '../constants'; // Import ADDITIONAL_IVA_RATE

interface SponsorManagementProps {
  sponsors: Sponsor[];
  onAddSponsor: (sponsor: Omit<Sponsor, 'id' | 'payments' | 'discount'>, initialPayment: number, discount: number) => void;
  onAddOtherSponsor: (name: string, agreedCost: number, initialPayment: number, discount: number) => void;
  onUpdateSponsor: (sponsorId: string, updatedSponsor: Partial<Sponsor>) => void;
  onDeleteSponsor: (sponsorId: string) => void;
  onAddPayment: (sponsorId: string, paymentData: { amount: number; date: string; method: PaymentMethod; reference?: string; attachment?: string }) => void;
  onDeletePayment: (sponsorId: string, paymentId: string) => void;
  waitingList: WaitingListEntry[];
  onAddWaitingList: (companyName: string, desiredTier: string) => void;
  onDeleteWaitingList: (id: string) => void;
}

const formatCurrency = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 });

const AddSponsorForm: React.FC<{ tier: SponsorshipTier; onAddSponsor: (sponsor: Omit<Sponsor, 'id' | 'payments' | 'discount'>, initialPayment: number, discount: number) => void; }> = ({ tier, onAddSponsor }) => {
  const [name, setName] = useState('');
  const [initialPayment, setInitialPayment] = useState<string>('');
  const [agreedCost, setAgreedCost] = useState<string>('');
  const [discount, setDiscount] = useState<string>('');
  
  const isVariableCost = tier.cost === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() === '') {
        alert('El nombre del patrocinador no puede estar vacío.');
        return;
    }
    // If it's a fixed-cost tier (like Registro de Participantes) and the cost is not 0, use tier.cost
    // If it's a variable-cost tier (like Otro Patrocinio), require agreedCost
    if (isVariableCost && (!agreedCost || Number(agreedCost) <= 0)) {
        alert('Debe especificar un costo acordado para este patrocinio.');
        return;
    }

    const sponsorData: Omit<Sponsor, 'id' | 'payments' | 'discount'> = {
      name: name.trim(),
      tierName: tier.name,
      ...(isVariableCost && { agreedCost: Number(agreedCost) }), // Only set agreedCost if tier is variable cost
    };

    onAddSponsor(sponsorData, Number(initialPayment) || 0, Number(discount) || 0);
    setName('');
    setInitialPayment('');
    setAgreedCost('');
    setDiscount('');
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col sm:flex-row gap-3 flex-wrap">
      <input
        type="text"
        placeholder={tier.name === "Registro de Participantes" ? "Nombre / ID del Participante" : "Nombre del Patrocinador"}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-grow bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
      />
      {isVariableCost && ( // Only show agreedCost input for truly variable cost tiers (like "Otro Patrocinio")
         <input
            type="number"
            placeholder="Costo Acordado"
            value={agreedCost}
            onChange={(e) => setAgreedCost(e.target.value)}
            className="w-full sm:w-40 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
            min="0"
            step="100"
            required
        />
      )}
       <input
        type="number"
        placeholder="Descuento (%)"
        value={discount}
        onChange={(e) => setDiscount(e.target.value)}
        className="w-full sm:w-44 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
        min="0"
        max="100"
        step="1"
      />
      <input
        type="number"
        placeholder="Pago Inicial (Opcional)"
        value={initialPayment}
        onChange={(e) => setInitialPayment(e.target.value)}
        className="w-full sm:w-48 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
        min="0"
        step="100"
      />
      <button
        type="submit"
        className="bg-sky-600 text-white font-semibold rounded-lg px-4 py-2 hover:bg-sky-700 transition-colors duration-200 shadow-sm hover:shadow-md"
      >
        Agregar
      </button>
    </form>
  );
};

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });


const SponsorDetails: React.FC<{
    sponsor: Sponsor;
    tierCost: number;
    onUpdateSponsor: (sponsorId: string, updatedSponsor: Partial<Sponsor>) => void;
    onDeleteSponsor: (sponsorId: string) => void;
    onAddPayment: (sponsorId: string, paymentData: { amount: number; date: string; method: PaymentMethod; reference?: string; attachment?: string }) => void;
    onDeletePayment: (sponsorId: string, paymentId: string) => void;
}> = ({ sponsor, tierCost, onUpdateSponsor, onDeleteSponsor, onAddPayment, onDeletePayment }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [newPaymentAmount, setNewPaymentAmount] = useState('');
    const [newPaymentDate, setNewPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>('transferencia');
    const [newPaymentReference, setNewPaymentReference] = useState('');
    const [newPaymentAttachment, setNewPaymentAttachment] = useState<string | undefined>();
    const [paymentAttachmentName, setPaymentAttachmentName] = useState('');

    const [commitmentFormSrc, setCommitmentFormSrc] = useState<string | undefined>(sponsor.commitmentForm);
    const [commitmentFormName, setCommitmentFormName] = useState('');

    const [sponsorLogoSrc, setSponsorLogoSrc] = useState<string | undefined>(sponsor.logo);
    const [sponsorLogoName, setSponsorLogoName] = useState('');


    useEffect(() => {
        setCommitmentFormSrc(sponsor.commitmentForm);
        if (sponsor.commitmentForm) {
            // Attempt to extract filename from Base64 Data URL, or default
            const parts = sponsor.commitmentForm.split(';base64,');
            if (parts.length > 0 && parts[0].includes('name=')) {
                setCommitmentFormName(decodeURIComponent(parts[0].split('name=')[1]));
            } else {
                setCommitmentFormName(`Formulario Adjunto (${sponsor.commitmentForm.substring(0, 20)}...)`);
            }
        } else {
            setCommitmentFormName('');
        }
    }, [sponsor.commitmentForm]);

    useEffect(() => {
        setSponsorLogoSrc(sponsor.logo);
        if (sponsor.logo) {
            const parts = sponsor.logo.split(';base64,');
            if (parts.length > 0 && parts[0].includes('name=')) {
                setSponsorLogoName(decodeURIComponent(parts[0].split('name=')[1]));
            } else {
                setSponsorLogoName(`Logo Adjunto (${sponsor.logo.substring(0, 20)}...)`);
            }
        } else {
            setSponsorLogoName('');
        }
    }, [sponsor.logo]);


    const { baseCost, discountAmount, netCost, vatAmount, totalCostWithVat, totalPaid, progress, pendingBalance } = useMemo(() => {
        const isRegistroDeParticipantesTier = sponsor.tierName === "Registro de Participantes";
        const applicableVATRate = isRegistroDeParticipantesTier ? ADDITIONAL_IVA_RATE : VAT_RATE;

        const baseCost = sponsor.agreedCost ?? tierCost;
        const discountPercentage = sponsor.discount ?? 0;
        const discountAmount = baseCost * (discountPercentage / 100);
        const netCost = baseCost - discountAmount;
        const vatAmount = netCost * applicableVATRate;
        const totalCostWithVat = netCost + vatAmount;
        const totalPaid = sponsor.payments.reduce((sum, p) => sum + p.amount, 0);
        const progress = totalCostWithVat > 0 ? Math.min((totalPaid / totalCostWithVat) * 100, 100) : (totalCostWithVat === 0 ? 100 : 0);
        const pendingBalance = totalCostWithVat - totalPaid;
        return { baseCost, discountAmount, netCost, vatAmount, totalCostWithVat, totalPaid, progress, pendingBalance };
    }, [sponsor, tierCost]);

    const handleAddPayment = (e: React.FormEvent) => {
        e.preventDefault();
        const amount = Number(newPaymentAmount);
        if (amount > 0 && newPaymentDate) {
            onAddPayment(sponsor.id, { 
                amount,
                date: new Date(newPaymentDate).toISOString(),
                method: newPaymentMethod,
                reference: newPaymentReference || undefined,
                attachment: newPaymentAttachment
            });
            setNewPaymentAmount('');
            setNewPaymentDate(new Date().toISOString().split('T')[0]);
            setNewPaymentMethod('transferencia');
            setNewPaymentReference('');
            setNewPaymentAttachment(undefined);
            setPaymentAttachmentName('');
        }
    };
    
    const handlePaymentFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setPaymentAttachmentName(file.name);
            const base64 = await fileToBase64(file);
            setNewPaymentAttachment(base64);
        }
    };

    const handleCommitmentFormUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                const base64 = await fileToBase64(file);
                // Add filename to the base64 string for easier retrieval later
                const base64WithName = base64.replace(';base64,', `;name=${encodeURIComponent(file.name)};base64,`);
                setCommitmentFormSrc(base64WithName);
                setCommitmentFormName(file.name);
                onUpdateSponsor(sponsor.id, { commitmentForm: base64WithName });
            } catch (error) {
                console.error("Error uploading commitment form:", error);
                alert("Hubo un error al subir el formulario de compromiso. Intente de nuevo.");
            }
        }
    };

    const handleRemoveCommitmentForm = () => {
        setCommitmentFormSrc(undefined);
        setCommitmentFormName('');
        onUpdateSponsor(sponsor.id, { commitmentForm: undefined });
    };

    const handleSponsorLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                const base64 = await fileToBase64(file);
                const base64WithName = base64.replace(';base64,', `;name=${encodeURIComponent(file.name)};base64,`);
                setSponsorLogoSrc(base64WithName);
                setSponsorLogoName(file.name);
                onUpdateSponsor(sponsor.id, { logo: base64WithName });
            } catch (error) {
                console.error("Error uploading sponsor logo:", error);
                alert("Hubo un error al subir el logo del patrocinador. Intente de nuevo.");
            }
        }
    };

    const handleRemoveSponsorLogo = () => {
        setSponsorLogoSrc(undefined);
        setSponsorLogoName('');
        onUpdateSponsor(sponsor.id, { logo: undefined });
    };

    const isImage = (base64: string) => base64.startsWith('data:image');
    const isPdf = (base64: string) => base64.startsWith('data:application/pdf');


    return (
        <div className="bg-slate-100 rounded-lg transition-all duration-300">
            <div className="flex flex-col sm:flex-row items-center gap-3 p-3">
                <div className="flex items-center gap-3 flex-grow">
                    {sponsorLogoSrc ? (
                        <img src={sponsorLogoSrc} alt={`${sponsor.name} Logo`} className="h-12 w-12 object-contain rounded-md flex-shrink-0" />
                    ) : (
                        <div className="h-12 w-12 bg-slate-200 rounded-md flex items-center justify-center text-slate-400 flex-shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-4-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        </div>
                    )}
                    <input
                        type="text"
                        value={sponsor.name}
                        onChange={(e) => onUpdateSponsor(sponsor.id, { name: e.target.value })}
                        className="flex-grow bg-white text-slate-800 rounded-md px-3 py-1.5 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 w-full sm:w-auto"
                    />
                </div>
                 <div className="relative w-full sm:w-36">
                    <input
                        type="number"
                        placeholder="Descuento"
                        value={sponsor.discount || ''}
                        onChange={(e) => onUpdateSponsor(sponsor.id, { discount: Number(e.target.value) || undefined })}
                        className="w-full bg-white text-slate-800 rounded-md pl-3 pr-8 py-1.5 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                        min="0" max="100"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">%</span>
                </div>
                <div className="flex-grow w-full">
                    <div className="flex justify-between mb-1">
                        <span className="text-xs font-medium text-slate-600">
                            {formatCurrency(totalPaid)} / {formatCurrency(totalCostWithVat)}
                        </span>
                        <span className="text-xs font-semibold text-red-600">
                           Saldo: {formatCurrency(pendingBalance)}
                        </span>
                    </div>
                    <div className="w-full bg-slate-300 rounded-full h-2 relative">
                        <div className="bg-green-500 h-2 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                    </div>
                     <div className="text-right text-[10px] text-slate-500 mt-1">
                        Neto: {formatCurrency(netCost)} + IVA: {formatCurrency(vatAmount)}
                        {discountAmount > 0 && <span className="text-amber-600 ml-1"> (Desc. {formatCurrency(discountAmount)})</span>}
                    </div>
                </div>
                 <button onClick={() => setIsExpanded(!isExpanded)} className="text-slate-500 hover:text-sky-600 transition-colors p-1.5 rounded-full hover:bg-sky-100 text-xs font-semibold flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                    Pagos
                </button>
                <button onClick={() => onDeleteSponsor(sponsor.id)} className="text-slate-400 hover:text-red-500 transition-colors p-1.5 rounded-full hover:bg-red-500/10">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                </button>
            </div>

            {/* Logo and Commitment Form Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 px-3 pb-3 mt-2 pt-3 border-t border-slate-200">
                <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Logo del Patrocinador</h4>
                    <div className="flex items-center gap-2">
                        {sponsorLogoSrc ? (
                            <>
                                <a href={sponsorLogoSrc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-white rounded-md hover:bg-slate-50 transition">
                                    <img src={sponsorLogoSrc} alt="Logo del Patrocinador" className="h-8 w-8 object-contain rounded" />
                                    <span className="text-sm text-sky-600 truncate">{sponsorLogoName || "Ver Logo Adjunto"}</span>
                                </a>
                                <button
                                    onClick={handleRemoveSponsorLogo}
                                    className="text-slate-400 hover:text-red-500 p-1 rounded-full hover:bg-red-100 transition"
                                    title="Quitar Logo"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </>
                        ) : (
                            <label className="flex-grow w-full bg-white text-slate-500 rounded-md px-2 py-1 border border-slate-300 text-sm cursor-pointer hover:bg-slate-50 flex items-center justify-center">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-3-3v6m-6 4h12a2 2 0 002-2V6a2 2 0 00-2-2H9a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Adjuntar Logo del Patrocinador
                                <input type="file" onChange={handleSponsorLogoUpload} className="hidden" accept="image/*"/>
                            </label>
                        )}
                    </div>
                </div>

                <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Formulario de Compromiso</h4>
                    <div className="flex items-center gap-2">
                        {commitmentFormSrc ? (
                            <>
                                {isImage(commitmentFormSrc) ? (
                                    <a href={commitmentFormSrc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-white rounded-md hover:bg-slate-50 transition">
                                        <img src={commitmentFormSrc} alt="Formulario de Compromiso" className="h-8 w-8 object-cover rounded" />
                                        <span className="text-sm text-sky-600 truncate">{commitmentFormName || "Ver Imagen Adjunta"}</span>
                                    </a>
                                ) : isPdf(commitmentFormSrc) ? (
                                    <a href={commitmentFormSrc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-white rounded-md hover:bg-slate-50 transition">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-500 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0113 3.414L16.586 7A2 2 0 0118 8.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 2h2v1H6V6zm0 3h8v1H6V9zm0 3h8v1H6v-1z" clipRule="evenodd" /></svg>
                                        <span className="text-sm text-sky-600 truncate">{commitmentFormName || "Ver PDF Adjunto"}</span>
                                    </a>
                                ) : (
                                    <a href={commitmentFormSrc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-white rounded-md hover:bg-slate-50 transition">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                        <span className="text-sm text-sky-600 truncate">{commitmentFormName || "Ver Archivo Adjunto"}</span>
                                    </a>
                                )}
                                <button
                                    onClick={handleRemoveCommitmentForm}
                                    className="text-slate-400 hover:text-red-500 p-1 rounded-full hover:bg-red-100 transition"
                                    title="Quitar Formulario"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </>
                        ) : (
                            <label className="flex-grow w-full bg-white text-slate-500 rounded-md px-2 py-1 border border-slate-300 text-sm cursor-pointer hover:bg-slate-50 flex items-center justify-center">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-3-3v6m-6 4h12a2 2 0 002-2V6a2 2 0 00-2-2H9a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Adjuntar Formulario de Compromiso
                                <input type="file" onChange={handleCommitmentFormUpload} className="hidden" accept="image/*,.pdf"/>
                            </label>
                        )}
                    </div>
                </div>
            </div>
            {isExpanded && (
                <div className="px-3 pb-3 mt-2 pt-3 border-t border-slate-200 animate-fade-in">
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Historial de Pagos</h4>
                    {sponsor.payments.length === 0 ? (
                        <p className="text-xs text-slate-500">No se han registrado pagos.</p>
                    ) : (
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2 mb-4">
                        {sponsor.payments.map(payment => (
                            <div key={payment.id} className="flex justify-between items-center text-xs p-2 bg-white rounded-md">
                                <div className="flex items-center gap-3">
                                   {payment.attachment ? (
                                    <a href={payment.attachment} target="_blank" rel="noopener noreferrer" className="w-8 h-8 flex-shrink-0">
                                        {isImage(payment.attachment) ? (
                                            <img src={payment.attachment} alt="Adjunto" className="w-full h-full object-cover rounded"/>
                                        ) : (
                                            <div className="w-full h-full bg-slate-200 rounded flex items-center justify-center text-slate-400">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" /></svg>
                                            </div>
                                        )}
                                    </a>
                                   ) : (
                                    <div className="w-8 h-8 flex-shrink-0 bg-slate-200 rounded flex items-center justify-center text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" /></svg>
                                    </div>
                                   )}
                                   <div>
                                    <span className="font-mono text-slate-700 block font-semibold">{formatCurrency(payment.amount)}</span>
                                    <span className="text-slate-400">({new Date(payment.date).toLocaleDateString()})</span>
                                   </div>
                                </div>
                                <div>
                                    <span className="block text-right text-slate-700 capitalize">{payment.method}</span>
                                    {payment.reference && <span className="block text-right font-mono text-slate-400 text-[10px]">Ref: {payment.reference}</span>}
                                </div>
                                <button onClick={() => onDeletePayment(sponsor.id, payment.id)} className="text-slate-400 hover:text-red-500">
                                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        ))}
                        </div>
                    )}
                    <form onSubmit={handleAddPayment} className="mt-3 space-y-2">
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input type="number" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} placeholder="Monto" className="w-full bg-white text-slate-800 rounded-md px-2 py-1 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" min="0" required/>
                            <input type="date" value={newPaymentDate} onChange={(e) => setNewPaymentDate(e.target.value)} placeholder="Fecha de Pago" className="w-full bg-white text-slate-800 rounded-md px-2 py-1 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" required/>
                            <select value={newPaymentMethod} onChange={(e) => setNewPaymentMethod(e.target.value as PaymentMethod)} className="w-full bg-white text-slate-800 rounded-md px-2 py-1 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm">
                                <option value="transferencia">Transferencia</option>
                                <option value="tarjeta">Tarjeta</option>
                                <option value="efectivo">Efectivo</option>
                            </select>
                            <input type="text" value={newPaymentReference} onChange={(e) => setNewPaymentReference(e.target.value)} placeholder="Referencia (Opcional)" className="w-full bg-white text-slate-800 rounded-md px-2 py-1 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"/>
                            <label className="sm:col-span-2 w-full bg-white text-slate-500 rounded-md px-2 py-1 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm cursor-pointer hover:bg-slate-50 flex items-center justify-center">
                                {paymentAttachmentName || 'Adjuntar Comprobante'}
                                <input type="file" onChange={handlePaymentFileChange} className="hidden" accept="image/*,.pdf"/>
                            </label>
                         </div>
                        <button type="submit" className="w-full bg-green-600 text-white font-semibold rounded-md px-3 py-1.5 text-sm hover:bg-green-700 transition-colors">
                            Agregar Pago
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

// Updated OtherSponsorships component to accept and apply payment status filter
const OtherSponsorships: React.FC<{
    sponsors: Sponsor[];
    onAddOtherSponsor: (name: string, agreedCost: number, initialPayment: number, discount: number) => void;
    onUpdateSponsor: (sponsorId: string, updatedSponsor: Partial<Sponsor>) => void;
    onDeleteSponsor: (sponsorId: string) => void;
    onAddPayment: (sponsorId: string, paymentData: { amount: number; date: string; method: PaymentMethod; reference?: string; attachment?: string }) => void;
    onDeletePayment: (sponsorId: string, paymentId: string) => void;
    selectedPaymentStatusFilter: string; // New prop for payment status filter
}> = ({
    sponsors,
    onAddOtherSponsor,
    onUpdateSponsor,
    onDeleteSponsor,
    onAddPayment,
    onDeletePayment,
    selectedPaymentStatusFilter // Use new prop
}) => {
    const [name, setName] = useState('');
    const [agreedCost, setAgreedCost] = useState('');
    const [initialPayment, setInitialPayment] = useState('');
    const [discount, setDiscount] = useState('');
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !agreedCost || Number(agreedCost) <= 0) {
            alert('Por favor, ingrese el nombre y el valor pactado del patrocinio.');
            return;
        }
        onAddOtherSponsor(name.trim(), Number(agreedCost), Number(initialPayment) || 0, Number(discount) || 0);
        setName('');
        setAgreedCost('');
        setInitialPayment('');
        setDiscount('');
    };

    const filteredOtherSponsors = useMemo(() => {
        const allOtherSponsors = sponsors.filter(s => s.tierName === 'Otro Patrocinio');
        if (selectedPaymentStatusFilter === 'all') return allOtherSponsors;

        return allOtherSponsors.filter(s => {
            const baseCost = s.agreedCost ?? 0; 
            const discountPercentage = s.discount ?? 0;
            const discountAmount = baseCost * (discountPercentage / 100);
            const netCost = baseCost - discountAmount;
            const vatAmount = netCost * VAT_RATE; // Assuming VAT_RATE for 'Otro Patrocinio'
            const totalCostWithVat = netCost + vatAmount;
            const totalPaid = s.payments.reduce((sum, p) => sum + p.amount, 0);
            const pendingBalance = totalCostWithVat - totalPaid;

            if (selectedPaymentStatusFilter === 'fully_paid') {
                return pendingBalance <= 0;
            }
            if (selectedPaymentStatusFilter === 'partially_paid') {
                return totalPaid > 0 && pendingBalance > 0;
            }
            if (selectedPaymentStatusFilter === 'unpaid') {
                return totalPaid === 0 && totalCostWithVat > 0;
            }
            return true;
        });
    }, [sponsors, selectedPaymentStatusFilter]);

    return (
        <div className="bg-white rounded-xl shadow-md overflow-hidden p-5">
            <h3 className="text-xl font-bold text-slate-700">Otros Patrocinios (sin stand)</h3>
             <p className="text-slate-500 text-sm mb-4">Aportaciones adicionales con valor variable y seguimiento de pagos.</p>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-4 flex-wrap">
                 <input
                    type="text"
                    placeholder="Nombre del Patrocinador"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex-grow bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                    required
                />
                <input
                    type="number"
                    placeholder="Valor Pactado"
                    value={agreedCost}
                    onChange={(e) => setAgreedCost(e.target.value)}
                    className="w-full sm:w-40 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                    min="0"
                    required
                />
                 <input
                    type="number"
                    placeholder="Descuento (%)"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full sm:w-40 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                    min="0" max="100"
                />
                <input
                    type="number"
                    placeholder="Pago Inicial (Opc.)"
                    value={initialPayment}
                    onChange={(e) => setInitialPayment(e.target.value)}
                    className="w-full sm:w-44 bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                    min="0"
                />
                <button type="submit" className="bg-slate-600 text-white font-semibold rounded-lg px-4 py-2 hover:bg-slate-700 transition-colors">Agregar</button>
            </form>
            <div className="space-y-3">
                {filteredOtherSponsors.length > 0 ? filteredOtherSponsors.map(sponsor => (
                    <SponsorDetails
                        key={sponsor.id}
                        sponsor={sponsor}
                        tierCost={0} // Not used since agreedCost will be present
                        onUpdateSponsor={onUpdateSponsor}
                        onDeleteSponsor={onDeleteSponsor}
                        onAddPayment={onAddPayment}
                        onDeletePayment={onDeletePayment}
                    />
                )) : <p className="text-sm text-slate-500 text-center py-2">No hay otros patrocinios registrados que coincidan con el filtro.</p>}
            </div>
        </div>
    );
};

const WaitingListComponent: React.FC<{
    waitingList: WaitingListEntry[];
    onAddWaitingList: (companyName: string, desiredTier: string) => void;
    onDeleteWaitingList: (id: string) => void;
}> = ({ waitingList, onAddWaitingList, onDeleteWaitingList }) => {
    const [companyName, setCompanyName] = useState('');
    const [desiredTier, setDesiredTier] = useState('No Definido');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onAddWaitingList(companyName, desiredTier);
        setCompanyName('');
        setDesiredTier('No Definido');
    };

    return (
        <div className="bg-white rounded-xl shadow-md overflow-hidden p-5">
            <h3 className="text-xl font-bold text-slate-700">Lista de Espera</h3>
             <p className="text-slate-500 text-sm mb-4">Empresas interesadas en conseguir un espacio si se libera.</p>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-4">
                <input
                    type="text"
                    placeholder="Nombre de la Empresa"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="flex-grow bg-white text-slate-800 placeholder-slate-400 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                />
                <select 
                    value={desiredTier} 
                    onChange={e => setDesiredTier(e.target.value)}
                    className="w-full sm:w-56 bg-white text-slate-800 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                    <option value="No Definido">Patrocinio no definido</option>
                    {SPONSORSHIP_TIERS.filter(t => t.totalStands > 0 || t.name === "Registro de Participantes").map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                </select>
                <button type="submit" className="bg-slate-600 text-white font-semibold rounded-lg px-4 py-2 hover:bg-slate-700 transition-colors">Añadir a Lista</button>
            </form>
            <div className="space-y-2">
                {waitingList.length > 0 ? waitingList.map(entry => (
                    <div key={entry.id} className="flex justify-between items-center p-2 bg-slate-100 rounded-lg">
                        <div>
                           <span className="text-slate-800 font-medium">{entry.companyName}</span>
                           <span className="text-xs text-slate-500 ml-2 bg-slate-200 px-2 py-0.5 rounded-full">{entry.desiredTier}</span>
                        </div>
                        <button onClick={() => onDeleteWaitingList(entry.id)} className="text-slate-400 hover:text-red-500 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>
                )) : <p className="text-sm text-slate-500 text-center py-2">La lista de espera está vacía.</p>}
            </div>
        </div>
    );
};


const SponsorManagement: React.FC<SponsorManagementProps> = ({ 
    sponsors, 
    onAddSponsor, 
    onAddOtherSponsor,
    onUpdateSponsor, 
    onDeleteSponsor, 
    onAddPayment, 
    onDeletePayment,
    waitingList,
    onAddWaitingList,
    onDeleteWaitingList
 }) => {
  const [selectedTierFilter, setSelectedTierFilter] = useState<string>('all'); // 'all' or tier name
  const [selectedPaymentStatusFilter, setSelectedPaymentStatusFilter] = useState<string>('all'); // 'all', 'fully_paid', 'partially_paid', 'unpaid'

  const sharedSponsorsCount = useMemo(() => 
    sponsors.filter(s => s.tierName === 'Aliado Estratégico' || s.tierName === 'Platino').length,
    [sponsors]
  );
  const SHARED_STANDS_TOTAL = 3; 
  // Filter to show tiers that either have stands OR are the new fixed-cost income tier
  const tiersToDisplay = useMemo(() =>
      SPONSORSHIP_TIERS.filter(tier => tier.totalStands > 0 || tier.name === "Registro de Participantes"),
      []
  );

  return (
    <div className="space-y-6">
        <div className="mb-6 p-4 bg-white rounded-xl shadow-md flex flex-wrap gap-4 items-center justify-between">
            <h2 className="text-xl font-bold text-slate-700">Filtrar Patrocinadores</h2>
            <div className="flex flex-wrap gap-3">
                <select
                    value={selectedTierFilter}
                    onChange={(e) => setSelectedTierFilter(e.target.value)}
                    className="bg-white text-slate-800 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                    <option value="all">Todos los Patrocinios</option>
                    {SPONSORSHIP_TIERS.filter(t => t.totalStands > 0 || t.name === "Registro de Participantes").map(tier => (
                        <option key={tier.name} value={tier.name}>{tier.name}</option>
                    ))}
                </select>
                <select
                    value={selectedPaymentStatusFilter}
                    onChange={(e) => setSelectedPaymentStatusFilter(e.target.value)}
                    className="bg-white text-slate-800 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                    <option value="all">Todos los Pagos</option>
                    <option value="fully_paid">Pagado Totalmente</option>
                    <option value="partially_paid">Parcialmente Pagado</option>
                    <option value="unpaid">Sin Pagar</option>
                </select>
            </div>
        </div>

      {tiersToDisplay
        .filter(tier => selectedTierFilter === 'all' || tier.name === selectedTierFilter)
        .map(tier => {
            const sponsorsInTier = sponsors.filter(s => s.tierName === tier.name);
            const isSharedTier = tier.name === 'Aliado Estratégico' || tier.name === 'Platino';
            const isFixedCostIncomeTier = tier.name === "Registro de Participantes";

            const occupiedStands = isSharedTier ? sharedSponsorsCount : sponsorsInTier.length;
            const totalStandsForTier = isSharedTier ? SHARED_STANDS_TOTAL : tier.totalStands;
            const standsAvailable = totalStandsForTier - occupiedStands;

            const displayOccupiedCount = isFixedCostIncomeTier ? sponsorsInTier.length : occupiedStands;
            const displayTotalCount = isFixedCostIncomeTier ? '∞' : totalStandsForTier;
            const displayDescription = isFixedCostIncomeTier ? 'Entradas Registradas' : 'Stands Ocupados';

            // Now, filter the sponsorsInTier based on payment status
            const filteredSponsorsInTier = sponsorsInTier.filter(sponsor => {
                if (selectedPaymentStatusFilter === 'all') return true;

                const applicableVATRate = sponsor.tierName === "Registro de Participantes" ? ADDITIONAL_IVA_RATE : VAT_RATE;
                
                const baseCost = sponsor.agreedCost ?? tier.cost;
                const discountPercentage = sponsor.discount ?? 0;
                const discountAmount = baseCost * (discountPercentage / 100);
                const netCost = baseCost - discountAmount;
                const vatAmount = netCost * applicableVATRate;
                const totalCostWithVat = netCost + vatAmount;
                const totalPaid = sponsor.payments.reduce((sum, p) => sum + p.amount, 0);
                const pendingBalance = totalCostWithVat - totalPaid;

                if (selectedPaymentStatusFilter === 'fully_paid') {
                    return pendingBalance <= 0; // Fully paid or overpaid
                }
                if (selectedPaymentStatusFilter === 'partially_paid') {
                    return totalPaid > 0 && pendingBalance > 0;
                }
                if (selectedPaymentStatusFilter === 'unpaid') {
                    return totalPaid === 0 && totalCostWithVat > 0;
                }
                return true;
            });
            
            // Don't render tier section if specific tier is selected and it has no filtered sponsors
            if (selectedTierFilter !== 'all' && filteredSponsorsInTier.length === 0 && tier.name !== "Otro Patrocinio" && tier.name !== "Registro de Participantes") {
                return null;
            }

            return (
                <div key={tier.name} className="bg-white rounded-xl shadow-md overflow-hidden transition-shadow hover:shadow-lg">
                    <div className="p-5" style={{ borderLeft: `6px solid ${tier.color}`}}>
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-xl font-bold" style={{color: tier.color}}>{tier.name}</h3>
                                <p className="text-slate-500 font-mono text-lg">{tier.cost > 0 ? formatCurrency(tier.cost) : 'Costo Variable'}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-lg font-semibold text-slate-800">{displayOccupiedCount} / {displayTotalCount}</p>
                                <p className="text-sm text-slate-500">
                                    {displayDescription}
                                    {isSharedTier && <span className="font-semibold ml-1">(Compartidos)</span>}
                                </p>
                            </div>
                        </div>
                        {!isFixedCostIncomeTier && (
                            <div className="w-full bg-slate-200 rounded-full h-2.5 mt-3">
                                <div className="h-2.5 rounded-full" style={{ width: `${(occupiedStands / totalStandsForTier) * 100}%`, backgroundColor: tier.color }}></div>
                            </div>
                        )}
                    </div>

                    <div className="px-5 pb-5 bg-white space-y-3">
                        {filteredSponsorsInTier.map(sponsor => (
                            <SponsorDetails
                                key={sponsor.id}
                                sponsor={sponsor}
                                tierCost={tier.cost}
                                onUpdateSponsor={onUpdateSponsor}
                                onDeleteSponsor={onDeleteSponsor}
                                onAddPayment={onAddPayment}
                                onDeletePayment={onDeletePayment}
                            />
                        ))}
                        {/* Add form remains here, not affected by filtering displayed sponsors */}
                        {(standsAvailable > 0 || isFixedCostIncomeTier) && <AddSponsorForm tier={tier} onAddSponsor={onAddSponsor} />}

                        {filteredSponsorsInTier.length === 0 && selectedPaymentStatusFilter !== 'all' && (
                            <p className="text-center text-slate-500 text-sm py-4">No hay patrocinadores en esta categoría que coincidan con el filtro de pago.</p>
                        )}
                        {filteredSponsorsInTier.length === 0 && selectedPaymentStatusFilter === 'all' && sponsorsInTier.length === 0 && !isFixedCostIncomeTier && (standsAvailable === 0) && (
                            <p className="text-center text-slate-500 text-sm py-4">Todos los stands para este nivel están ocupados.</p>
                        )}
                        {filteredSponsorsInTier.length === 0 && selectedPaymentStatusFilter === 'all' && sponsorsInTier.length === 0 && isFixedCostIncomeTier && (
                            <p className="text-center text-slate-500 text-sm py-4">No hay entradas de "Registro de Participantes" registradas.</p>
                        )}
                    </div>
                </div>
            );
        })}

      {selectedTierFilter === 'all' || selectedTierFilter === 'Otro Patrocinio' ? (
          <OtherSponsorships 
            sponsors={sponsors}
            onAddOtherSponsor={onAddOtherSponsor}
            onUpdateSponsor={onUpdateSponsor}
            onDeleteSponsor={onDeleteSponsor}
            onAddPayment={onAddPayment}
            onDeletePayment={onDeletePayment}
            selectedPaymentStatusFilter={selectedPaymentStatusFilter} // Pass filter to OtherSponsorships
          />
      ) : null}

      <WaitingListComponent
        waitingList={waitingList}
        onAddWaitingList={onAddWaitingList}
        onDeleteWaitingList={onDeleteWaitingList}
      />
    </div>
  );
};

export default SponsorManagement;