'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, Printer, Download, LogIn, ShieldAlert, TrendingUp 
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
// नोट: आपकी मौजूदा firebase config फ़ाइल का ही उपयोग करें
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp, orderBy } from 'firebase/firestore';

export default function MilkDairySaaS() {
  // --- AUTH & USER STATES ---
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // --- UI STATES ---
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');

  // --- DATABASE STATES (Dairy Specific Collections) ---
  const [farmers, setFarmers] = useState<any[]>([]);
  const [dailyEntries, setDailyEntries] = useState<any[]>([]);
  const [dairySettings, setDairySettings] = useState<any>({
    name: 'Apni Dairy',
    fatRate: 6.5,
    snfRate: 8.5,
    address: '',
    phone: ''
  });

  // --- FORM STATES ---
  const [selectedFarmer, setSelectedFarmer] = useState<any>(null);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', snf: '', clr: '' });

  // ==========================================
  // 1. DATA SYNC (SaaS Isolated Collections)
  // ==========================================
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      
      if (currentUser) {
        const shopId = currentUser.uid;

        // Isolated Settings for Dairy
        onSnapshot(doc(db, 'dairy_configs', shopId), (docSnap) => {
          if (docSnap.exists()) setDairySettings(docSnap.data());
        });

        // Isolated Farmers
        const qFarmers = query(collection(db, 'dairy_farmers'), where('shopId', '==', shopId));
        onSnapshot(qFarmers, (snap) => setFarmers(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

        // Isolated Milk Collections (Today Only for Dashboard)
        const today = new Date().toISOString().split('T')[0];
        const qEntries = query(
            collection(db, 'dairy_milk_records'), 
            where('shopId', '==', shopId), 
            where('date', '==', today)
        );
        onSnapshot(qEntries, (snap) => setDailyEntries(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
      }
    });
    return () => unsubscribe();
  }, []);

  // ==========================================
  // 2. CORE DAIRY LOGIC (Fat/SNF Based)
  // ==========================================
  const calculateRate = () => {
    const fat = parseFloat(milkForm.fat) || 0;
    return (fat * dairySettings.fatRate).toFixed(2);
  };

  const handleMilkCollection = async () => {
    if (!selectedFarmer || !milkForm.liters || !milkForm.fat) return alert("अधूरा डेटा!");

    const rate = parseFloat(calculateRate());
    const totalAmount = rate * parseFloat(milkForm.liters);

    try {
      const batch = writeBatch(db);
      
      // 1. Create Milk Record
      const recordRef = doc(collection(db, 'dairy_milk_records'));
      batch.set(recordRef, {
        shopId: user.uid,
        farmerId: selectedFarmer.id,
        farmerName: selectedFarmer.name,
        date: new Date().toISOString().split('T')[0],
        shift,
        liters: Number(milkForm.liters),
        fat: Number(milkForm.fat),
        snf: Number(milkForm.snf),
        rate,
        amount: totalAmount,
        createdAt: serverTimestamp()
      });

      // 2. Update Farmer Ledger (Balance)
      const farmerRef = doc(db, 'dairy_farmers', selectedFarmer.id);
      batch.update(farmerRef, {
        totalMilk: (selectedFarmer.totalMilk || 0) + Number(milkForm.liters),
        balance: (selectedFarmer.balance || 0) + totalAmount
      });

      await batch.commit();
      alert("दूध की एंट्री सफल!");
      setMilkForm({ liters: '', fat: '', snf: '', clr: '' });
    } catch (e) { alert("Error: " + e); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center font-bold text-blue-600">Dairy App Loading...</div>;
  if (!user) return <div className="h-screen flex items-center justify-center font-bold">Please Login via Main App</div>;

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
      
      {/* SIDEBAR (Dairy Branded) */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} bg-[#1e293b] text-white transition-all duration-300 flex flex-col z-50`}>
        <div className="p-4 flex items-center gap-3 border-b border-slate-700 h-16">
          <div className="bg-blue-500 p-2 rounded-lg"><Droplets size={20} /></div>
          {isSidebarOpen && <span className="font-black text-xl tracking-tighter">MILK-SAAS</span>}
        </div>
        <nav className="flex-1 py-4">
          <SideLink active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Dashboard" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <SideLink active={activeTab==='collection'} icon={<Plus/>} label="Milk Collection" onClick={()=>setActiveTab('collection')} open={isSidebarOpen} />
          <SideLink active={activeTab==='farmers'} icon={<Users/>} label="Farmers List" onClick={()=>setActiveTab('farmers')} open={isSidebarOpen} />
          <SideLink active={activeTab==='ledger'} icon={<Wallet/>} label="Payments/Ledger" onClick={()=>setActiveTab('ledger')} open={isSidebarOpen} />
          <SideLink active={activeTab==='settings'} icon={<Settings/>} label="Dairy Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm">
          <div className="flex items-center gap-4">
            <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="text-slate-500 hover:bg-slate-100 p-2 rounded-full"><Menu size={20}/></button>
            <h2 className="font-black text-slate-800 uppercase text-sm tracking-widest">{activeTab}</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-slate-100 p-1 rounded-full flex gap-1">
                <button onClick={()=>setShift('Morning')} className={`px-4 py-1.5 rounded-full text-[10px] font-black transition-all ${shift==='Morning'?'bg-orange-500 text-white shadow-md':'text-slate-500'}`}>MORNING</button>
                <button onClick={()=>setShift('Evening')} className={`px-4 py-1.5 rounded-full text-[10px] font-black transition-all ${shift==='Evening'?'bg-blue-600 text-white shadow-md':'text-slate-500'}`}>EVENING</button>
            </div>
          </div>
        </header>

        {/* MAIN AREA */}
        <main className="flex-1 overflow-y-auto p-6">
          
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
               <StatBox label="Today's Milk" value={`${dailyEntries.reduce((a,b)=>a+b.liters,0).toFixed(1)} Ltrs`} icon={<Droplets/>} color="blue" />
               <StatBox label="Morning Shift" value={`${dailyEntries.filter(e=>e.shift==='Morning').reduce((a,b)=>a+b.liters,0)} L`} icon={<Sun/>} color="orange" />
               <StatBox label="Evening Shift" value={`${dailyEntries.filter(e=>e.shift==='Evening').reduce((a,b)=>a+b.liters,0)} L`} icon={<Moon/>} color="indigo" />
               
               <div className="md:col-span-3 bg-white p-6 rounded-3xl border shadow-sm mt-4">
                  <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2"><TrendingUp size={18}/> Today's Recent Records</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                       <thead className="text-slate-400 text-[10px] uppercase font-bold border-b">
                         <tr><th className="pb-3">Farmer Name</th><th>Shift</th><th>Liters</th><th>Fat</th><th>Rate</th><th className="text-right">Total</th></tr>
                       </thead>
                       <tbody className="divide-y">
                         {dailyEntries.map(e => (
                           <tr key={e.id} className="text-sm font-bold text-slate-600">
                             <td className="py-4 text-slate-900">{e.farmerName}</td>
                             <td><span className={`px-2 py-1 rounded-md text-[9px] text-white ${e.shift==='Morning'?'bg-orange-400':'bg-blue-500'}`}>{e.shift}</span></td>
                             <td>{e.liters} L</td>
                             <td>{e.fat}%</td>
                             <td>₹{e.rate}</td>
                             <td className="text-right text-green-600">₹{e.amount.toFixed(2)}</td>
                           </tr>
                         ))}
                       </tbody>
                    </table>
                  </div>
               </div>
            </div>
          )}

          {/* TAB 2: MILK COLLECTION (Main SaaS Feature) */}
          {activeTab === 'collection' && (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-[40px] shadow-2xl border border-blue-50">
               <div className="flex items-center gap-4 mb-8">
                  <div className="h-12 w-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white"><Plus/></div>
                  <div>
                    <h1 className="text-2xl font-black text-slate-800">Milk Collection</h1>
                    <p className="text-slate-400 text-sm font-bold uppercase">{shift} Shift Entry</p>
                  </div>
               </div>

               <div className="space-y-6">
                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase ml-2">Select Farmer</label>
                    <select className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold focus:border-blue-500 outline-none transition-all"
                      onChange={(e)=>setSelectedFarmer(farmers.find(f=>f.id===e.target.value))}>
                       <option value="">-- Choose Farmer --</option>
                       {farmers.map(f => <option key={f.id} value={f.id}>{f.name} (Code: {f.farmerCode})</option>)}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-black text-slate-400 uppercase ml-2">Liters</label>
                        <input type="number" placeholder="0.0" className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-xl outline-none"
                          value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs font-black text-slate-400 uppercase ml-2">Fat %</label>
                        <input type="number" placeholder="0.0" className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-xl outline-none"
                          value={milkForm.fat} onChange={e=>setMilkForm({...milkForm, fat: e.target.value})} />
                    </div>
                  </div>

                  <div className="bg-blue-600 p-6 rounded-3xl text-white flex justify-between items-center shadow-lg shadow-blue-200">
                     <div>
                        <p className="text-[10px] font-black uppercase opacity-70">Current Rate</p>
                        <p className="text-3xl font-black">₹{calculateRate()}</p>
                     </div>
                     <div className="text-right">
                        <p className="text-[10px] font-black uppercase opacity-70">Total Amount</p>
                        <p className="text-3xl font-black">₹{(Number(calculateRate()) * (Number(milkForm.liters)||0)).toFixed(2)}</p>
                     </div>
                  </div>

                  <button onClick={handleMilkCollection} className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black text-lg uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl">
                     Confirm Entry
                  </button>
               </div>
            </div>
          )}

          {/* TAB 3: FARMERS LIST */}
          {activeTab === 'farmers' && (
             <div className="space-y-4">
                <div className="bg-white p-6 rounded-3xl border flex gap-4 items-center">
                    <input id="fCode" placeholder="Code" className="w-20 p-3 bg-slate-50 border rounded-xl outline-none" />
                    <input id="fName" placeholder="Farmer Name" className="flex-1 p-3 bg-slate-50 border rounded-xl outline-none" />
                    <button onClick={async ()=>{
                        const n = (document.getElementById('fName') as HTMLInputElement).value;
                        const c = (document.getElementById('fCode') as HTMLInputElement).value;
                        if(n){
                           await addDoc(collection(db, 'dairy_farmers'), { shopId: user.uid, name: n, farmerCode: c, balance: 0, totalMilk: 0 });
                           alert("Farmer Added!");
                        }
                    }} className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold">+ Add</button>
                </div>
                <div className="bg-white rounded-3xl border overflow-hidden shadow-sm">
                   <table className="w-full text-left">
                      <thead className="bg-slate-50 text-[10px] uppercase font-black text-slate-400 border-b">
                        <tr><th className="p-4">Code</th><th>Name</th><th>Total Milk</th><th className="text-right p-4">Payable Bal.</th></tr>
                      </thead>
                      <tbody className="divide-y">
                        {farmers.map(f => (
                           <tr key={f.id} className="font-bold text-slate-700">
                              <td className="p-4 text-blue-500 font-mono">{f.farmerCode}</td>
                              <td className="uppercase">{f.name}</td>
                              <td>{f.totalMilk?.toFixed(1) || 0} L</td>
                              <td className="text-right p-4 text-red-500">₹{f.balance?.toFixed(2) || 0}</td>
                           </tr>
                        ))}
                      </tbody>
                   </table>
                </div>
             </div>
          )}

          {/* TAB 4: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-md bg-white p-8 rounded-3xl border shadow-lg space-y-6">
                <h2 className="text-xl font-black border-b pb-4">Dairy Rate Settings</h2>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase">Dairy Name</label>
                    <input type="text" value={dairySettings.name} onChange={e=>setDairySettings({...dairySettings, name: e.target.value})} className="w-full p-3 border rounded-xl mt-1 font-bold" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase">Fat Rate (₹)</label>
                        <input type="number" value={dairySettings.fatRate} onChange={e=>setDairySettings({...dairySettings, fatRate: Number(e.target.value)})} className="w-full p-3 border-2 border-blue-100 rounded-xl mt-1 font-black text-blue-600" />
                    </div>
                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase">SNF Rate (₹)</label>
                        <input type="number" value={dairySettings.snfRate} onChange={e=>setDairySettings({...dairySettings, snfRate: Number(e.target.value)})} className="w-full p-3 border-2 border-blue-100 rounded-xl mt-1 font-black text-blue-600" />
                    </div>
                </div>
                <button onClick={async ()=>{
                    await setDoc(doc(db, 'dairy_configs', user.uid), dairySettings);
                    alert("Settings Saved!");
                }} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-tighter shadow-lg">Save Settings</button>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}

// --- REUSABLE SAAS COMPONENTS ---

function SideLink({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 transition-all border-l-4 ${active ? 'bg-blue-600/10 border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:bg-slate-800'}`}>
      <span className={active ? 'text-blue-500 scale-110' : ''}>{icon}</span>
      {open && <span className="font-bold text-xs tracking-wide uppercase">{label}</span>}
    </button>
  );
}

function StatBox({ label, value, icon, color }: any) {
    const colors: any = { blue: 'text-blue-600 bg-blue-50', orange: 'text-orange-600 bg-orange-50', indigo: 'text-indigo-600 bg-indigo-50' };
    return (
        <div className="bg-white p-6 rounded-3xl border shadow-sm flex items-center gap-4">
            <div className={`h-12 w-12 rounded-2xl flex items-center justify-center ${colors[color]}`}>{icon}</div>
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">{label}</p>
                <p className="text-xl font-black text-slate-800">{value}</p>
            </div>
        </div>
    )
}
