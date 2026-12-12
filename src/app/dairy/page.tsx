'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, LogIn, Save, UserPlus, TrendingUp 
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore';

export default function MilkDairySaaS() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Auth Form States
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isLoginMode, setIsLoginMode] = useState(true);

  // App States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');

  // Database States
  const [farmers, setFarmers] = useState<any[]>([]);
  const [dailyEntries, setDailyEntries] = useState<any[]>([]);
  const [dairySettings, setDairySettings] = useState<any>({ name: 'My Dairy', fatRate: 6.5 });

  // Collection Form States
  const [selectedFarmer, setSelectedFarmer] = useState<any>(null);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '' });
  const [searchFarmer, setSearchFarmer] = useState('');

  // 1. Authentication Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        loadData(u.uid);
      }
    });
    return () => unsub();
  }, []);

  // 2. Load Dairy Data
  const loadData = (uid: string) => {
    // Settings
    onSnapshot(doc(db, 'dairy_configs', uid), (s) => s.exists() && setDairySettings(s.data()));
    // Farmers
    onSnapshot(query(collection(db, 'dairy_farmers'), where('shopId', '==', uid)), (s) => 
      setFarmers(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    // Today's Entries
    const today = new Date().toISOString().split('T')[0];
    onSnapshot(query(collection(db, 'dairy_records'), where('shopId', '==', uid), where('date', '==', today)), (s) =>
      setDailyEntries(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  };

  // 3. Login / Signup Handler
  const handleAuth = async (e: any) => {
    e.preventDefault();
    try {
      if (isLoginMode) {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      } else {
        await createUserWithEmailAndPassword(auth, authEmail, authPassword);
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // 4. Milk Entry Handler
  const handleMilkEntry = async () => {
    if (!selectedFarmer || !milkForm.liters || !milkForm.fat) return alert("Fill all fields!");
    const rate = parseFloat(milkForm.fat) * (dairySettings.fatRate || 6.5);
    const amount = rate * parseFloat(milkForm.liters);

    try {
      const batch = writeBatch(db);
      const recordRef = doc(collection(db, 'dairy_records'));
      batch.set(recordRef, {
        shopId: user.uid,
        farmerId: selectedFarmer.id,
        farmerName: selectedFarmer.name,
        date: new Date().toISOString().split('T')[0],
        shift,
        liters: Number(milkForm.liters),
        fat: Number(milkForm.fat),
        rate: rate.toFixed(2),
        amount: Number(amount.toFixed(2)),
        timestamp: serverTimestamp()
      });
      const farmerRef = doc(db, 'dairy_farmers', selectedFarmer.id);
      batch.update(farmerRef, { balance: (selectedFarmer.balance || 0) + amount });
      await batch.commit();
      alert("Success!");
      setMilkForm({ liters: '', fat: '' });
      setSelectedFarmer(null);
      setSearchFarmer('');
    } catch (e) { alert("Error saving record"); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center font-bold text-blue-600">Loading...</div>;

  // --- LOGIN PAGE IF NOT LOGGED IN ---
  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 p-4 font-sans">
        <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md text-center">
          <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg">
            <Droplets size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-800">MILK DAIRY LOGIN</h1>
          <p className="text-slate-500 mb-8 font-bold uppercase text-xs tracking-widest">SaaS Management Platform</p>
          
          <form onSubmit={handleAuth} className="space-y-4">
            <input type="email" placeholder="Email Address" className="w-full p-4 bg-slate-50 border rounded-2xl outline-none focus:ring-2 ring-blue-500 font-bold" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required />
            <input type="password" placeholder="Password" className="w-full p-4 bg-slate-50 border rounded-2xl outline-none focus:ring-2 ring-blue-500 font-bold" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required />
            <button type="submit" className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black shadow-lg hover:bg-blue-700 transition-all uppercase">
              {isLoginMode ? 'Login Securely' : 'Register New Dairy'}
            </button>
          </form>

          <p className="mt-6 text-sm font-bold text-blue-600 cursor-pointer" onClick={() => setIsLoginMode(!isLoginMode)}>
            {isLoginMode ? "New Dairy? Create Account" : "Back to Login"}
          </p>
        </div>
      </div>
    );
  }

  // --- MAIN APP DASHBOARD ---
  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-100 font-sans overflow-hidden">
      
      {/* SIDEBAR (Desktop) */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-slate-900 text-white flex-col transition-all duration-300`}>
        <div className="p-4 flex items-center gap-3 h-16 border-b border-slate-800">
          <Droplets className="text-blue-400" />
          {isSidebarOpen && <span className="font-black text-lg">DAIRY-SAAS</span>}
        </div>
        <nav className="flex-1 py-6">
          <SideTab active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Home" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <SideTab active={activeTab==='collection'} icon={<Plus/>} label="Milk Entry" onClick={()=>setActiveTab('collection')} open={isSidebarOpen} />
          <SideTab active={activeTab==='farmers'} icon={<Users/>} label="Farmers" onClick={()=>setActiveTab('farmers')} open={isSidebarOpen} />
          <SideTab active={activeTab==='settings'} icon={<Settings/>} label="Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
        <button onClick={()=>signOut(auth)} className="p-4 text-red-400 border-t border-slate-800 flex items-center gap-3 font-bold hover:bg-slate-800">
          <LogIn className="rotate-180" /> {isSidebarOpen && "Logout"}
        </button>
      </div>

      {/* HEADER (Mobile) */}
      <div className="md:hidden bg-blue-700 text-white p-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-2 font-black"><Droplets size={20}/> DAIRY PRO</div>
        <div className="flex bg-blue-800 p-1 rounded-lg">
            <button onClick={()=>setShift('Morning')} className={`px-3 py-1 rounded-md text-[10px] font-bold ${shift==='Morning'?'bg-white text-blue-700 shadow-md':''}`}>MORNING</button>
            <button onClick={()=>setShift('Evening')} className={`px-3 py-1 rounded-md text-[10px] font-bold ${shift==='Evening'?'bg-white text-blue-700 shadow-md':''}`}>EVENING</button>
        </div>
      </div>

      {/* CONTENT AREA */}
      <div className="flex-1 flex flex-col overflow-hidden relative pb-16 md:pb-0">
        
        {/* DESKTOP HEADER */}
        <header className="hidden md:flex h-16 bg-white border-b items-center justify-between px-6">
           <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-slate-100 rounded-full"><Menu size={20}/></button>
           <div className="flex bg-slate-100 p-1 rounded-xl">
               <button onClick={()=>setShift('Morning')} className={`px-6 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-2 ${shift==='Morning'?'bg-white text-orange-500 shadow-md':'text-slate-500'}`}><Sun size={14}/> MORNING</button>
               <button onClick={()=>setShift('Evening')} className={`px-6 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-2 ${shift==='Evening'?'bg-white text-blue-600 shadow-md':'text-slate-500'}`}><Moon size={14}/> EVENING</button>
           </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatBox label="Total Liters" value={`${dailyEntries.reduce((a,b)=>a+b.liters,0).toFixed(1)} L`} icon={<Droplets/>} color="blue" />
                <StatBox label="Sale Amt" value={`₹${dailyEntries.reduce((a,b)=>a+b.amount,0).toFixed(0)}`} icon={<TrendingUp/>} color="green" />
                <StatBox label="Total Farmers" value={farmers.length} icon={<Users/>} color="indigo" />
                <StatBox label="Due Balance" value={`₹${farmers.reduce((a,b)=>a+(b.balance||0),0).toFixed(0)}`} icon={<Wallet/>} color="red" />
              </div>

              <div className="bg-white p-4 md:p-6 rounded-3xl border shadow-sm">
                <h3 className="font-black text-slate-800 mb-4">आज की लिस्ट (Today's Entries)</h3>
                <div className="divide-y max-h-[400px] overflow-y-auto pr-2">
                  {dailyEntries.map(e => (
                    <div key={e.id} className="flex justify-between py-3">
                      <div><p className="font-bold text-sm uppercase">{e.farmerName}</p><p className="text-[10px] font-bold text-slate-400">{e.shift} | {e.fat}% Fat</p></div>
                      <div className="text-right"><p className="font-black text-blue-600">{e.liters} L</p><p className="font-bold text-green-600 text-xs">₹{e.amount}</p></div>
                    </div>
                  ))}
                  {dailyEntries.length === 0 && <p className="text-center py-10 text-slate-400 font-bold">No entries found for today.</p>}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MILK ENTRY (MOBILE OPTIMIZED) */}
          {activeTab === 'collection' && (
            <div className="max-w-xl mx-auto space-y-4">
               <div className="bg-white p-6 rounded-[40px] shadow-xl border border-blue-50">
                  <h2 className="text-xl font-black mb-6">New Milk Collection ({shift})</h2>
                  <div className="space-y-6">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Search Farmer</label>
                      <input type="text" placeholder="Start typing name..." className="w-full p-4 bg-slate-50 border-2 rounded-2xl font-bold" value={searchFarmer} onChange={e=>setSearchFarmer(e.target.value)} />
                      {searchFarmer && !selectedFarmer && (
                        <div className="bg-white shadow-xl rounded-2xl mt-1 max-h-40 overflow-y-auto border">
                          {farmers.filter(f => f.name.toLowerCase().includes(searchFarmer.toLowerCase())).map(f => (
                            <div key={f.id} onClick={()=>{setSelectedFarmer(f); setSearchFarmer(f.name);}} className="p-4 border-b active:bg-blue-50 font-bold">{f.name}</div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Liters</label><input type="number" className="w-full p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none" placeholder="0.0" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} /></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fat %</label><input type="number" className="w-full p-4 bg-slate-50 border rounded-2xl font-black text-2xl outline-none text-orange-600" placeholder="0.0" value={milkForm.fat} onChange={e=>setMilkForm({...milkForm, fat: e.target.value})} /></div>
                    </div>
                    <div className="bg-slate-900 p-6 rounded-3xl text-white flex justify-between">
                       <div><p className="text-[10px] opacity-50 uppercase font-black">Calculated Rate</p><p className="text-2xl font-black">₹{(Number(milkForm.fat) * (dairySettings.fatRate || 6.5)).toFixed(2)}</p></div>
                       <div className="text-right"><p className="text-[10px] opacity-50 uppercase font-black">Total</p><p className="text-2xl font-black text-green-400">₹{((Number(milkForm.fat)*6.5) * (Number(milkForm.liters)||0)).toFixed(1)}</p></div>
                    </div>
                    <button onClick={handleMilkEntry} className="w-full py-5 bg-blue-600 text-white rounded-3xl font-black text-xl shadow-lg active:scale-95 transition-all">SAVE ENTRY</button>
                  </div>
               </div>
            </div>
          )}

          {/* TAB 3: FARMERS LIST */}
          {activeTab === 'farmers' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl flex justify-between items-center shadow-sm border">
                 <h2 className="font-black text-slate-800">Farmers Master</h2>
                 <button onClick={()=>{
                   const name = prompt("Name:"); const code = prompt("Code:");
                   if(name) addDoc(collection(db, 'dairy_farmers'), { shopId: user.uid, name, farmerCode: code, balance: 0 });
                 }} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold">+ NEW FARMER</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {farmers.map(f => (
                  <div key={f.id} className="bg-white p-5 rounded-3xl border shadow-sm flex justify-between items-center">
                    <div><p className="text-[10px] font-black text-slate-400">#{f.farmerCode}</p><p className="font-black text-slate-800 uppercase">{f.name}</p></div>
                    <div className="text-right"><p className="text-[10px] font-black text-slate-400 uppercase">Balance</p><p className="text-lg font-black text-red-500">₹{f.balance?.toFixed(0)}</p></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-md mx-auto bg-white p-8 rounded-[40px] shadow-lg border space-y-6">
              <h2 className="text-xl font-black border-b pb-4 uppercase">Dairy Config</h2>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Fat Rate (₹ per 1%)</label>
                <input type="number" value={dairySettings.fatRate} onChange={e=>setDairySettings({...dairySettings, fatRate: Number(e.target.value)})} className="w-full p-4 border-2 border-blue-50 bg-blue-50/20 rounded-2xl font-black text-2xl text-blue-600 outline-none" />
              </div>
              <button onClick={async ()=>{
                await setDoc(doc(db, 'dairy_configs', user.uid), dairySettings);
                alert("Saved!");
              }} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black tracking-widest shadow-xl">SAVE SETTINGS</button>
              <button onClick={()=>signOut(auth)} className="w-full py-4 bg-red-50 text-red-600 rounded-2xl font-bold border border-red-100">LOGOUT</button>
            </div>
          )}

        </main>

        {/* BOTTOM NAV (Mobile Only) */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 z-50 shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
          <MobileTab active={activeTab==='dashboard'} icon={<LayoutDashboard size={22}/>} label="Home" onClick={()=>setActiveTab('dashboard')} />
          <MobileTab active={activeTab==='collection'} icon={<Plus size={22}/>} label="Entry" onClick={()=>setActiveTab('collection')} />
          <MobileTab active={activeTab==='farmers'} icon={<Users size={22}/>} label="Farmers" onClick={()=>setActiveTab('farmers')} />
          <MobileTab active={activeTab==='settings'} icon={<Settings size={22}/>} label="Setup" onClick={()=>setActiveTab('settings')} />
        </div>

      </div>
    </div>
  );
}

// --- REUSABLE COMPONENTS ---

function SideTab({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 border-l-4 transition-all ${active ? 'bg-blue-600/10 border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:text-white'}`}>
      {icon} {open && <span className="font-bold text-xs uppercase tracking-widest">{label}</span>}
    </button>
  );
}

function MobileTab({ icon, label, active, onClick }: any) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center flex-1 transition-all ${active ? 'text-blue-600 scale-110' : 'text-slate-400'}`}>
      {icon} <span className="text-[9px] font-black uppercase mt-1">{label}</span>
    </button>
  );
}

function StatBox({ label, value, icon, color }: any) {
  const colors: any = { blue: 'border-l-blue-500 text-blue-600 bg-blue-50', green: 'border-l-green-500 text-green-600 bg-green-50', indigo: 'border-l-indigo-500 text-indigo-600 bg-indigo-50', red: 'border-l-red-500 text-red-600 bg-red-50' };
  return (
    <div className={`bg-white p-4 rounded-3xl border border-l-4 shadow-sm ${colors[color]}`}>
      <div className="opacity-40 mb-1">{icon}</div>
      <p className="text-[10px] font-black uppercase opacity-60 leading-none mb-1">{label}</p>
      <p className="text-lg md:text-xl font-black">{value}</p>
    </div>
  );
}
