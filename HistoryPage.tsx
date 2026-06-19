import React, { useState, useEffect } from 'react';
import { ref, onValue } from 'firebase/database';
import { rtdb } from '../firebase';
import { Barber, Token } from '../types';
import { ShieldAlert, CalendarRange, Filter, CreditCard, Table, ArrowLeft, TrendingUp } from 'lucide-react';
// @ts-ignore
import logoImg from '../assets/images/barber_logo.jpg';

export default function HistoryPage() {
  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Active loaded nodes from database
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);

  // Selected Barber filter for tracking revenue
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);

  // Load barbers and tokens
  useEffect(() => {
    const barbersRef = ref(rtdb, 'barbers');
    const unsubscribeBarbers = onValue(barbersRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.keys(data).map(key => ({
          id: key,
          ...data[key]
        }));
        setBarbers(list);
        if (list.length > 0 && !selectedBarber) {
          // Default to the first barber
          setSelectedBarber(list[0]);
        }
      } else {
        setBarbers([]);
      }
    });

    const tokensRef = ref(rtdb, 'tokens');
    const unsubscribeTokens = onValue(tokensRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.keys(data).map(key => ({
          id: key,
          ...data[key]
        })) as Token[];
        setTokens(list);
      } else {
        setTokens([]);
      }
    });

    return () => {
      unsubscribeBarbers();
      unsubscribeTokens();
    };
  }, [selectedBarber]);

  // Auth gate submission
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === 'admin') {
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('Ghalat password! Access denied.');
    }
  };

  // Helper date checker: Today calendar index comparison
  const isToday = (timestampMs: number): boolean => {
    if (!timestampMs) return false;
    const clientToday = new Date().toLocaleDateString();
    const tokenDay = new Date(timestampMs).toLocaleDateString();
    return clientToday === tokenDay;
  };

  // Filter list of sessions completed by the selected barber ONLY for TODAY
  const completedTodayList = tokens.filter(t => 
    selectedBarber &&
    t.barberName === selectedBarber.name &&
    t.status === 'completed' &&
    isToday(t.timestamp)
  ).sort((a, b) => b.timestamp - a.timestamp); // Sort with newest first

  // Total daily revenue for this barber ONLY
  const totalEarningsToday = completedTodayList.reduce((sum, t) => sum + Number(t.bill), 0);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-zinc-950 border border-zinc-900 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-yellow-500 to-[#ffcc00]"></div>
          
          <div className="w-12 h-12 border-2 border-[#ffcc00] flex items-center justify-center rotate-45 mx-auto mb-6 bg-black">
            <ShieldAlert className="-rotate-45 w-6 h-6 text-[#ffcc00]" />
          </div>

          <h2 className="text-xl font-bold font-serif italic text-[#ffcc00] tracking-wide">Owner Earnings</h2>
          <p className="text-xs text-zinc-500 mt-2 mb-6 font-mono">Requires owner secondary authorization.</p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <input
              type="password"
              placeholder="Admin Password..."
              required
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              className="w-full bg-black border border-zinc-805 rounded-xl px-4 py-3.5 text-center text-white placeholder-zinc-850 tracking-wider text-sm focus:outline-none focus:border-[#ffcc00] transition"
            />

            {authError && (
              <p className="text-xs font-mono text-rose-500 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                {authError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.location.hash = '#/customer'}
                className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-805 border border-zinc-800 text-xs font-bold uppercase rounded-xl tracking-wider transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-[#ffcc00] hover:bg-[#e6b800] text-black text-xs font-bold uppercase rounded-xl tracking-wider transition"
              >
                Access
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white font-sans pb-16 selection:bg-[#ffcc00] selection:text-black">
      {/* HEADERBAR COMPONENT */}
      <header className="px-6 md:px-10 py-6 md:py-8 border-b border-[#ffcc00]/20 bg-zinc-950 sticky top-0 z-40 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.location.hash = '#/admin'}
            className="p-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-[#ffcc00] rounded-xl transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <img src={logoImg} alt="Barber Shop Logo" className="w-12 h-12 rounded-lg border border-[#ffcc00]/30 object-cover" />
          <div>
            <h1 className="text-lg md:text-xl font-bold font-serif text-[#ffcc00] flex items-center gap-2">
              Daily Ledger
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono font-semibold">Store Revenue Log</p>
          </div>
        </div>

        <button
          onClick={() => window.location.hash = '#/customer'}
          className="px-4 py-2.5 border border-zinc-800 bg-black hover:bg-zinc-900 rounded-xl text-xs font-bold text-[#ffcc00] uppercase tracking-wider transition"
        >
          Customer Lounge
        </button>
      </header>

      {/* BODY CONTENT */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 pt-8 md:pt-12 space-y-8 animate-fadeIn">
        
        {/* BARBER DROPDOWN FILTER SECTION */}
        <div className="p-6 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-4">
          <div className="flex items-center gap-2 font-mono text-zinc-405 text-xs font-bold uppercase tracking-widest">
            <Filter className="w-4 h-4 text-[#ffcc00]" /> Filter Completed Store Sessions
          </div>

          <select
            value={selectedBarber?.id || ''}
            onChange={(e) => {
              const b = barbers.find(item => item.id === e.target.value);
              setSelectedBarber(b || null);
            }}
            className="w-full bg-black border border-zinc-800 rounded-2xl px-4 py-4 text-sm text-white focus:outline-none focus:border-[#ffcc00] font-sans transition"
          >
            <option value="" disabled>--- Select Stylist ---</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        {/* WORKER COMPLETED TRANSACTIONS SHEET */}
        {selectedBarber ? (
          <div className="space-y-6 animate-fadeIn">
            
            <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-widest text-zinc-500">
              <Table className="w-4 h-4 text-[#ffcc00]" /> Transactions Log Today (Completed)
            </div>

            {/* DATA SHEET TABLE */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-[#0f0f0f] text-[10px] text-zinc-500 font-mono uppercase tracking-wider border-b border-zinc-900">
                    <tr>
                      <th className="px-6 py-4 font-bold text-center">Token Num</th>
                      <th className="px-6 py-4 font-bold">Customer Name</th>
                      <th className="px-6 py-4 font-bold">Services Rendered</th>
                      <th className="px-6 py-4 font-bold text-right">Bill Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900">
                    {completedTodayList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-zinc-650 font-mono text-xs">
                          Is Karigar ne aaj koi customer style nahi kiya.
                        </td>
                      </tr>
                    ) : (
                      completedTodayList.map((token) => (
                        <tr key={token.id} className="hover:bg-zinc-900/30 transition">
                          <td className="px-6 py-4 font-mono font-bold text-center text-[#ffcc00] bg-[#ffcc00]/5 border-r border-zinc-900">#{token.tokenNum}</td>
                          <td className="px-6 py-4 font-bold text-zinc-250">{token.name}</td>
                          <td className="px-6 py-4 text-zinc-400 font-medium truncate max-w-[200px] sm:max-w-md" title={token.services.join(', ')}>
                            {token.services.join(', ')}
                          </td>
                          <td className="px-6 py-4 font-mono text-right font-extrabold text-[#ffcc00]">Rs. {token.bill}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ISOLATED REVENUE TOTAL DISPLAY BOLD CALCULATOR */}
            <div className="p-6 md:p-8 bg-zinc-950 border border-zinc-900 rounded-3xl relative overflow-hidden flex flex-col md:flex-row justify-between items-stretch md:items-center gap-6 shadow-2xl">
              <div className="absolute top-0 right-0 p-4 bg-emerald-500/5 rounded-bl-full border-l border-b border-emerald-500/10"></div>
              
              <div className="flex items-center gap-4">
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-2xl shrink-0">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 font-mono">Total Earnings Today</h3>
                  <p className="text-md sm:text-lg font-bold text-zinc-100 mt-0.5">{selectedBarber.name}</p>
                </div>
              </div>

              <div className="text-right flex flex-col justify-center bg-black border border-zinc-900 px-8 py-4 rounded-2xl shrink-0">
                <span className="text-[10px] text-zinc-550 font-mono tracking-widest uppercase">Revenue Sum</span>
                <span className="text-2xl sm:text-3xl font-bold text-[#ffcc00] font-mono mt-0.5">Rs. {totalEarningsToday}</span>
              </div>
            </div>

          </div>
        ) : (
          <div className="p-12 text-center text-zinc-650 bg-zinc-950 border border-dashed border-zinc-900 rounded-3xl font-mono text-xs">
            Selección de estilista necesaria para cargar transacciones.
          </div>
        )}

      </main>
    </div>
  );
}
