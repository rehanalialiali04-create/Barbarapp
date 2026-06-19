import React, { useState, useEffect } from 'react';
import { ref, onValue, push, set, remove } from 'firebase/database';
import { rtdb, convertGoogleDriveLink } from '../firebase';
import { Barber, ServiceCategory } from '../types';
import { ShieldAlert, UserPlus, Trash2, FolderPlus, DollarSign, Calendar, ArrowLeft, ArrowRight, Image } from 'lucide-react';
// @ts-ignore
import logoImg from '../assets/images/barber_logo.jpg';

export default function AdminPage() {
  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Active loaded nodes from database
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);

  // Feedback notifications
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Deletion confirmation states
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'barber' | 'category'; id: string; name: string } | null>(null);

  // Form states - Barbers
  const [barberName, setBarberName] = useState('');
  const [barberPhotoUrl, setBarberPhotoUrl] = useState('');

  // Form states - Service Categories
  const [categoryName, setCategoryName] = useState('');
  const [categoryPrice, setCategoryPrice] = useState('');

  // Toast triggers
  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(''), 4000);
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Listen to database nodes
  useEffect(() => {
    // Barbers node list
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

    // Categories list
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

    return () => {
      unsubscribeBarbers();
      unsubscribeCategories();
    };
  }, []);

  // Admin access authenticator
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === 'admin') {
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('Ghalat password! Access denied.');
    }
  };

  // Add Barber (CRUD)
  const handleAddBarber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barberName.trim()) {
      showError('Karigar Name likhen!');
      return;
    }
    try {
      const barbersRef = ref(rtdb, 'barbers');
      const newRef = push(barbersRef);
      await set(newRef, {
        name: barberName.trim(),
        photoUrl: barberPhotoUrl.trim()
      });
      setBarberName('');
      setBarberPhotoUrl('');
      showSuccess('Mubarak ho! Naya Karigar register ho gaya.');
    } catch (e) {
      console.error(e);
      showError('Error creating barber stylist.');
    }
  };

  // Initiating Barber Deletion
  const initiateDeleteBarber = (key: string) => {
    const b = barbers.find(item => item.id === key);
    if (b) {
      setDeleteTarget({ type: 'barber', id: key, name: b.name });
    }
  };

  // Add category service (CRUD)
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim() || !categoryPrice) {
      showError('Category info barhye!');
      return;
    }
    const parsedPrice = Number(categoryPrice);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      showError('Price number values me honi chahiye!');
      return;
    }
    try {
      const categoriesRef = ref(rtdb, 'categories');
      const newRef = push(categoriesRef);
      await set(newRef, {
        name: categoryName.trim(),
        price: parsedPrice
      });
      setCategoryName('');
      setCategoryPrice('');
      showSuccess('Nayi Service kamyabi se add kar di gayi.');
    } catch (e) {
      console.error(e);
      showError('Error adding new service category.');
    }
  };

  // Initiating Category Deletion
  const initiateDeleteCategory = (key: string) => {
    const c = categories.find(item => item.id === key);
    if (c) {
      setDeleteTarget({ type: 'category', id: key, name: c.name });
    }
  };

  // Executing the deletion on RTDB
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'barber') {
        const pathRef = ref(rtdb, `barbers/${deleteTarget.id}`);
        await remove(pathRef);
        showSuccess('Karigar successfully remove kar diya gaya.');
      } else {
        const pathRef = ref(rtdb, `categories/${deleteTarget.id}`);
        await remove(pathRef);
        showSuccess('Service successfully delete ho gayi.');
      }
    } catch (e) {
      console.error(e);
      showError('Error during deletion process.');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-zinc-950 border border-zinc-900 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-yellow-500 to-[#ffcc00]"></div>
          
          <div className="w-12 h-12 border-2 border-[#ffcc00] flex items-center justify-center rotate-45 mx-auto mb-6 bg-black">
            <ShieldAlert className="-rotate-45 w-6 h-6 text-[#ffcc00]" />
          </div>

          <h2 className="text-xl font-bold font-serif italic text-[#ffcc00] tracking-wide">Taya Abu Admin</h2>
          <p className="text-xs text-zinc-500 mt-2 mb-6 font-mono">Enter password to unlock administrator tools.</p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <input
              type="password"
              placeholder="Password..."
              required
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3.5 text-center text-white placeholder-zinc-850 tracking-wider text-sm focus:outline-none focus:border-[#ffcc00] transition"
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
                Back Left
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
      {/* APP BAR HEADER */}
      <header className="px-6 md:px-10 py-6 md:py-8 border-b border-[#ffcc00]/20 bg-zinc-950 sticky top-0 z-40 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.location.hash = '#/customer'}
            className="p-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-[#ffcc00] rounded-xl transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <img src={logoImg} alt="Barber Shop Logo" className="w-12 h-12 rounded-lg border border-[#ffcc00]/30 object-cover" />
          <div>
            <h1 className="text-lg md:text-xl font-bold font-serif text-[#ffcc00] flex items-center gap-2">
              Barber Shop
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono font-semibold">Management Portal</p>
          </div>
        </div>

        <button
          onClick={() => window.location.hash = '#/history'}
          className="px-4 py-2.5 border border-zinc-800 bg-black hover:bg-zinc-900 rounded-xl text-xs font-bold text-[#ffcc00] uppercase tracking-wider flex items-center gap-2 transition"
        >
          <Calendar className="w-4 h-4" /> Earnings History <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
        </button>
      </header>

      {/* CORE WORKSPACE */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 pt-8 md:pt-12 space-y-12">
        
        {/* BARBER DYNAMIC MANAGEMENT (CRUD) */}
        <section className="p-6 md:p-8 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-6">
          <div className="flex items-center gap-2.5 border-b border-zinc-900 pb-4">
            <div className="p-2 bg-[#ffcc00]/5 border border-[#ffcc00]/20 text-[#ffcc00] rounded-xl">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-wider uppercase font-mono text-[#ffcc00]">Add New Barber Stylist</h3>
              <p className="text-xs text-zinc-500 font-mono">Register new professional groomer profile</p>
            </div>
          </div>

          <form onSubmit={handleAddBarber} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 font-mono">Stylist Name</span>
              <input
                type="text"
                required
                placeholder="Example: Akmal Khan (Master)..."
                value={barberName}
                onChange={(e) => setBarberName(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-2xl px-4 py-3.5 text-white placeholder-zinc-750 text-sm focus:outline-none focus:border-[#ffcc00]"
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 font-mono">Google Drive Photo URL</span>
              <input
                type="url"
                placeholder="https://drive.google.com/file/d/..."
                value={barberPhotoUrl}
                onChange={(e) => setBarberPhotoUrl(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-2xl px-4 py-3.5 text-white placeholder-zinc-750 text-sm focus:outline-none focus:border-[#ffcc00]"
              />
            </div>
            <div className="md:col-span-2 pt-2 flex justify-end">
              <button
                type="submit"
                className="py-3 px-6 bg-[#ffcc00] hover:bg-[#e6b800] text-black text-xs font-bold uppercase rounded-xl tracking-wider transition self-stretch md:self-auto select-none"
              >
                + Add Barber
              </button>
            </div>
          </form>

          {/* ACTIVE BARBERS LIST */}
          <div className="space-y-3 pt-4 border-t border-zinc-900">
            <h4 className="text-xs uppercase font-mono font-bold text-zinc-505">Current Stylist staff ({barbers.length})</h4>
            {barbers.length === 0 ? (
              <p className="text-xs font-mono text-zinc-650 bg-black/30 p-4 border border-dashed border-zinc-800 rounded-xl text-center">No stylists registered yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {barbers.map((b) => {
                  const directLink = convertGoogleDriveLink(b.photoUrl);
                  return (
                    <div key={b.id} className="p-4 bg-zinc-900 border border-zinc-850 rounded-2xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-zinc-800 bg-zinc-950">
                          {directLink ? (
                            <img
                              src={directLink}
                              alt={b.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(b.name)}`;
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600 text-[9px] font-mono leading-none">No image</div>
                          )}
                        </div>
                        <span className="text-sm font-semibold truncate text-zinc-100">{b.name}</span>
                      </div>
                      <button
                        onClick={() => initiateDeleteBarber(b.id!)}
                        className="p-2.5 bg-rose-950/20 text-rose-500 rounded-xl hover:bg-rose-900/30 border border-rose-905/20 transition shrink-0"
                        title="Delete Stylist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* DYNAMIC CATEGORY/SERVICE MANAGEMENT (CRUD) */}
        <section className="p-6 md:p-8 bg-zinc-950 border border-zinc-900 rounded-3xl space-y-6">
          <div className="flex items-center gap-2.5 border-b border-zinc-900 pb-4">
            <div className="p-2 bg-[#ffcc00]/5 border border-[#ffcc00]/20 text-[#ffcc00] rounded-xl">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-wider uppercase font-mono text-[#ffcc00]">Add Services & Pricing</h3>
              <p className="text-xs text-zinc-500 font-mono">Add dynamic services checklist to customer views</p>
            </div>
          </div>

          <form onSubmit={handleAddCategory} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 font-mono">Service Name</span>
              <input
                type="text"
                required
                placeholder="Example: Royal Beard Trim..."
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-2xl px-4 py-3.5 text-white placeholder-zinc-750 text-sm focus:outline-none focus:border-[#ffcc00]"
              />
            </div>
            <div className="space-y-1.5 font-mono">
              <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500">Service Price (PKR)</span>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-650">
                  <DollarSign className="w-4 h-4" />
                </div>
                <input
                  type="number"
                  required
                  placeholder="Price amount..."
                  value={categoryPrice}
                  onChange={(e) => setCategoryPrice(e.target.value)}
                  className="w-full bg-black border border-zinc-800 rounded-2xl pl-10 pr-4 py-3.5 text-white placeholder-zinc-750 text-sm focus:outline-none focus:border-[#ffcc00]"
                />
              </div>
            </div>
            <div className="md:col-span-2 pt-2 flex justify-end">
              <button
                type="submit"
                className="py-3.5 px-6 bg-[#ffcc00] hover:bg-[#e6b800] active:scale-[0.98] text-black text-xs font-bold uppercase rounded-xl tracking-wider transition self-stretch md:self-auto select-none"
              >
                + Add Service
              </button>
            </div>
          </form>

          {/* ACTIVE CATEGORY LIST */}
          <div className="space-y-3 pt-4 border-t border-zinc-900">
            <h4 className="text-xs uppercase font-mono font-bold text-zinc-505">Available Shop Services Pricing ({categories.length})</h4>
            {categories.length === 0 ? (
              <p className="text-xs font-mono text-zinc-650 bg-black/30 p-4 border border-dashed border-zinc-800 rounded-xl text-center">No service options configured yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((c) => (
                  <div key={c.id} className="p-4 bg-zinc-900 border border-zinc-850 rounded-2xl flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-200 truncate">{c.name}</p>
                      <p className="text-xs font-mono font-bold text-[#ffcc00] mt-0.5">Rs. {c.price}</p>
                    </div>
                    <button
                      onClick={() => initiateDeleteCategory(c.id!)}
                      className="p-2.5 bg-rose-950/20 text-rose-500 rounded-xl hover:bg-rose-900/30 border border-rose-905/20 transition shrink-0"
                      title="Remove Service"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

      </main>

      {/* CUSTOM CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="w-full max-w-sm bg-zinc-950 border border-zinc-900 rounded-3xl p-6 text-center shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-[#ffcc00]"></div>
            <div className="w-12 h-12 border-2 border-[#ffcc00] flex items-center justify-center rotate-45 mx-auto mb-5 bg-black">
              <Trash2 className="-rotate-45 w-5 h-5 text-[#ffcc00]" />
            </div>
            <h3 className="text-lg font-bold font-serif text-white mb-2">Confirm Delete?</h3>
            <p className="text-xs text-zinc-400 font-mono mb-6 leading-relaxed">
              Kya aap <span className="text-[#ffcc00] font-sans font-semibold">"{deleteTarget.name}"</span> ko delete karna chahte hain? Yeh action reversible nahi hai.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold uppercase rounded-xl tracking-wider transition"
              >
                No, Keep It
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-3 bg-red-600 hover:bg-red-750 text-white text-xs font-bold uppercase rounded-xl tracking-wider transition"
              >
                Yes, Delete
              </button>
            </div>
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
