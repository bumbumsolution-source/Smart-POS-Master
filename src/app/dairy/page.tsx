'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, LogIn, Save, UserPlus, TrendingUp, ShoppingCart, History, Phone, ArrowLeft
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp, orderBy } from 'firebase/firestore';

export default function MilkDairySaaS() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Auth States
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isLoginMode, setIsLoginMode] = useState(true);

  // App Navigation States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');

  // Database States
  const [farmers, setFarmers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [dailyEntries, setDailyEntries] = useState<any[]>([]); // Farmers collection
  const [salesRecords, setSalesRecords] = useState<any[]>([]); // Customer sales
  const [dairySettings, setDairySettings] = useState<any>({ name: 'My Dairy', fatRate: 6.5, saleRate: 50 });

  // Form States
  const [selectedPerson, setSelectedPerson] = useState<any>(null);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', rate: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewHistory, setViewHistory] = useState<any>(null); // To show history modal

  // 1. Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) loadData(u.uid);
    });
    return () => unsub();
  }, []);

  // 2. Load Data
  const loadData = (uid: string) => {
    onSnapshot(doc(db, 'dairy_configs', uid), (s) => s.exists() && setDairySettings(s.data()));
    onSnapshot(query(collection(db, 'dairy_farmers'), where('shopId', '==', uid)), (s) => setFarmers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    onSnapshot(query(collection(db, 'dairy_customers'), where('shopId', '==', uid)), (s) => setCustomers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    
    const today = new Date().toISOString().split('T')[0];
    onSnapshot(query(collection(db, 'dairy_records'), where('shopId', '==', uid), where('date', '==', today)), (s) => setDailyEntries(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    onSnapshot(query(collection(db, 'dairy_sales'), where('shopId', '==', uid), where('date', '==', today)), (s) => setSalesRecords(s.docs.map(d => ({ id: d.id, ...d.data() }))));
  };

  // 3. Transactions (Purchase from Farmer / Sale to Customer)
  const handleTransaction = async (type: 'purchase' | 'sale') => {
    if (!selectedPerson || !milkForm.liters) return alert("अधूरा डेटा!");
    
    const rate = type === 'purchase' ? (parseFloat(milkForm.fat) * dairySettings.fatRate) : (parseFloat(milkForm.rate) || dairySettings.saleRate);
    const amount = rate * parseFloat(milkForm.liters);

    try {
      const batch = writeBatch(db);
      const collectionName = type === 'purchase' ? 'dairy_records' : 'dairy_sales';
      const recordRef = doc(collection(db, collectionName));
      
      batch.set(recordRef, {
        shopId: user.uid,
        personId: selectedPerson.id,
        personName: selectedPerson.name,
        date: new Date().toISOString().split('T')[0],
        shift,
        liters: Number(milkForm.liters),
        fat: type === 'purchase' ? Number(milkForm.fat) : 0,
        rate: Number(rate.toFixed(2)),
        amount: Number(amount.toFixed(2)),
        timestamp: serverTimestamp()
      });

      const userTable = type === 'purchase' ? 'dairy_farmers' : 'dairy_customers';
      const userRef = doc(db, userTable, selectedPerson.id);
      batch.update(userRef, { balance: (selectedPerson.balance || 0) + amount });

      await batch.commit();
      alert("सफलतापूर्वक सेव किया गया!");
      setMilkForm({ liters: '', fat: '', rate: '' });
      setSelectedPerson(null);
      setSearchQuery('');
    } catch (e) { alert("Error!"); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center font-bold text-blue-600">लोड हो रहा है...</div>;

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 p-4">
        <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md text-center">
          <Droplets size={50} className="mx-auto text-blue-600 mb-4" />
          <h1 className="text-2xl font-black mb-6 uppercase">Dairy SaaS Login</h1>
          <form onSubmit={(e:any)=>{e.preventDefault(); signInWithEmailAndPassword(auth, authEmail, authPassword)}} className="space-y-4">
            <input type="email" placeholder="Email" className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" onChange={e=>setAuthEmail(e.target.value)} />
            <input type="password" placeholder="Password" className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" onChange={e=>setAuthPassword(e.target.value)} />
            <button className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase">Login</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-100 overflow-hidden font-sans">
      
      {/* SIDEBAR */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-slate-900 text-white flex-col transition-all duration-300`}>
        <div className="p-4 flex items-center gap-3 h-16 border-b border-slate-800 font-black"><Droplets className="text-blue-400"/> DAIRY SaaS</div>
        <nav className="flex-1 py-4">
          <NavBtn active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Dashboard" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='collection'} icon={<Plus/>} label="Milk Purchase" onClick={()=>setActiveTab('collection')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='sales'} icon={<ShoppingCart/>} label="Milk Sales" onClick={()=>setActiveTab('sales')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='farmers'} icon={<Users/>} label="Farmers" onClick={()=>setActiveTab('farmers')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='customers'} icon={<UserPlus/>} label="Customers" onClick={()=>setActiveTab('customers')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='settings'} icon={<Settings/>} label="Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
      </div>

      {/* MAIN */}
      <div className="flex-1 flex flex-col overflow-hidden pb-16 md:pb-0">
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm">
          <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="md:block hidden"><Menu size={20}/></button>
          <div className="flex bg-slate-100 p-1 rounded-xl">
             <button onClick={()=>setShift('Morning')} className={`px-4 py-1.5 rounded-lg text-xs font-black ${shift==='Morning'?'bg-white text-orange-500 shadow-sm':''}`}><Sun size={14} className="inline mr-1"/> MORNING</button>
             <button onClick={()=>setShift('Evening')} className={`px-4 py-1.5 rounded-lg text-xs font-black ${shift==='Evening'?'bg-white text-blue-600 shadow-sm':''}`}><Moon size={14} className="inline mr-1"/> EVENING</button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          
          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Stat label="Purchased" val={`${dailyEntries.reduce((a,b)=>a+b.liters,0).toFixed(1)}L`} color="blue" />
                  <Stat label="Sold" val={`${salesRecords.reduce((a,b)=>a+b.liters,0).toFixed(1)}L`} color="green" />
                  <Stat label="Total Farmers" val={farmers.length} color="indigo" />
                  <Stat label="Total Customers" val={customers.length} color="orange" />
               </div>
               <div className="bg-white p-6 rounded-3xl shadow-sm border">
                  <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2"><History size={18}/> आज की बिक्री (Today's Sales)</h3>
                  <div className="divide-y">
                     {salesRecords.map(s => (
                       <div key={s.id} className="flex justify-between py-3">
                          <div><p className="font-bold uppercase text-sm">{s.personName}</p><p className="text-[10px] text-slate-400 font-bold">{s.shift} | Rate: ₹{s.rate}</p></div>
                          <div className="text-right"><p className="font-black text-green-600">{s.liters} L</p><p className="font-bold text-xs">₹{s.amount}</p></div>
                       </div>
                     ))}
                  </div>
               </div>
            </div>
          )}

          {/* TAB: MILK SALES (New) */}
          {activeTab === 'sales' && (
            <div className="max-w-xl mx-auto bg-white p-8 rounded-[40px] shadow-xl border">
               <h2 className="text-2xl font-black text-slate-800 mb-6 flex items-center gap-2"><ShoppingCart className="text-green-600"/> Milk Sale Entry</h2>
               <div className="space-y-5">
                  <label className="text-[10px] font-black text-slate-400 uppercase block ml-2">Search Customer</label>
                  <input type="text" placeholder="नाम या मोबाइल से सर्च करें..." className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                  {searchQuery && !selectedPerson && (
                    <div className="bg-white border shadow-2xl rounded-2xl max-h-40 overflow-y-auto">
                      {customers.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.phone.includes(searchQuery)).map(c => (
                        <div key={c.id} onClick={()=>{setSelectedPerson(c); setSearchQuery(c.name)}} className="p-4 border-b font-bold active:bg-green-50">{c.name} ({c.phone})</div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <input type="number" placeholder="Liters" className="p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} />
                    <input type="number" placeholder={`Rate (₹${dairySettings.saleRate})`} className="p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none" value={milkForm.rate} onChange={e=>setMilkForm({...milkForm, rate: e.target.value})} />
                  </div>
                  <div className="bg-green-600 p-6 rounded-3xl text-white flex justify-between items-center shadow-lg">
                      <div><p className="text-[10px] uppercase font-black opacity-70">Total Amount</p><p className="text-3xl font-black">₹{(Number(milkForm.liters || 0) * (Number(milkForm.rate) || dairySettings.saleRate)).toFixed(2)}</p></div>
                      <ShoppingCart size={40} className="opacity-30" />
                  </div>
                  <button onClick={()=>handleTransaction('sale')} className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black text-lg shadow-xl active:scale-95 transition-all">SELL MILK</button>
               </div>
            </div>
          )}

          {/* TAB: CUSTOMERS (Manage & History) */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <div className="bg-white p-6 rounded-3xl shadow-sm border flex justify-between items-center">
                 <h2 className="font-black text-slate-800 flex items-center gap-2"><UserPlus/> Customer Master</h2>
                 <button onClick={()=>{
                   const n = prompt("नाम:"); const p = prompt("मोबाइल नंबर:");
                   if(n) addDoc(collection(db, 'dairy_customers'), { shopId: user.uid, name: n, phone: p, balance: 0, createdAt: serverTimestamp() });
                 }} className="bg-green-600 text-white px-6 py-2 rounded-xl text-xs font-bold">+ ADD CUSTOMER</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {customers.map(c => (
                  <div key={c.id} className="bg-white p-6 rounded-[32px] border shadow-sm flex flex-col justify-between hover:border-green-400 transition-all group">
                    <div className="flex justify-between items-start">
                       <div><p className="font-black text-slate-800 text-lg uppercase">{c.name}</p><p className="text-xs text-slate-400 font-bold flex items-center gap-1"><Phone size={12}/> {c.phone || 'No Number'}</p></div>
                       <button onClick={async ()=>{
                         // Load customer history and show modal
                         const q = query(collection(db, 'dairy_sales'), where('personId', '==', c.id), orderBy('timestamp', 'desc'));
                         onSnapshot(q, (s) => setViewHistory({ name: c.name, records: s.docs.map(d => d.data()) }));
                       }} className="p-2 bg-slate-50 rounded-xl group-hover:bg-green-50 text-slate-400 group-hover:text-green-600 transition-colors"><History size={20}/></button>
                    </div>
                    <div className="mt-4 pt-4 border-t flex justify-between items-end">
                       <div><p className="text-[10px] font-black text-slate-400 uppercase">Total Dues</p><p className="text-xl font-black text-orange-600">₹{c.balance?.toFixed(0)}</p></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: MILK PURCHASE (Old Entry Tab) */}
          {activeTab === 'collection' && (
            <div className="max-w-xl mx-auto bg-white p-8 rounded-[40px] shadow-xl border">
               <h2 className="text-2xl font-black text-slate-800 mb-6 flex items-center gap-2"><Droplets className="text-blue-600"/> Milk Purchase (Farmers)</h2>
               <div className="space-y-5">
                  <input type="text" placeholder="Search Farmer..." className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                  {searchQuery && !selectedPerson && (
                    <div className="bg-white border shadow-2xl rounded-2xl max-h-40 overflow-y-auto">
                      {farmers.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase())).map(f => (
                        <div key={f.id} onClick={()=>{setSelectedPerson(f); setSearchQuery(f.name)}} className="p-4 border-b font-bold active:bg-blue-50">{f.name}</div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <input type="number" placeholder="Liters" className="p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} />
                    <input type="number" placeholder="Fat %" className="p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none" value={milkForm.fat} onChange={e=>setMilkForm({...milkForm, fat: e.target.value})} />
                  </div>
                  <button onClick={()=>handleTransaction('purchase')} className="w-full py-5 bg-blue-600 text-white rounded-3xl font-black text-lg shadow-xl active:scale-95 transition-all">SAVE PURCHASE</button>
               </div>
            </div>
          )}

        </main>

        {/* MOBILE NAV */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 z-50">
          <MobTab active={activeTab==='dashboard'} icon={<LayoutDashboard size={20}/>} label="Home" onClick={()=>setActiveTab('dashboard')} />
          <MobTab active={activeTab==='collection'} icon={<Plus size={20}/>} label="Buy" onClick={()=>setActiveTab('collection')} />
          <MobTab active={activeTab==='sales'} icon={<ShoppingCart size={20}/>} label="Sell" onClick={()=>setActiveTab('sales')} />
          <MobTab active={activeTab==='customers'} icon={<Users size={20}/>} label="Users" onClick={()=>setActiveTab('customers')} />
        </div>

        {/* HISTORY MODAL (Simple Popup) */}
        {viewHistory && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-end md:items-center justify-center p-4">
            <div className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden animate-slide-up">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                 <div><p className="text-xs font-bold opacity-70">Customer History</p><h3 className="text-xl font-black uppercase">{viewHistory.name}</h3></div>
                 <button onClick={()=>setViewHistory(null)} className="p-2 bg-white/10 rounded-full"><X/></button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto p-4 space-y-3">
                 {viewHistory.records.map((r:any, i:number) => (
                   <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border">
                      <div className="flex items-center gap-3">
                        <div className="bg-green-100 text-green-600 p-2 rounded-xl"><ShoppingCart size={16}/></div>
                        <div><p className="font-bold text-sm">{r.date}</p><p className="text-[10px] text-slate-400 font-black">{r.shift} Shift</p></div>
                      </div>
                      <div className="text-right"><p className="font-black text-slate-800">{r.liters}L @ ₹{r.rate}</p><p className="font-black text-green-600 text-xs">Total: ₹{r.amount}</p></div>
                   </div>
                 ))}
                 {viewHistory.records.length === 0 && <p className="text-center py-10 font-bold text-slate-400">कोई हिस्ट्री नहीं मिली</p>}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

// --- COMPONENTS ---
function NavBtn({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 border-l-4 transition-all ${active ? 'bg-blue-600/10 border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:bg-slate-800'}`}>
      {icon} {open && <span className="font-bold text-xs uppercase tracking-widest">{label}</span>}
    </button>
  );
}

function MobTab({ icon, label, active, onClick }: any) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center flex-1 transition-all ${active ? 'text-blue-600 scale-110' : 'text-slate-400'}`}>
      {icon} <span className="text-[9px] font-black uppercase mt-1">{label}</span>
    </button>
  );
}

function Stat({ label, val, color }: any) {
  const colors: any = { blue: 'text-blue-600 bg-blue-50', green: 'text-green-600 bg-green-50', indigo: 'text-indigo-600 bg-indigo-50', orange: 'text-orange-600 bg-orange-50' };
  return (
    <div className={`p-4 rounded-3xl border shadow-sm ${colors[color]}`}>
       <p className="text-[10px] font-black uppercase opacity-60 leading-none mb-1">{label}</p>
       <p className="text-lg md:text-xl font-black">{val}</p>
    </div>
  );
}
