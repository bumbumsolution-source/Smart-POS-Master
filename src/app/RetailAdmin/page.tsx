'use client';
import React, { useState, useEffect } from 'react';
import { Store, DollarSign, Users, Activity, LogOut, ShoppingCart, ShieldAlert } from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';

// 🛑 IMPORTANT: यहाँ अपनी असली ईमेल आईडी डालें (जिससे आप एडमिन पैनल खोलना चाहते हैं)
const SUPER_ADMIN_EMAIL = "bumbumsolution@gmail.com"; 

export default function RetailAdminPanel() {
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Data States
  const [allShops, setAllShops] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);

      // अगर एडमिन लॉगिन है, तो सारा डेटा लाओ
      if (currentUser && currentUser.email === SUPER_ADMIN_EMAIL) {
        // 1. Fetch All Shops (from Settings collection)
        const unsubShops = onSnapshot(collection(db, 'settings'), (snapshot) => {
          setAllShops(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        // 2. Fetch All Orders (Across all shops)
        const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
          setAllOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        return () => { unsubShops(); unsubOrders(); };
      }
    });

    return () => unsubscribeAuth();
  }, []);

  if (isAuthLoading) return <div className="h-screen flex items-center justify-center font-bold text-xl bg-gray-900 text-white">Checking Admin Access...</div>;

  // 🛑 SECURITY CHECK: अगर कोई और यूज़र इसे खोलने की कोशिश करे
  if (!user || user.email !== SUPER_ADMIN_EMAIL) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-gray-900 px-4 text-white">
        <ShieldAlert size={60} className="text-red-500 mb-4" />
        <h1 className="text-3xl font-black text-white mb-2">ACCESS DENIED</h1>
        <p className="text-gray-400 font-bold text-center mb-6">You are not authorized to view the Super Admin Panel.<br/>(Only {SUPER_ADMIN_EMAIL} can access this)</p>
        <button onClick={() => window.location.href = '/RetailPos'} className="bg-blue-600 px-6 py-3 rounded-lg font-bold hover:bg-blue-700">
          Go back to Retail POS
        </button>
      </div>
    );
  }

  // --- CALCULATIONS FOR DASHBOARD ---
  const totalPlatformSales = allOrders.reduce((sum, order) => sum + (order.grandTotal || 0), 0);
  const totalOrdersCount = allOrders.length;
  const totalRegisteredShops = allShops.length;

  // Combine Shop Data with their respective sales
  const shopPerformance = allShops.map(shop => {
    const shopOrders = allOrders.filter(o => o.shopId === shop.shopId);
    const shopSales = shopOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    return { ...shop, totalOrders: shopOrders.length, totalSales: shopSales };
  }).sort((a, b) => b.totalSales - a.totalSales); // Sort by highest sales

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900 flex flex-col">
      
      {/* TOP NAVBAR */}
      <nav className="bg-gray-900 text-white p-4 shadow-md flex justify-between items-center z-10 sticky top-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg"><Activity size={24} /></div>
          <div>
            <h1 className="font-black text-xl tracking-widest text-blue-400 leading-none">SUPER ADMIN</h1>
            <p className="text-[10px] text-gray-400 font-mono">Retail POS SaaS Platform</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden md:inline text-sm font-bold text-gray-300 bg-gray-800 px-3 py-1 rounded-full">{user.email}</span>
          <button onClick={() => signOut(auth)} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-bold transition-colors text-sm">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>

      <div className="p-4 md:p-8 max-w-7xl mx-auto w-full flex-1">
        
        <h2 className="text-2xl font-black text-gray-800 mb-6">Platform Overview</h2>

        {/* KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 border-l-4 border-l-blue-500">
            <div className="bg-blue-50 p-4 rounded-full text-blue-600"><Store size={30} /></div>
            <div>
              <p className="text-sm font-bold text-gray-500 uppercase">Total Active Shops</p>
              <h3 className="text-3xl font-black text-gray-800">{totalRegisteredShops}</h3>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 border-l-4 border-l-green-500">
            <div className="bg-green-50 p-4 rounded-full text-green-600"><DollarSign size={30} /></div>
            <div>
              <p className="text-sm font-bold text-gray-500 uppercase">Platform Total Sales</p>
              <h3 className="text-3xl font-black text-green-600">₹{totalPlatformSales.toFixed(2)}</h3>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 border-l-4 border-l-orange-500">
            <div className="bg-orange-50 p-4 rounded-full text-orange-600"><ShoppingCart size={30} /></div>
            <div>
              <p className="text-sm font-bold text-gray-500 uppercase">Total Orders Processed</p>
              <h3 className="text-3xl font-black text-orange-600">{totalOrdersCount}</h3>
            </div>
          </div>
        </div>

        {/* SHOPS LIST TABLE */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 border-b bg-gray-50 flex justify-between items-center">
            <h3 className="font-black text-lg text-gray-800 flex items-center gap-2"><Users className="text-blue-600"/> Registered Shops Performance</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead className="bg-gray-800 text-white">
                <tr>
                  <th className="p-4 font-bold text-sm">Shop Details</th>
                  <th className="p-4 font-bold text-sm">Address / UPI</th>
                  <th className="p-4 font-bold text-sm text-center">Total Orders</th>
                  <th className="p-4 font-bold text-sm text-right">Total Revenue Generated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {shopPerformance.length === 0 ? (
                  <tr><td colSpan={4} className="p-8 text-center text-gray-500 font-bold">No shops registered yet.</td></tr>
                ) : (
                  shopPerformance.map((shop, idx) => (
                    <tr key={shop.id} className="hover:bg-blue-50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-xs">{idx + 1}</div>
                          <div>
                            <p className="font-black text-gray-800">{shop.name || 'Unnamed Shop'}</p>
                            <p className="text-xs text-gray-500 font-mono mt-0.5">📞 {shop.phone || 'N/A'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-xs text-gray-600">
                        <p className="truncate max-w-[200px]" title={shop.address}>{shop.address || '-'}</p>
                        {shop.upiId && <p className="text-[10px] bg-green-50 text-green-700 px-1 rounded border border-green-200 inline-block mt-1">{shop.upiId}</p>}
                      </td>
                      <td className="p-4 text-center font-black text-gray-700">{shop.totalOrders}</td>
                      <td className="p-4 text-right">
                        <span className="font-black text-lg text-green-600">₹{shop.totalSales.toFixed(2)}</span>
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
