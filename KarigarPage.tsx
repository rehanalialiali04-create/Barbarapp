import React, { useState, useEffect } from 'react';
import { ref, onValue, update } from 'firebase/database';
import { rtdb } from '../firebase';
import { Barber, Token } from '../types';
import { ShieldCheck, UserCheck, Play, UserX, CheckCircle, ListTodo, Users, ArrowLeft, RefreshCw } from 'lucide-react';
// @ts-ignore
import logoImg from '../assets/images/barber_logo.jpg';

export default function KarigarPage() {
  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Barber states
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);

  // Tokens states
  const [allTokens, setAllTokens] = useState<Token[]>([]);

  // Load barbers and tokens list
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
        setAllTokens(list);
      } else {
        setAllTokens([]);
      }
    });

    return () => {
      unsubscribeBarbers();
      unsubscribeTokens();
    };
  }, []);

  // Handle password submission on security gate override
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === 'karigar') {
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('Access Denied. Ghalat password.');
    }
  };

  // Filter tokens for this specific barber.
  // We only show pending or calling customer tokens.
  const barberQueue = allTokens.filter(t => 
    selectedBarber && t.barberName === selectedBarber.name && 
    (t.status === 'pending' || t.status === 'calling')
  ).sort((a, b) => a.timestamp - b.timestamp);

  // Split queue into calling now vs waiting pending
  const callingCustomers = barberQueue.filter(t => t.status === 'calling');
  const pendingCustomers = barberQueue.filter(t => t.status === 'pending');

  // The active highlight customer is the calling customer if exists, else the first pending customer in queue
  const activeCustomer = callingCustomers.length > 0 ? callingCustomers[0] : (pendingCustomers.length > 0 ? pendingCustomers[0] : null);

  // Prominent Waiting Queue counter badge count
  const waitingCount = pendingCustomers.length;

  // DB update handlers
  const updateTokenStatus = async (tokenId: string, newStatus: Token['status']) => {
    try {
      const tokenRef = ref(rtdb, `tokens/${tokenId}`);
      await update(tokenRef, { status: newStatus });
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Status change error, try again.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-yellow-500 to-[#ffcc00]"></div>
          
          <div className="w-12 h-12 border-2 border-[#ffcc00] flex items-center justify-center rotate-45 mx-auto mb-6 bg-black">
            <ShieldCheck className="-rotate-45 w-6 h-6 text-[#ffcc00]" />
          </div>

          <h2 className="text-xl font-bold font-serif italic text-[#ffcc00] tracking-wide">Karigar Portal</h2>
          <p className="text-xs text-zinc-500 mt-2 mb-6 font-mono">Enter password to reveal Barber stylist panel.</p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <input
              type="password"
              placeholder="Password..."
              required
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3.5 text-center text-white placeholder-zinc-800 tracking-wider text-sm focus:outline-none focus:border-[#ffcc00] transition"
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
                className="flex-1 py-3 bg-zinc-950 hover:bg-zinc-800 border border-zinc-850 text-xs font-bold uppercase rounded-xl tracking-wider transition"
              >
                Back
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
      {/* HEADER SECTION */}
      <header className="px-6 md:px-10 py-6 md:py-8 border-b border-[#ffcc00]/20 bg-zinc-950 sticky top-0 z-40 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.location.hash = '#/customer'}
            className="p-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-[#ffcc00] rounded-xl transition"
            title="Go to customer lounge"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <img src={logoImg} alt="Barber Shop Logo" className="w-12 h-12 rounded-lg border border-[#ffcc00]/30 object-cover" />
          <div>
            <h1 className="text-lg md:text-xl font-bold font-serif text-[#ffcc00] flex items-center gap-2">
              Artisan Lounge
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Karigar Service Portal</p>
          </div>
        </div>

        {selectedBarber && (
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-4 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-bold font-mono tracking-wide text-zinc-200">{selectedBarber.name.split(' ')[0]}</span>
          </div>
        )}
      </header>

      {/* MAIN LAYOUT */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 pt-8 md:pt-12 space-y-10">
        
        {/* BARBER SELECTOR */}
        <div className="p-6 bg-zinc-950 border border-[#ffcc00]/15 rounded-3xl space-y-4">
          <label className="text-xs font-bold uppercase tracking-wider text-[#ffcc00] font-mono flex items-center gap-2">
            <UserCheck className="w-4 h-4" /> Choose Your Stylist Station (Karigar Selector)
          </label>
          <select
            value={selectedBarber?.id || ''}
            onChange={(e) => {
              const b = barbers.find(item => item.id === e.target.value);
              setSelectedBarber(b || null);
            }}
            className="w-full bg-black border border-zinc-800 rounded-2xl px-4 py-4 text-white text-sm focus:outline-none focus:border-[#ffcc00]"
          >
            <option value="" disabled>--- SELECT YOUR STATION ---</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        {/* ACTIVE STYLIST SELECTED BODY */}
        {selectedBarber ? (
          <div className="space-y-10">
            
            {/* ACTIVE CURRENT CUSTOMER HIGHLIGHT BOX */}
            <div className="bg-zinc-900 p-6 md:p-8 rounded-3xl border-l-4 border-[#ffcc00] relative overflow-hidden shadow-2xl space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[#ffcc00] font-mono flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#ffcc00] animate-ping"></span>
                  Serving Seat #{barbers.indexOf(selectedBarber) + 1}
                </span>
                
                <div className="flex items-center gap-2 bg-black px-3.5 py-1.5 rounded-xl border border-zinc-800">
                  <Users className="w-4 h-4 text-[#ffcc00]" />
                  <span className="text-xs font-mono font-semibold">Queue: <strong className="text-emerald-400">{waitingCount} left</strong></span>
                </div>
              </div>

              {activeCustomer ? (
                <div className="space-y-6">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-black/40 border border-zinc-800/80 p-5 rounded-2xl">
                    <div>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">ACTIVE SERVICE TOKEN</span>
                      <span className="text-4xl font-black text-[#ffcc00] font-mono">#{activeCustomer.tokenNum}</span>
                      <h4 className="text-xl font-bold font-serif text-white tracking-wide mt-2">{activeCustomer.name}</h4>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-mono text-zinc-500 uppercase tracking-widest block">Status State</span>
                      <span className={`inline-block text-[10px] font-mono font-bold uppercase px-3 py-1 rounded-full mt-1.5 ${
                        activeCustomer.status === 'calling' 
                          ? 'bg-amber-400/15 text-[#ffcc00] border border-amber-400/25' 
                          : 'bg-zinc-850 text-zinc-400'
                      }`}>
                        {activeCustomer.status}
                      </span>
                      {activeCustomer.customerResponse === 'coming' && (
                        <div className="mt-2 text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg animate-pulse flex items-center gap-1 justify-end">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                          Coming
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rendered Services Checklist / Bill Details */}
                  <div className="space-y-3 bg-black/20 p-5 rounded-2xl border border-zinc-800/60">
                    <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider block font-bold">Selected Grooming Operations:</span>
                    <ul className="text-sm list-disc list-inside space-y-1">
                      {activeCustomer.services.map((serv, index) => (
                        <li key={index} className="text-zinc-300 font-medium font-sans">{serv}</li>
                      ))}
                    </ul>
                    <div className="pt-4 border-t border-zinc-800/80 mt-4 flex justify-between items-center">
                      <span className="text-xs font-mono text-zinc-400 font-semibold">Est_Bill_Collected:</span>
                      <span className="text-xl font-bold text-white font-mono">Rs. {activeCustomer.bill}</span>
                    </div>
                  </div>

                  {/* Operational Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {/* BUTTON 1: CALL NEXT */}
                    <button
                      onClick={() => updateTokenStatus(activeCustomer.id!, 'calling')}
                      disabled={activeCustomer.status === 'calling'}
                      className={`py-4 px-4 rounded-xl text-xs font-bold uppercase font-sans tracking-widest transition flex items-center justify-center gap-2 border ${
                        activeCustomer.status === 'calling'
                          ? 'bg-zinc-950 text-zinc-650 border-zinc-900 cursor-not-allowed'
                          : 'bg-[#ffcc00] text-black border-[#ffcc00] hover:bg-[#e6b800]'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" /> Call / Buzzer
                    </button>

                    {/* BUTTON 2: SKIP EXPIRATION */}
                    <button
                      onClick={() => updateTokenStatus(activeCustomer.id!, 'expired')}
                      className="py-4 px-4 rounded-xl text-xs font-bold uppercase font-sans tracking-widest bg-zinc-950 hover:bg-rose-950 hover:text-rose-400 text-rose-500 border border-rose-900/40 transition flex items-center justify-center gap-2"
                    >
                      <UserX className="w-4 h-4" /> Skip / Expire
                    </button>

                    {/* BUTTON 3: DONE COMPLETED */}
                    <button
                      onClick={() => updateTokenStatus(activeCustomer.id!, 'completed')}
                      className="py-4 px-4 rounded-xl text-xs font-bold uppercase font-sans tracking-widest bg-zinc-950 hover:bg-emerald-950 hover:text-emerald-400 text-emerald-400 border border-emerald-950/50 transition flex items-center justify-center gap-2 sm:col-span-2 lg:col-span-1"
                    >
                      <CheckCircle className="w-4 h-4" /> Done / Complete
                    </button>
                  </div>

                </div>
              ) : (
                <div className="p-8 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-2xl font-mono text-xs">
                  No active customers found. Queue is empty!
                </div>
              )}
            </div>

            {/* FULL WAITING QUEUE LIST VIEW */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-[#ffcc00] tracking-wider uppercase font-mono flex items-center gap-2">
                <ListTodo className="w-4 h-4" /> Enqueued Queue Stream ({barberQueue.length})
              </h3>

              {barberQueue.length === 0 ? (
                <div className="p-8 text-center text-zinc-600 bg-zinc-950 border border-zinc-900 rounded-2xl font-mono text-xs">
                  Nobody in progress stream right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {barberQueue.map((t) => (
                    <div
                      key={t.id}
                      className={`p-5 bg-zinc-950 border rounded-2xl flex justify-between items-center transition ${
                        t.status === 'calling' 
                          ? 'border-[#ffcc00] bg-[#ffcc00]/5 shadow-lg shadow-[#ffcc00]/5' 
                          : 'border-zinc-850 hover:border-zinc-750'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-black border border-zinc-800 flex items-center justify-center shrink-0">
                          <span className="text-sm font-mono font-bold text-[#ffcc00]">#{t.tokenNum}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-zinc-200">{t.name}</p>
                            {t.customerResponse === 'coming' && (
                              <span className="text-[8px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.5 rounded font-mono animate-pulse shrink-0">Coming</span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-[180px] sm:max-w-xs">{t.services.join(', ')}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`text-[9px] font-mono font-bold uppercase px-2.5 py-1 rounded-md ${
                          t.status === 'calling' ? 'bg-[#ffcc00]/10 text-[#ffcc00] border border-[#ffcc00]/20' : 'bg-zinc-900 text-zinc-550'
                        }`}>
                          {t.status}
                        </span>
                        
                        {/* Instant Call controller */}
                        {t.status === 'pending' && (
                          <button
                            onClick={() => updateTokenStatus(t.id!, 'calling')}
                            className="p-2.5 bg-[#ffcc00] hover:bg-[#e6b800] active:scale-95 text-black rounded-lg transition"
                            title="Call customer to service desk"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        ) : (
          <div className="p-12 text-center text-zinc-500 bg-zinc-950 border border-dashed border-zinc-850 rounded-3xl font-sans text-sm tracking-wide leading-relaxed">
            Unlocks and retrieves queued sessions. Please select your stylist name from the dropdown above to access active operations board.
          </div>
        )}

      </main>
    </div>
  );
}
