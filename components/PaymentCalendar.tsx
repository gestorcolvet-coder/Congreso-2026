
import React, { useState, useMemo, useCallback } from 'react';
import type { JSX } from 'react';

interface CalendarEvent {
  date: Date;
  description: string;
  amount: number;
  sponsorName: string;
}

interface PaymentCalendarProps {
  paymentEvents: CalendarEvent[];
}

const PaymentCalendar: React.FC<PaymentCalendarProps> = ({ paymentEvents }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    paymentEvents.forEach(event => {
      const dayKey = event.date.toISOString().split('T')[0];
      if (!map.has(dayKey)) {
        map.set(dayKey, []);
      }
      map.get(dayKey)?.push(event);
    });
    return map;
  }, [paymentEvents]);

  const daysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay(); // 0 for Sunday, 1 for Monday

  const navigateMonth = useCallback((direction: number) => {
    setCurrentDate(prevDate => {
      const newDate = new Date(prevDate.getFullYear(), prevDate.getMonth() + direction, 1);
      return newDate;
    });
    setSelectedDate(null); // Clear selected date on month navigation
  }, []);

  const renderHeader = () => (
    <div className="flex justify-between items-center px-4 py-2 border-b border-slate-200">
      <button
        onClick={() => navigateMonth(-1)}
        className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
        aria-label="Mes anterior"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
      </button>
      <h3 className="text-lg font-semibold text-slate-800">
        {currentDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
      </h3>
      <button
        onClick={() => navigateMonth(1)}
        className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
        aria-label="Mes siguiente"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
      </button>
    </div>
  );

  const renderDaysOfWeek = () => {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return (
      <div className="grid grid-cols-7 text-center text-sm font-medium text-slate-500 border-b border-slate-200">
        {days.map(day => (
          <div key={day} className="py-2">{day}</div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const numDays = daysInMonth(currentDate);
    const startDay = firstDayOfMonth(currentDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const cells: JSX.Element[] = [];

    // Fill preceding empty cells from previous month
    for (let i = 0; i < startDay; i++) {
      const prevMonthDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 0).getDate() - startDay + i + 1;
      cells.push(<div key={`empty-prev-${i}`} className="p-2 text-center text-slate-300"></div>);
    }

    // Fill actual month days
    for (let day = 1; day <= numDays; day++) {
      const currentDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      currentDay.setHours(0, 0, 0, 0); // Normalize to start of day for comparison
      const dayKey = currentDay.toISOString().split('T')[0];
      const hasEvents = eventsByDay.has(dayKey);
      const isToday = currentDay.getTime() === today.getTime();
      const isSelected = selectedDate && currentDay.getTime() === selectedDate.getTime();

      cells.push(
        <button
          key={`day-${day}`}
          className={`p-2 text-center rounded-lg relative transition-colors duration-150
            ${isSelected ? 'bg-sky-200 text-sky-900 font-bold' : isToday ? 'border border-sky-400 bg-sky-50 text-sky-800' : 'bg-white hover:bg-slate-50 text-slate-800'}
            ${hasEvents ? 'ring-2 ring-emerald-400' : ''}
          `}
          onClick={() => setSelectedDate(currentDay)}
          aria-pressed={isSelected}
        >
          {day}
          {hasEvents && (
            <span className="absolute bottom-1 right-1 h-2 w-2 bg-emerald-500 rounded-full">
              <span className="sr-only">Pagos</span>
            </span>
          )}
        </button>
      );
    }

    // Fill trailing empty cells for next month
    const remainingCells = 42 - cells.length; // Max 6 weeks * 7 days
    for (let i = 0; i < remainingCells; i++) {
      cells.push(<div key={`empty-next-${i}`} className="p-2 text-center text-slate-300"></div>);
    }

    return (
      <div className="grid grid-cols-7 gap-1 p-3">
        {cells}
      </div>
    );
  };

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return [];
    const dayKey = selectedDate.toISOString().split('T')[0];
    return eventsByDay.get(dayKey) || [];
  }, [selectedDate, eventsByDay]);

  return (
    <div className="bg-white rounded-xl shadow-lg mt-8 overflow-hidden">
      {renderHeader()}
      {renderDaysOfWeek()}
      {renderCells()}

      {selectedDate && (
        <div className="p-4 border-t border-slate-200 bg-slate-50 animate-fade-in">
          <h4 className="text-md font-bold text-slate-800 mb-3">
            Pagos el {selectedDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
          </h4>
          {selectedDayEvents.length === 0 ? (
            <p className="text-slate-500 text-sm">No hay pagos registrados para esta fecha.</p>
          ) : (
            <ul className="space-y-2">
              {selectedDayEvents.map((event, index) => (
                <li key={index} className="flex justify-between items-center p-2 bg-white rounded-md shadow-sm">
                  <div>
                    <span className="font-semibold text-slate-700">{event.sponsorName}</span>
                    <p className="text-xs text-slate-500">{event.description}</p>
                  </div>
                  <span className="font-bold text-green-600">
                    {event.amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentCalendar;
