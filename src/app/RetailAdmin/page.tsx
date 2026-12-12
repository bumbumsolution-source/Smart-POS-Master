'use client';
import React, { useState, useEffect } from 'react';
import {
  Store, DollarSign, Users, Activity, LogOut, ShieldAlert, Lock,
  Clock, CheckCircle, Droplets, Search, MessageCircle, CheckCircle2, AlertCircle
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';

// 🛑 SUPER ADMIN EMAIL & UPI
const SUPER_ADMIN_EMAIL = "bumbumsolution@gmail.com";
const OWNER_UPI_ID = "YOUR_UPI_ID@upi"; // <-- WhatsApp रिमाइंडर के लिए यहाँ अपनी UPI ID डालें

export default function RetailAdminPanel() {
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Retail POS States
  const [allShops, setAllShops] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);

  // Milk Dairy States
  const [allDairies, setAllDairies] = useState<any[]>([]);
  const [allDairySales, setAllDairySales] = useState<any[]>([]);

  // Filters & Toast
  const [appFilter, setAppFilter] = useState<'all' | 'retail' | 'dairy'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);

      if (currentUser && currentUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
        const unsubShops = onSnapshot(collection(db, 'settings'), (snapshot) => {
          setAllShops(snapshot.docs.map(d => ({ id: d.id, ...d.data(), appType: 'retail' })));
        });
        const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
          setAllOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        const unsubDairies = onSnapshot(collection(db, 'dairy_configs'), (snapshot) => {
          setAllDairies(snapshot.docs.map(d => ({ id: d.id, ...d.data(), appType: 'dairy' })));
        });
        const unsubDairySales = onSnapshot(collection(db, 'dairy_sales'), (snapshot) => {
          setAllDairySales(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        return () => { unsubShops(); unsubOrders(); unsubDairies(); unsubDairySales(); };
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      showToast('Admin लॉगिन सफल!');
    } catch (error: any) {
      showToast("Login Failed: " + error.message, 'error');
    }
  };

  // --- EXTEND VALIDITY OR LOCK NOW (Retail + Dairy दोनों के लिए) ---
  const updateValidity = async (client: any, options: { days?: number; months?: number; lock?: boolean }) => {
    const colName = client.appType === 'dairy' ? 'dairy_configs' : 'settings';
    try {
      if (options.lock) {
        const yesterday = new Date(Date.now() - 86400000).toISOString();
        await updateDoc(doc(db, colName, client.id), { validUpto: yesterday });
        showToast(`🔒 ${client.name || 'Client'} का सॉफ्टवेयर लॉक कर दिया गया!`);
        return;
      }

      const now = Date.now();
      const currentMs = client.validUpto ? new Date(client.validUpto).getTime() : 0;
      const baseDate = currentMs > now ? new Date(currentMs) : new Date();

      if (options.days) baseDate.setDate(baseDate.getDate() + options.days);
      if (options.months) baseDate.setMonth(baseDate.getMonth() + options.months);

      await updateDoc(doc(db, colName, client.id), { validUpto: baseDate.toISOString() });
      const label = options.days ? `${options.days} दिन` : `${options.months} महीना`;
      showToast(`✅ ${client.name || 'Client'} की वैलिडिटी ${label} बढ़ा दी गई है!`);
    } catch (error: any) {
      showToast("Error updating validity: " + error.message, 'error');
    }
  };

  // --- WHATSAPP REMINDER ---
  const sendWhatsAppReminder = (client: any) => {
    const cleanPhone = String(client.phone || '').replace(/\D/g, '');
    const appLabel = client.appType === 'dairy' ? 'Milk Dairy Software' : 'Retail POS Software';
    const expiryStr = client.validUpto ? new Date(client.validUpto).toLocaleDateString('en-IN') : 'Expired';

    const statusText = client.status === 'expired'
      ? `aapka *${appLabel}* expire ho chuka hai.`
      : `aapke *${appLabel}* ki validity *${client.daysLeft} din* (${expiryStr}) me khatam hone wali hai.`;

    const msg = encodeURIComponent(
      `Namaste *${client.name || 'Sir'}*,\n\n` +
      `Yeh ek reminder hai ki ${statusText}\n` +
      `Software lagatar chalane ke liye kripya monthly rent *₹500* pay karein.\n\n` +
      `*UPI ID:* ${OWNER_UPI_ID}\n` +
      `Payment karne ke baad screenshot isi WhatsApp par bhej dein. Dhanyawad!`
    );

    const url = cleanPhone.length >= 10 ? `https://wa.me/91${cleanPhone.slice(-10)}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, '_blank');
  };

  if (isAuthLoading) {
    return <div className="h-screen flex items-center justify-center font-bold text-xl bg-gray-900 text-white">Checking Admin Access...</div>;
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-900 px-4">
        {toast && <ToastBanner toast={toast} />}
        <form onSubmit={handleAdminLogin} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md flex flex-col gap-5 border-t-8 border-blue-600">
          <div className="text-center flex flex-col items-center">
            <div className="bg-blue-100 p-3 rounded-full mb-2"><Lock className="text-blue-600" size={30} /></div>
            <h1 className="text-2xl font-black text-gray-800">ADMIN SECURE LOGIN</h1>
            <p className="text-gray-500 font-bold text-sm mt-1">Super Admin Access Only</p>
          </div>
          <input type="email" placeholder="Admin Email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} className="border border-gray-300 p-3 rounded-lg outline-none focus:border-blue-500 font-bold text-gray-900" required />
          <input type="password" placeholder="Password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} className="border border-gray-300 p-3 rounded-lg outline-none focus:border-blue-500 font-bold text-gray-900" required />
          <button type="submit" className="bg-gray-900 text-white font-black text-lg py-3 rounded-lg hover:bg-black transition-all shadow-md">Login as Admin</button>
        </form>
      </div>
    );
  }

  if (user.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-gray-900 px-4 text-white">
        <ShieldAlert size={60} className="text-red-500 mb-4" />
        <h1 className="text-3xl font-black text-white mb-2">ACCESS DENIED</h1>
        <p className="text-gray-400 font-bold text-center mb-6">Only {SUPER_ADMIN_EMAIL} can access this.</p>
        <button onClick={() => signOut(auth)} className="bg-red-600 px-6 py-3 rounded-lg font-bold">Logout</button>
      </div>
    );
  }

  // --- DASHBOARD DATA (RETAIL + DAIRY COMBINED) ---
  const retailRevenue = allOrders.reduce((sum, order) => sum + (order.grandTotal || 0), 0);
  const dairyRevenue = allDairySales.reduce((sum, s) => sum + (s.amount || 0), 0);
  const totalPlatformSales = retailRevenue + dairyRevenue;

  const combinedClients = [...allShops, ...allDairies].map((client) => {
    const cid = client.shopId || client.id;
    const clientSales = client.appType === 'dairy'
      ? allDairySales.filter(s => s.shopId === cid).reduce((sum, s) => sum + (s.amount || 0), 0)
      : allOrders.filter(o => o.shopId === cid).reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    const validMs = client.validUpto ? new Date(client.validUpto).getTime() : null;
    const daysLeft = validMs ? Math.ceil((validMs - Date.now()) / (1000 * 60 * 60 * 24)) : 1;
    const status: 'active' | 'expiring' | 'expired' = validMs
      ? (daysLeft <= 0 ? 'expired' : daysLeft <= 3 ? 'expiring' : 'active')
      : 'active';

    return { ...client, totalSales: clientSales, daysLeft, status };
  }).sort((a, b) => a.daysLeft - b.daysLeft); // एक्सपायर्ड और 3 दिन वाले सबसे ऊपर दिखेंगे

  const counts = {
    total: combinedClients.length,
    retail: allShops.length,
    dairy: allDairies.length,
    active: combinedClients.filter(c => c.status === 'active').length,
    expiring: combinedClients.filter(c => c.status === 'expiring').length,
    expired: combinedClients.filter(c => c.status === 'expired').length
  };

  const filteredClients = combinedClients.filter((c) => {
    if (appFilter !== 'all' && c.appType !== appFilter) return false;
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.ownerEmail || '').toLowerCase().includes(q) ||
        (c.shopId || c.id || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900 flex flex-col">
      {toast && <ToastBanner toast={toast} />}

      <nav className="bg-gray-900 text-white p-4 shadow-md flex justify-between items-center z-10 sticky top-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg"><Activity size={24} /></div>
          <div>
            <h1 className="font-black text-xl text-blue-400">SUPER ADMIN</h1>
            <p className="text-[10px] text-gray-400 font-mono">Retail POS + Milk Dairy SaaS</p>
          </div>
        </div>
        <button onClick={() => signOut(auth)} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-bold text-sm">
          <LogOut size={16} /> Logout
        </button>
      </nav>

      <div className="p-4 md:p-8 max-w-7xl mx-auto w-full flex-1 space-y-6">
        {/* SUMMARY STATS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border-l-4 border-blue-500 shadow-sm flex items-center gap-3">
            <div className="bg-blue-50 p-3 rounded-full text-blue-600 hidden sm:block"><Store size={26} /></div>
            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase">Total Clients</p>
              <h3 className="text-2xl font-black">{counts.total}</h3>
              <p className="text-[11px] font-bold text-gray-500">Retail: {counts.retail} | Dairy: {counts.dairy}</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border-l-4 border-green-500 shadow-sm flex items-center gap-3">
            <div className="bg-green-50 p-3 rounded-full text-green-600 hidden sm:block"><DollarSign size={26} /></div>
            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase">Platform Sales</p>
              <h3 className="text-2xl font-black text-green-600">₹{totalPlatformSales.toFixed(0)}</h3>
              <p className="text-[11px] font-bold text-gray-500">Active: {counts.active} 🟢</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border-l-4 border-yellow-500 shadow-sm flex items-center gap-3">
            <div className="bg-yellow-50 p-3 rounded-full text-yellow-600 hidden sm:block"><Clock size={26} /></div>
            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase">Expiring (≤3d) 🟡</p>
              <h3 className="text-2xl font-black text-yellow-600">{counts.expiring}</h3>
              <p className="text-[11px] font-bold text-gray-500">Send reminder</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border-l-4 border-red-500 shadow-sm flex items-center gap-3">
            <div className="bg-red-50 p-3 rounded-full text-red-600 hidden sm:block"><Lock size={26} /></div>
            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase">Expired 🔴</p>
              <h3 className="text-2xl font-black text-red-600">{counts.expired}</h3>
              <p className="text-[11px] font-bold text-gray-500">Locked clients</p>
            </div>
          </div>
        </div>

        {/* FILTERS & SEARCH */}
        <div className="bg-white p-4 rounded-xl shadow-sm border space-y-3">
          <div className="flex flex-col md:flex-row justify-between gap-3">
            <div className="flex gap-1.5 bg-gray-100 p-1 rounded-lg overflow-x-auto">
              <button onClick={() => setAppFilter('all')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${appFilter === 'all' ? 'bg-gray-900 text-white' : 'text-gray-600'}`}>All Apps ({counts.total})</button>
              <button onClick={() => setAppFilter('retail')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${appFilter === 'retail' ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>Retail POS ({counts.retail})</button>
              <button onClick={() => setAppFilter('dairy')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${appFilter === 'dairy' ? 'bg-blue-600 text-white' : 'text-gray-600'}`}>Milk Dairy ({counts.dairy})</button>
            </div>

            <div className="flex gap-1.5 bg-gray-100 p-1 rounded-lg overflow-x-auto">
              <button onClick={() => setStatusFilter('all')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${statusFilter === 'all' ? 'bg-gray-900 text-white' : 'text-gray-600'}`}>All</button>
              <button onClick={() => setStatusFilter('active')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${statusFilter === 'active' ? 'bg-green-600 text-white' : 'text-gray-600'}`}>Active ({counts.active})</button>
              <button onClick={() => setStatusFilter('expiring')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${statusFilter === 'expiring' ? 'bg-yellow-500 text-white' : 'text-gray-600'}`}>≤3 Days ({counts.expiring})</button>
              <button onClick={() => setStatusFilter('expired')} className={`px-3 py-1.5 rounded font-bold text-xs whitespace-nowrap ${statusFilter === 'expired' ? 'bg-red-600 text-white' : 'text-gray-600'}`}>Expired ({counts.expired})</button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="दुकान / डेयरी का नाम, नंबर, ईमेल या ID सर्च करें..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg font-bold text-sm text-gray-900 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* SUBSCRIPTIONS TABLE */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-5 border-b bg-gray-50 flex justify-between items-center">
            <h3 className="font-black text-lg flex items-center gap-2"><Users className="text-blue-600" /> Manage Subscriptions ({filteredClients.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1050px]">
              <thead className="bg-gray-800 text-white">
                <tr>
                  <th className="p-4 font-bold text-sm">Client Info</th>
                  <th className="p-4 font-bold text-sm text-center">App Type</th>
                  <th className="p-4 font-bold text-sm text-center">Status</th>
                  <th className="p-4 font-bold text-sm text-center">Expiry Date</th>
                  <th className="p-4 font-bold text-sm text-center">Total Sales</th>
                  <th className="p-4 font-bold text-sm text-right">Admin Actions (Renew / Lock / Remind)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredClients.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-gray-500 font-bold">कोई क्लाइंट नहीं मिला।</td></tr>
                ) : (
                  filteredClients.map((client) => (
                    <tr key={`${client.appType}-${client.id}`} className="hover:bg-gray-50">
                      <td className="p-4">
                        <p className="font-black text-gray-900">{client.name || 'Unnamed'}</p>
                        <p className="text-xs text-gray-600 font-bold">{client.phone || 'No Phone'}</p>
                        <p className="text-[11px] text-gray-500 font-mono">{client.ownerEmail || `ID: ${client.shopId || client.id}`}</p>
                      </td>
                      <td className="p-4 text-center">
                        {client.appType === 'dairy' ? (
                          <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 font-black px-2.5 py-1 rounded-full text-xs">
                            <Droplets size={12} /> Milk Dairy
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 font-black px-2.5 py-1 rounded-full text-xs">
                            <Store size={12} /> Retail POS
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {client.status === 'expired' ? (
                          <span className="bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded text-xs">🔴 Expired</span>
                        ) : client.status === 'expiring' ? (
                          <span className="bg-yellow-100 text-yellow-800 font-bold px-2.5 py-1 rounded text-xs">🟡 {client.daysLeft}d left</span>
                        ) : (
                          <span className="bg-green-100 text-green-700 font-bold px-2.5 py-1 rounded text-xs inline-flex items-center gap-1">
                            <CheckCircle size={12} /> Active ({client.validUpto ? `${client.daysLeft}d` : 'Trial'})
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center font-bold text-gray-700">
                        {client.validUpto ? new Date(client.validUpto).toLocaleDateString('en-IN') : 'N/A'}
                      </td>
                      <td className="p-4 text-center font-black text-green-600">₹{client.totalSales.toFixed(0)}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end flex-wrap gap-1.5">
                          <button onClick={() => updateValidity(client, { days: 3 })} className="bg-yellow-100 text-yellow-800 border border-yellow-300 hover:bg-yellow-200 px-2.5 py-1.5 rounded font-bold text-xs">+3d</button>
                          <button onClick={() => updateValidity(client, { months: 1 })} className="bg-green-100 text-green-800 border border-green-300 hover:bg-green-200 px-2.5 py-1.5 rounded font-bold text-xs">+1M</button>
                          <button onClick={() => updateValidity(client, { months: 6 })} className="bg-blue-100 text-blue-800 border border-blue-300 hover:bg-blue-200 px-2.5 py-1.5 rounded font-bold text-xs">+6M</button>
                          <button onClick={() => updateValidity(client, { months: 12 })} className="bg-gray-900 text-white hover:bg-black px-2.5 py-1.5 rounded font-bold text-xs">+1Y</button>
                          <button onClick={() => sendWhatsAppReminder(client)} className="bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 px-2.5 py-1.5 rounded font-bold text-xs inline-flex items-center gap-1" title="WhatsApp Reminder">
                            <MessageCircle size={13} /> Remind
                          </button>
                          <button onClick={() => updateValidity(client, { lock: true })} className="bg-red-50 text-red-600 border border-red-300 hover:bg-red-600 hover:text-white px-2.5 py-1.5 rounded font-bold text-xs inline-flex items-center gap-1" title="Lock Immediately">
                            <Lock size={13} /> Lock
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToastBanner({ toast }: { toast: { msg: string; type: 'success' | 'error' } }) {
  return (
    <div className={`fixed top-5 right-5 z-[100] px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-white font-bold text-xs md:text-sm ${toast.type === 'error' ? 'bg-red-600' : 'bg-gray-900 border border-gray-700'}`}>
      {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} className="text-green-400" />}
      <span>{toast.msg}</span>
    </div>
  );
}
