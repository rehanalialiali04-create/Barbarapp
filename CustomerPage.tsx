import React, { useState, useEffect } from 'react';
import { ref, onValue, push, set, get, update } from 'firebase/database';
import { rtdb, convertGoogleDriveLink } from '../firebase';
import { Barber, ServiceCategory, Token } from '../types';
import { Lock, Scissors, User, DollarSign, ListOrdered, BellRing, RefreshCw, Star } from 'lucide-react';
// @ts-ignore
import logoImg from '../assets/images/barber_logo.jpg';

export default function CustomerPage() {
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);

  // Toast notifications
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(''), 4000);
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Form states
  const [customerName, setCustomerName] = useState('');
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [selectedServices, setSelectedServices] = useState<ServiceCategory[]>([]);

  // Active user's booked token (stored in localStorage to persist tracking)
  const [activeTokenId, setActiveTokenId] = useState<string | null>(
    localStorage.getItem('my_active_token_id')
  );
  const [activeToken, setActiveToken] = useState<Token | null>(null);
  const [ratingScore, setRatingScore] = useState<number>(5);

  // Lock overlay state (for navigation gate)
  const [showLockModal, setShowLockModal] = useState(false);
  const [lockPassword, setLockPassword] = useState('');
  const [lockError, setLockError] = useState('');

  // Audio notifier state
  const [hasNotified, setHasNotified] = useState(false);

  // Fetch Barbers and Categories and Tokens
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

    const categoriesRef = ref(rtdb, 'categories');
    const unsubscribeCategories = onValue(categoriesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list = Object.keys(data).map(key => ({
          id: key,
          ...data[key]
        }));
        setCategories(list);
      } else {
        setCategories([]);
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
      unsubscribeCategories();
      unsubscribeTokens();
    };
  }, []);

  // Track the active token in real-time
  useEffect(() => {
    if (!activeTokenId) {
      setActiveToken(null);
      setHasNotified(false);
      return;
    }

    const tokenRef = ref(rtdb, `tokens/${activeTokenId}`);
    const unsubscribe = onValue(tokenRef, (snapshot) => {
      const val = snapshot.val() as Token | null;
      if (val) {
        setActiveToken({ id: activeTokenId, ...val });

        // Trigger Calling Alarm the moment status changes to 'calling'
        if (val.status === 'calling' && !hasNotified) {
          playCallingBeep();
          setHasNotified(true);
        } else if (val.status !== 'calling') {
          // Reset notify trigger if state shifts away or is new
          setHasNotified(false);
        }
      } else {
        setActiveToken(null);
      }
    });

    return () => unsubscribe();
  }, [activeTokenId, hasNotified]);

  // Audio triggering Web Audio API double-beep
  function playCallingBeep() {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // High pitch note A5
      gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.start();

      setTimeout(() => {
        oscillator.stop();

        // Second beep
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880, audioCtx.currentTime);
        gain2.gain.setValueAtTime(0.5, audioCtx.currentTime);
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.start();

        setTimeout(() => {
          osc2.stop();
        }, 200);
      }, 300);
    } catch (e) {
      console.error('Web Audio API beep error:', e);
    }
  }

  // Calculate live bill sum
  const totalBill = selectedServices.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

  // Click handler service checkboxes
  const handleServiceToggle = (service: ServiceCategory) => {
    if (selectedServices.some(s => s.id === service.id)) {
      setSelectedServices(selectedServices.filter(s => s.id !== service.id));
    } else {
      setSelectedServices([...selectedServices, service]);
    }
  };

  // Submit "Get Token" Flow
  const handleGetToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      showError('Aapna naam likhen!');
      return;
    }
    if (!selectedBarber) {
      showError('Koi ek Karigar/Barber select karen!');
      return;
    }
    if (selectedServices.length === 0) {
      showError('Kam se kam ek Service select karen!');
      return;
    }

    try {
      // Find the last token number for the selected barber to increment it
      // Standardize search inside active list and prevent any NaN evaluation
      const barberTokens = tokens.filter(t => t.barberName === selectedBarber.name);
      let nextTokenNum = 1;
      if (barberTokens.length > 0) {
        const validTokens = barberTokens.map(t => {
          const val = Number(t.tokenNum);
          return isNaN(val) ? 0 : val;
        });
        const maxNum = Math.max(...validTokens, 0);
        nextTokenNum = maxNum + 1;
      }

      // Write token node to Firebase as 'pending'
      const tokensRef = ref(rtdb, 'tokens');
      const newTokenRef = push(tokensRef);
      const tokenPayload: Omit<Token, 'id'> = {
        tokenNum: nextTokenNum,
        name: customerName.trim(),
        barberName: selectedBarber.name,
        services: selectedServices.map(s => s.name),
        bill: totalBill,
        timestamp: Date.now(),
        status: 'pending'
      };

      await set(newTokenRef, tokenPayload);
      const generatedId = newTokenRef.key;

      if (generatedId) {
        localStorage.setItem('my_active_token_id', generatedId);
        setActiveTokenId(generatedId);
        setHasNotified(false);
      }

      // Reset Form fields
      setCustomerName('');
      setSelectedServices([]);
      showSuccess('Mubarak ho! Aapka Token register ho gaya.');
    } catch (error) {
      console.error('Error reserving token:', error);
      showError('Token generate karne me problem ayi, dobara try karen.');
    }
  };

  // Calculate queue position before current user
  function getPeopleAheadCount() {
    if (!activeToken) return 0;
    // Count tokens assigned to same barber with status 'pending' or 'calling' and timestamp less than user's
    return tokens.filter(t => 
      t.barberName === activeToken.barberName &&
      (t.status === 'pending' || t.status === 'calling') &&
      t.timestamp < activeToken.timestamp
    ).length;
  }

  // Hidden Gate Redirects
  const handleLockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPw = lockPassword.trim();
    if (cleanPw === 'karigar') {
      window.location.hash = '#/karigar';
      setShowLockModal(false);
      setLockPassword('');
      setLockError('');
    } else if (cleanPw === 'admin') {
      window.location.hash = '#/admin';
      setShowLockModal(false);
      setLockPassword('');
      setLockError('');
    } else {
      setLockError('Ghalat password! Koshish dobara karein.');
    }
  };

  // Reset tracking to book another
  const handleBookAnother = () => {
    localStorage.removeItem('my_active_token_id');
    setActiveTokenId(null);
    setActiveToken(null);
  };

  // Call coming notification to barber
  const handleCustomerComing = async () => {
    if (!activeTokenId) return;
    try {
      const tokenRef = ref(rtdb, `tokens/${activeTokenId}`);
      await update(tokenRef, { customerResponse: 'coming' });
      showSuccess('Shukriya! Aapka response "Coming" update ho gaya.');
    } catch (error) {
      console.error('Error sending coming status:', error);
      showError('Sarkar status update nahi ho payi, dobara koshish karen.');
    }
  };

  // Cancel own token
  const handleCustomerCancel = async () => {
    if (!activeTokenId) return;
    const confirmCancel = typeof window !== 'undefined' ? window.confirm('Kya aap sach me apna token cancel karna chahte hain?') : true;
    if (!confirmCancel) return;
    
    try {
      const tokenRef = ref(rtdb, `tokens/${activeTokenId}`);
      await update(tokenRef, { status: 'expired', customerResponse: 'cancelled' });
      localStorage.removeItem('my_active_token_id');
      setActiveTokenId(null);
      setActiveToken(null);
      showSuccess('Aapka Token cancel ho gaya hai.');
    } catch (error) {
      console.error('Error cancelling token:', error);
      showError('Ghalti hui, please try again.');
    }
  };

  // Submit stylist rating
  const handleRatingSubmit = async () => {
    if (!activeToken) return;
    try {
      // Find the corresponding barber
      const matchedBarber = barbers.find(b => b.name === activeToken.barberName);
      if (matchedBarber && matchedBarber.id) {
        const ratingRef = ref(rtdb, `barbers/${matchedBarber.id}/ratings`);
        const newRatingRef = push(ratingRef);
        await set(newRatingRef, {
          rating: ratingScore,
          timestamp: Date.now()
        });
        showSuccess('Rating submit karne ka shukriya!');
      }
    } catch (error) {
      console.error('Error submitting rating:', error);
    } finally {
      // Always clear the completed token and allow booking another
      handleBookAnother();
    }
  };

  // Helper to calculate average rating of a barber
  const getAverageRating = (barb: Barber) => {
    if (!barb.ratings) return null;
    const ratingList = Object.values(barb.ratings);
    if (ratingList.length === 0) return null;
    const sum = ratingList.reduce((acc, current) => acc + (current.rating || 0), 0);
    return (sum / ratingList.length).toFixed(1);
  };

  const getRatingCount = (barb: Barber) => {
    if (!barb.ratings) return 0;
    return Object.keys(barb.ratings).length;
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#ffcc00] selection:text-black font-sans pb-12">
      {/* Header with Minimalist Lock Icon */}
      <header className="px-6 md:px-10 py-6 md:py-8 border-b border-[#ffcc00]/20 bg-zinc-950 sticky top-0 z-40 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Barber Shop Logo" className="w-12 h-12 rounded-lg border border-[#ffcc00]/30 object-cover" />
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-tighter uppercase font-serif text-white">BARBAR SHOP</h1>
            <p className="text-[10px] uppercase tracking-[0.3em] text-[#ffcc00] font-semibold">The Gentlemen's Reserve</p>
          </div>
        </div>
        
        {/* Hidden Navigation Lock Icon */}
        <button
          id="nav-lock-gate"
          onClick={() => {
            setLockError('');
            setShowLockModal(true);
          }}
          className="p-3 hover:bg-zinc-900 text-[#ffcc00] rounded-full transition-colors opacity-70 hover:opacity-100"
          title="Access Panels"
        >
          <Lock className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content Pane */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 pt-8 md:pt-12">
        
        {/* Top-Level Tracking Status Banner */}
        {activeToken ? (
          activeToken.status === 'completed' ? (
            <div className="mb-10 bg-zinc-900 p-6 md:p-8 rounded-3xl border-2 border-emerald-500/30 relative overflow-hidden shadow-2xl space-y-6 text-center animate-fadeIn">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-emerald-500 to-[#ffcc00]"></div>
              
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/50 flex items-center justify-center mx-auto mb-2">
                <Scissors className="w-6 h-6 text-emerald-400 animate-pulse" />
              </div>

              <div className="space-y-2">
                <h2 className="text-xl md:text-2xl font-serif font-black text-white">Grooming Completed!</h2>
                <p className="text-xs md:text-sm text-zinc-400">
                  Mubarak ho! Aapka master service session completed ho gaya hai.
                </p>
                <div className="inline-block bg-zinc-950 border border-zinc-850 px-4 py-1.5 rounded-full">
                  <span className="text-[10px] text-[#ffcc00] font-mono tracking-wider uppercase font-bold">
                    Master Stylist: {activeToken.barberName}
                  </span>
                </div>
              </div>

              {/* RATING SCORE SYSTEM */}
              <div className="p-5 bg-black/40 rounded-2xl border border-zinc-850 max-w-sm mx-auto space-y-3 shadow-inner">
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#ffcc00] font-bold">Rate your Artisan Experience:</p>
                <div className="flex justify-center items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingScore(star)}
                      className="p-1 cursor-pointer transition transform hover:scale-125 duration-150"
                    >
                      <Star 
                        className={`w-7 h-7 ${
                          star <= ratingScore
                            ? 'text-[#ffcc00] fill-[#ffcc00] drop-shadow-[0_0_8px_rgba(255,204,0,0.5)]'
                            : 'text-zinc-700 hover:text-zinc-500'
                        }`} 
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs text-zinc-400 font-medium font-mono">
                  {ratingScore === 5 && 'Outstanding masterclass / 5 Stars'}
                  {ratingScore === 4 && 'Excellent Grooming / 4 Stars'}
                  {ratingScore === 3 && 'Decent & Good / 3 Stars'}
                  {ratingScore === 2 && 'Need Improvements / 2 Stars'}
                  {ratingScore === 1 && 'Terrible Service / 1 Star'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center max-w-xs mx-auto pt-2">
                <button
                  type="button"
                  onClick={handleRatingSubmit}
                  className="w-full py-3 bg-[#ffcc00] hover:bg-[#e6b800] text-black text-xs font-black uppercase tracking-widest rounded-xl transition duration-200"
                >
                  Submit & Finish
                </button>
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="w-full py-3 bg-zinc-950 hover:bg-zinc-850 border border-zinc-850 text-zinc-400 text-xs font-bold uppercase tracking-widest rounded-xl transition duration-200"
                >
                  Skip
                </button>
              </div>
            </div>
          ) : (
            <div className="mb-10 bg-zinc-900 p-6 md:p-8 rounded-3xl border-l-4 border-[#ffcc00] relative overflow-hidden shadow-2xl space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-black border border-zinc-800 mb-3 text-zinc-400">
                    <span className={`w-2 h-2 rounded-full ${activeToken.status === 'calling' ? 'bg-[#ffcc00] animate-ping' : 'bg-emerald-500'}`}></span>
                    STATUS: {activeToken.status.toUpperCase()}
                  </span>
                  <h2 className="text-2xl font-serif font-bold text-white tracking-tight">Aapka Token Active Hai!</h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Grooming Master: <strong className="text-[#ffcc00] font-sans font-semibold">{activeToken.barberName}</strong>
                  </p>
                </div>

                <div className="text-center bg-black/60 border border-zinc-800 px-6 py-4 rounded-2xl min-w-[130px] self-stretch md:self-auto flex flex-col justify-center">
                  <span className="text-[11px] text-zinc-500 font-mono tracking-widest uppercase">Token No</span>
                  <span className="text-4xl font-black text-[#ffcc00] font-mono">{activeToken.tokenNum}</span>
                </div>
              </div>

              {/* Urgently highlighted response choices if status is 'calling' */}
              {activeToken.status === 'calling' && (
                <div className="p-5 bg-amber-500/10 border-2 border-[#ffcc00] rounded-2xl space-y-4 animate-pulse relative overflow-hidden">
                  <div className="flex gap-3.5 items-center">
                    <div className="p-2.5 bg-[#ffcc00] text-black rounded-xl">
                      <BellRing className="w-5 h-5 animate-bounce" />
                    </div>
                    <div>
                      <h3 className="text-lg font-serif font-black text-white uppercase tracking-wide">Apki bari agayi Dukan per ajao</h3>
                      <p className="text-[10px] text-[#ffcc00] uppercase font-mono tracking-wider">Stylist {activeToken.barberName} is calling you right now!</p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleCustomerComing}
                      disabled={activeToken.customerResponse === 'coming'}
                      className={`flex-1 py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest transition flex items-center justify-center gap-2 border ${
                        activeToken.customerResponse === 'coming'
                          ? 'bg-emerald-950/40 text-emerald-400 border-emerald-950/55 cursor-not-allowed'
                          : 'bg-[#ffcc00] text-black border-[#ffcc00] hover:bg-[#e6b800]'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping"></span>
                      {activeToken.customerResponse === 'coming' ? 'Response: Coming' : 'Coming'}
                    </button>

                    <button
                      type="button"
                      onClick={handleCustomerCancel}
                      className="flex-1 py-3 px-4 bg-zinc-950 hover:bg-rose-950 text-rose-500 border border-rose-900/40 rounded-xl text-xs font-black uppercase tracking-widest transition flex items-center justify-center gap-2"
                    >
                      Cancel Token
                    </button>
                  </div>

                  {activeToken.customerResponse === 'coming' && (
                    <p className="text-[10px] text-emerald-400 font-mono text-center">
                      🟢 Inform completed: Master {activeToken.barberName} has been informed you are on your way!
                    </p>
                  )}
                </div>
              )}

              {/* Waiting status information display */}
              <div className="pt-6 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-zinc-950 border border-zinc-800 text-[#ffcc00] rounded-xl">
                    <ListOrdered className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500 font-mono uppercase tracking-wider">Position in Line</p>
                    <p className="text-sm sm:text-base font-medium mt-0.5">
                      {activeToken.status === 'calling' ? (
                        <span className="text-[#ffcc00] font-bold flex items-center gap-1.5 animate-pulse">
                          <BellRing className="w-4 h-4 text-amber-400" />
                          Aapki bari aa gayi! Jaldi styling station pe aayen.
                        </span>
                      ) : (
                        <span>Aap se pehle <strong className="text-[#ffcc00] text-lg font-black font-semibold font-mono">{getPeopleAheadCount()}</strong> bande line mein hain.</span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleBookAnother}
                  className="px-4 py-2 border border-zinc-800 bg-black hover:bg-zinc-850 hover:border-[#ffcc00] text-[11px] font-bold text-[#ffcc00] uppercase tracking-wider rounded-xl transition duration-200 self-end sm:self-auto flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Book Another
                </button>
              </div>

              {/* Real-time audible ringing visualizer overlay */}
              {activeToken.status === 'calling' && activeToken.customerResponse !== 'coming' && (
                <div className="p-4 bg-[#ffcc00]/5 border border-[#ffcc00]/30 rounded-2xl flex items-center gap-3 animate-pulse">
                  <div className="p-2 bg-gradient-to-r from-amber-400 to-[#ffcc00] text-black rounded-lg">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-amber-200 font-sans">
                    <p className="font-bold tracking-wider uppercase">CALLING STATUS REMINDER</p>
                    <p className="text-zinc-400 mt-0.5">A double beep sounded. Visit styling chair immediately.</p>
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          /* Landing Screen Welcome Title */
          <div className="mb-12 text-center">
            <h2 className="text-3.5xl md:text-5xl font-black font-serif italic tracking-tight text-white mb-3">
              The Gentlemen's Queue
            </h2>
            <div className="w-16 h-0.5 bg-[#ffcc00] mx-auto mb-4"></div>
            <p className="text-xs md:text-sm text-zinc-400 max-w-lg mx-auto font-sans tracking-wide leading-relaxed">
              Apna mon pasand master select karein, services select karein, aur bina line me khade hue bari ka wait karein.
            </p>
          </div>
        )}

        {/* BOOKING INPUT FORM PANEL */}
        {!activeToken && (
          <form onSubmit={handleGetToken} className="space-y-10">
            
            {/* Step 1: Customer details */}
            <div className="space-y-3">
              <label id="customer-name-label" className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#ffcc00] uppercase font-mono">
                <span className="text-white">01</span> Aapka Naam (Customer Name)
              </label>
              <input
                id="customer-name-input"
                type="text"
                required
                placeholder="Enter your name..."
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-5 py-4 text-white placeholder-zinc-700 focus:outline-none focus:border-[#ffcc00] focus:ring-1 focus:ring-[#ffcc00]/30 transition-all font-sans text-sm"
              />
            </div>

            {/* Step 2: Selected Groomer (Barber Selection UI Cards) */}
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#ffcc00] uppercase font-mono">
                  <span className="text-white">02</span> Choose your Artisan / Karigar Select Karen
                </label>
                <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest">{barbers.length} Artisans Available</span>
              </div>
              
              {barbers.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-3xl font-mono text-xs">
                  Barbers list khali hai. Admin panel se add karen.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {barbers.map((barb, idx) => {
                    const isSelected = selectedBarber?.id === barb.id;
                    const directPhoto = convertGoogleDriveLink(barb.photoUrl);
                    
                    // Assign beautiful dynamic roles for style
                    const roles = ["Founder & Master", "Senior Hairstylist", "Grooming Artisan", "Traditional Classicist"];
                    const role = roles[idx % roles.length];

                    return (
                      <div
                        key={barb.id}
                        onClick={() => setSelectedBarber(barb)}
                        className={`relative group cursor-pointer p-6 rounded-2xl flex items-center gap-4 transition-all duration-350 border ${
                          isSelected 
                            ? 'border-2 border-[#ffcc00] bg-zinc-900/40 shadow-[0_0_20px_rgba(255,204,0,0.1)]' 
                            : 'border-zinc-800 bg-zinc-900/10 hover:border-zinc-700'
                        }`}
                      >
                        <div className={`w-16 h-16 rounded-full overflow-hidden shrink-0 bg-zinc-950 relative border-2 ${
                          isSelected ? 'border-[#ffcc00]' : 'border-zinc-700 opacity-75'
                        }`}>
                          {directPhoto ? (
                            <img
                              src={directPhoto}
                              alt={barb.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(barb.name)}`;
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-zinc-900 text-zinc-650 text-[10px] font-mono leading-none">
                              Master Pic
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] text-[#ffcc00] uppercase font-bold tracking-tight">
                            {role}
                          </p>
                          <h3 className="text-base font-bold text-zinc-200 truncate group-hover:text-white transition-colors">
                            {barb.name.split(' (')[0]}
                          </h3>
                          <p className="text-xs text-zinc-500 italic mt-0.5 truncate">
                            {barb.name.includes('(') ? barb.name.split('(')[1].replace(')', '') : 'Professional Stylist'}
                          </p>

                          {/* Dynamic Barber ratings indicator */}
                          <div className="flex items-center gap-1 mt-1.5 text-xs font-semibold text-zinc-400">
                            {getAverageRating(barb) ? (
                              <>
                                <span className="flex items-center gap-0.5 text-amber-400">
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                  {getAverageRating(barb)}
                                </span>
                                <span className="text-zinc-700">•</span>
                                <span className="text-zinc-500 text-[10px]">{getRatingCount(barb)} reviews</span>
                              </>
                            ) : (
                              <span className="text-zinc-650 flex items-center gap-0.5 font-normal text-[10px]">
                                <Star className="w-3 h-3 text-zinc-800" /> New / Top Rated
                              </span>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="absolute -top-2.5 -right-2.5 bg-[#ffcc00] text-black text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
                            Selected
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Service categories selection checkboxes */}
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#ffcc00] uppercase font-mono">
                <span className="text-white">03</span> Select Services Choice (Select multi)
              </label>

              {categories.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-3xl font-mono text-xs">
                  Services list khali hai. Admin panel se add karen.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {categories.map((service) => {
                    const isChecked = selectedServices.some(s => s.id === service.id);
                    return (
                      <div
                        key={service.id}
                        onClick={() => handleServiceToggle(service)}
                        className={`flex items-center justify-between p-5 rounded-2xl border cursor-pointer transition-all ${
                          isChecked 
                            ? 'border-[#ffcc00]/40 bg-[#ffcc00]/5 shadow-[0_0_15px_rgba(255,204,0,0.03)]' 
                            : 'border-zinc-850 bg-zinc-950 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-5 h-5 border rounded flex items-center justify-center transition-all ${
                            isChecked ? 'border-[#ffcc00] bg-[#ffcc00]' : 'border-zinc-700 bg-transparent'
                          }`}>
                            {isChecked && (
                              <span className="block w-2.5 h-2.5 bg-black rounded-sm"></span>
                            )}
                          </div>
                          <span className={`text-sm font-semibold transition-colors ${
                            isChecked ? 'text-[#ffcc00]' : 'text-zinc-350'
                          }`}>
                            {service.name}
                          </span>
                        </div>
                        <span className={`text-xs font-mono font-bold px-3 py-1.5 rounded-xl border transition-all ${
                          isChecked 
                            ? 'text-[#ffcc00] bg-[#ffcc00]/5 border-[#ffcc00]/15' 
                            : 'text-zinc-500 bg-zinc-900/30 border-zinc-800/80'
                        }`}>
                          Rs. {service.price}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* LIVE BILL DISPLAY COUNTER & SUBMIT ACTIONS */}
            <div className="pt-8 border-t border-zinc-900 space-y-6">
              <div className="flex justify-between items-end bg-zinc-950 border border-zinc-850 p-6 rounded-2xl">
                <span className="text-zinc-500 uppercase tracking-widest text-xs font-mono">Estimated Bill</span>
                <span className="text-3xl md:text-4xl font-black text-white font-mono tracking-tighter">
                  PKR {totalBill}
                </span>
              </div>

              <button
                type="submit"
                className="w-full bg-[#ffcc00] hover:bg-[#e6b800] text-black font-black py-5 rounded-2xl uppercase tracking-widest text-base md:text-lg shadow-2xl shadow-[#ffcc00]/10 transition-all duration-200 select-none"
              >
                Secure My Token
              </button>
            </div>

          </form>
        )}
      </main>

      {/* Elegant Bottom Footer */}
      <footer className="max-w-4xl mx-auto mt-16 px-6 py-6 flex flex-col sm:flex-row justify-between items-center bg-zinc-950 border-t border-zinc-900 gap-4">
        <div className="text-[10px] text-zinc-650 font-mono tracking-wider">SYS_VER_2.4.0_AKMAL</div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-semibold">System Connected</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-semibold">Active Bookings count: {tokens.length}</span>
          </div>
        </div>
      </footer>

      {/* LOCK / GATED PASSWORD PORTAL MODAL */}
      {showLockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm transition-all">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-3xl p-8 relative shadow-2xl space-y-6">
            <div className="text-center">
              <div className="w-12 h-12 border-2 border-[#ffcc00] flex items-center justify-center rotate-45 mx-auto mb-4 bg-black">
                <Lock className="-rotate-45 w-5 h-5 text-[#ffcc00]" />
              </div>
              <h3 className="text-lg font-serif italic text-white font-bold">
                Lockbox Security Gate
              </h3>
              <p className="text-xs text-zinc-500 mt-1 font-sans">
                Access your restricted stylist or management portal.
              </p>
            </div>

            <form onSubmit={handleLockSubmit} className="space-y-4">
              <div>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="Enter Password..."
                  value={lockPassword}
                  onChange={(e) => setLockPassword(e.target.value)}
                  className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3.5 text-white placeholder-zinc-750 text-center text-sm font-mono tracking-wider focus:outline-none focus:border-[#ffcc00]"
                />
              </div>

              {lockError && (
                <div className="text-xs font-mono font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl text-center">
                  {lockError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowLockModal(false);
                    setLockPassword('');
                    setLockError('');
                  }}
                  className="flex-1 py-3 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-400 rounded-xl transition uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-[#ffcc00] hover:bg-[#e6b800] text-black rounded-xl text-xs font-bold transition uppercase"
                >
                  Unlock Gate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FLOATING ACTION LOG FEEDBACK TOASTS */}
      {(errorMessage || successMessage) && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm pointer-events-none animate-fadeIn">
          {errorMessage && (
            <div className="px-5 py-4 bg-red-950/95 border border-red-500/30 text-red-200 rounded-2xl flex items-center gap-3 shadow-2xl backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
              <p className="text-xs font-mono font-medium">{errorMessage}</p>
            </div>
          )}
          {successMessage && (
            <div className="px-5 py-4 bg-zinc-900/95 border border-emerald-500/30 text-emerald-400 rounded-2xl flex items-center gap-3 shadow-2xl backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <p className="text-xs font-mono font-medium">{successMessage}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
