'use client';
import React, { useState, useEffect } from 'react';
import { Store, DollarSign, Users, Activity, LogOut, ShoppingCart, ShieldAlert, Lock, Clock, CheckCircle } from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';

// 🛑 SUPER ADMIN EMAIL
const SUPER_ADMIN_EMAIL = "bumbumsolution@gmail.com"; 

export default function RetailAdminPanel() {
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [allShops, setAllShops] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);

      if (currentUser && currentUser.email === SUPER_ADMIN_EMAIL) {
        const unsubShops = onSnapshot(collection(db, 'settings'), (snapshot) => {
          setAllShops(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
          setAllOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        return () => { unsubShops(); unsubOrders(); };
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await signInWithEmailAndPassword(auth, adminEmail, adminPassword); } 
    catch (error: any) { alert("Login Failed: " + error.message); }
  };

  // --- EXTEND VALIDITY FUNCTION (कंट्रोल आपके हाथ में) ---
  const extendValidity = async (shopId: string, currentValidUpto: string | undefined, daysToAdd: number) => {
    try {
      const now = new Date().getTime();
      let baseDate = (currentValidUpto && new Date(currentValidUpto).getTime() > now) 
                      ? new Date(currentValidUpto) 
                      : new Date();
      
      baseDate.setDate(baseDate.getDate() + daysToAdd);
      
      await updateDoc(doc(db, 'settings', shopId), {
        validUpto: baseDate.toISOString()
      });
      alert(`✅ दुकान की वैलिडिटी ${daysToAdd} दिन के लिए बढ़ा दी गयी है!`);
    } catch (error) {
      alert("Error updating validity: " + error);
    }
  };

  if (isAuthLoading) return <div className="h-screen flex items-center justify-center font-bold text-xl bg-gray-900 text-white">Checking Admin Access...</div>;

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-900 px-4">
        <form onSubmit={handleAdminLogin} className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md flex flex-col gap-5 border-t-8 border-blue-600">
          <div className="text-center flex flex-col items-center">
            <div className="bg-blue-100 p-3 rounded-full mb-2"><Lock className="text-blue-600" size={30}/></div>
            <h1 className="text-2xl font-black text-gray-800">ADMIN SECURE LOGIN</h1>
            <p className="text-gray-500 font-bold text-sm mt-1">Super Admin Access Only</p>
          </div>
          <input type="email" placeholder="Admin Email" value={adminEmail} onChange={e=>setAdminEmail(e.target.value)} className="border p-3 rounded-lg outline-none focus:border-blue-500 font-bold" required />
          <input type="password" placeholder="Password" value={adminPassword} onChange={e=>setAdminPassword(e.target.value)} className="border p-3 rounded-lg outline-none focus:border-blue-500" required />
          <button type="submit" className="bg-gray-900 text-white font-black text-lg py-3 rounded-lg hover:bg-black transition-all shadow-md">Login as Admin</button>
        </form>
      </div>
    );
  }

  if (user.email !== SUPER_ADMIN_EMAIL) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-gray-900 px-4 text-white">
        <ShieldAlert size={60} className="text-red-500 mb-4" />
        <h1 className="text-3xl font-black text-white mb-2">ACCESS DENIED</h1>
        <p className="text-gray-400 font-bold text-center mb-6">Only {SUPER_ADMIN_EMAIL} can access this.</p>
        <button onClick={() => signOut(auth)} className="bg-red-600 px-6 py-3 rounded-lg font-bold">Logout</button>
      </div>
    );
  }

  // --- DASHBOARD DATA ---
  const totalPlatformSales = allOrders.reduce((sum, order) => sum + (order.grandTotal || 0), 0);
  
  const shopPerformance = allShops.map(shop => {
    const shopOrders = allOrders.filter(o => o.shopId === shop.shopId);
    const shopSales = shopOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    return { ...shop, totalOrders: shopOrders.length, totalSales: shopSales };
  }).sort((a, b) => b.totalSales - a.totalSales); 

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900 flex flex-col">
      <nav className="bg-gray-900 text-white p-4 shadow-md flex justify-between items-center z-10 sticky top-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg"><Activity size={24} /></div>
          <div><h1 className="font-black text-xl text-blue-400">SUPER ADMIN</h1><p className="text-[10px] text-gray-400 font-mono">Retail POS SaaS</p></div>
        </div>
        <button onClick={() => signOut(auth)} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-bold text-sm"><LogOut size={16} /> Logout</button>
      </nav>

      <div className="p-4 md:p-8 max-w-7xl mx-auto w-full flex-1">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl border-l-4 border-blue-500 shadow-sm flex items-center gap-4">
            <div className="bg-blue-50 p-4 rounded-full text-blue-600"><Store size={30} /></div>
            <div><p className="text-xs font-bold text-gray-500 uppercase">Total Shops</p><h3 className="text-3xl font-black">{allShops.length}</h3></div>
          </div>
          <div className="bg-white p-6 rounded-xl border-l-4 border-green-500 shadow-sm flex items-center gap-4">
            <div className="bg-green-50 p-4 rounded-full text-green-600"><DollarSign size={30} /></div>
            <div><p className="text-xs font-bold text-gray-500 uppercase">Total Revenue</p><h3 className="text-3xl font-black text-green-600">₹{totalPlatformSales.toFixed(0)}</h3></div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-5 border-b bg-gray-50"><h3 className="font-black text-lg flex items-center gap-2"><Users className="text-blue-600"/> Manage Subscriptions (Shops)</h3></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead className="bg-gray-800 text-white">
                <tr>
                  <th className="p-4 font-bold text-sm">Shop Info</th>
                  <th className="p-4 font-bold text-sm text-center">Status</th>
                  <th className="p-4 font-bold text-sm text-center">Expiry Date</th>
                  <th className="p-4 font-bold text-sm text-center">Total Sales</th>
                  <th className="p-4 font-bold text-sm text-right">Extend Access (Admin Action)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {shopPerformance.map((shop, idx) => {
                  const isExpired = shop.validUpto ? new Date().getTime() > new Date(shop.validUpto).getTime() : false;
                  return (
                    <tr key={shop.id} className="hover:bg-gray-50">
                      <td className="p-4"><p className="font-black">{shop.name || 'Unnamed'}</p><p className="text-xs text-gray-500 font-mono">ID: {shop.shopId}</p></td>
                      <td className="p-4 text-center">
                        {isExpired ? <span className="bg-red-100 text-red-700 font-bold px-2 py-1 rounded text-xs">Expired</span> : <span className="bg-green-100 text-green-700 font-bold px-2 py-1 rounded text-xs flex items-center justify-center gap-1"><CheckCircle size={12}/> Active</span>}
                      </td>
                      <td className="p-4 text-center font-bold text-gray-700">{shop.validUpto ? new Date(shop.validUpto).toLocaleDateString() : 'N/A'}</td>
                      <td className="p-4 text-center font-black text-green-600">₹{shop.totalSales.toFixed(0)}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => extendValidity(shop.shopId, shop.validUpto, 3)} className="bg-yellow-100 text-yellow-700 border border-yellow-300 hover:bg-yellow-200 px-3 py-1 rounded font-bold text-xs">+3 Days (Grace)</button>
                          <button onClick={() => extendValidity(shop.shopId, shop.validUpto, 30)} className="bg-blue-100 text-blue-700 border border-blue-300 hover:bg-blue-200 px-3 py-1 rounded font-bold text-xs">+1 Month (Paid)</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
