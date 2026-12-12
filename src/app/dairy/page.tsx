'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, LogIn, Save, UserPlus, TrendingUp, ShoppingCart, History, Phone, Printer, MapPin, ChevronRight, ArrowDownLeft, ArrowUpRight
} from 'lucide-react';

// --- FIREBASE ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp, orderBy } from 'firebase/firestore';

export default function MilkDairyUltimateSaaS() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // UI & App States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');
  const [showModal, setShowModal] = useState<null | 'buy' | 'sell' | 'profile'>(null);
  
  // Dairy Branding & Data
  const [dairySettings, setDairySettings] = useState<any>({ name: 'My Dairy', address: '', phone: '', fatRate: 6.5, saleRate: 50 });
  const [farmers, setFarmers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [allPurchases, setAllPurchases] = useState<any[]>([]);
  const [allSales, setAllSales] = useState<any[]>([]);

  // Form States
  const [activePerson, setActivePerson] = useState<any>(null);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', rate: '', note: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [historyData, setHistoryData] = useState<any[]>([]);

  // 1. Firebase Sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        const uid = u.uid;
        onSnapshot(doc(db, 'dairy_configs', uid), (s) => s.exists() && setDairySettings(s.data()));
        onSnapshot(query(collection(db, 'dairy_farmers'), where('shopId', '==', uid)), (s) => setFarmers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        onSnapshot(query(collection(db, 'dairy_customers'), where('shopId', '==', uid)), (s) => setCustomers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        onSnapshot(query(collection(db, 'dairy_records'), where('shopId', '==', uid)), (s) => setAllPurchases(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        onSnapshot(query(collection(db, 'dairy_sales'), where('shopId', '==', uid)), (s) => setAllSales(s.docs.map(d => ({ id: d.id, ...d.data() }))));
      }
    });
    return () => unsub();
  }, []);

  // 2. Open Profile with History
  const openProfile = (person: any, type: 'farmer' | 'customer') => {
    setActivePerson({ ...person, type });
    const col = type === 'farmer' ? 'dairy_records' : 'dairy_sales';
    const q = query(collection(db, col), where('personId', '==', person.id), orderBy('timestamp', 'desc'));
    onSnapshot(q, (s) => setHistoryData(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    setShowModal('profile');
  };

  // 3. Print Bill Helper
  const printBill = (record: any, type: string) => {
    const p = window.open('', '_blank', 'width=350,height=600');
    if (!p) return;
    p.document.write(`
      <html><body style="font-family:monospace;width:75mm;padding:10px;" onload="window.print();window.close();">
        <center><b style="font-size:16px;">${dairySettings.name}</b><br>${dairySettings.address}<br>Mob: ${dairySettings.phone}</center>
        <hr><b>${type.toUpperCase()} RECEIPT</b><br>
        Date: ${record.date} | Shift: ${record.shift}<br>
        Name: ${record.personName}<br><hr>
        Qty: ${record.liters} Ltr<br>
        Rate: ₹${record.rate} ${record.fat ? `(Fat:${record.fat}%)` : ''}<br>
        <b style="font-size:14px;">TOTAL AMOUNT: ₹${record.amount}</b><hr>
        <center>Thank You! Visit Again.</center>
      </body></html>
    `);
  };

  // 4. Save Entry (Buy/Sell)
  const saveEntry = async (type: 'buy' | 'sell') => {
    if (!activePerson || !milkForm.liters) return alert("कृपया सब भरें!");
    const rate = type === 'buy' ? (parseFloat(milkForm.fat) * dairySettings.fatRate) : (parseFloat(milkForm.rate) || dairySettings.saleRate);
    const amount = rate * parseFloat(milkForm.liters);

    try {
      const batch = writeBatch(db);
      const colName = type === 'buy' ? 'dairy_records' : 'dairy_sales';
      const recordRef = doc(collection(db, colName));
      const recordData = {
        shopId: user.uid, personId: activePerson.id, personName: activePerson.name,
        date: new Date().toISOString().split('T')[0], shift, liters: Number(milkForm.liters),
        fat: type === 'buy' ? Number(milkForm.fat) : 0, rate: Number(rate.toFixed(2)),
        amount: Number(amount.toFixed(2)), timestamp: serverTimestamp()
      };
      batch.set(recordRef, recordData);
      const userCol = type === 'buy' ? 'dairy_farmers' : 'dairy_customers';
      const userRef = doc(db, userCol, activePerson.id);
      batch.update(userRef, { balance: (activePerson.balance || 0) + amount });
      await batch.commit();
      alert("Entry Saved!");
      if (confirm("Print Bill?")) printBill(recordData, type === 'buy' ? 'Purchase':'Sale');
      setShowModal(null); setMilkForm({ liters: '', fat: '', rate: '', note: '' }); setActivePerson(null); setSearchQuery('');
    } catch (e) { alert("Error Saving!"); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-slate-900 text-white font-bold animate-pulse">DAIRY SaaS LOADING...</div>;

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 overflow-hidden text-slate-900">
      
      {/* SIDEBAR */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-[#0f172a] text-white flex-col transition-all duration-300`}>
        <div className="p-4 flex items-center gap-3 h-16 border-b border-slate-800 font-black"><Droplets className="text-blue-400"/> {isSidebarOpen && "DAIRY PRO"}</div>
        <nav className="flex-1 py-4">
          <SideTab active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Dashboard" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <SideTab active={activeTab==='farmers'} icon={<Users/>} label="Farmers (Buy)" onClick={()=>setActiveTab('farmers')} open={isSidebarOpen} />
          <SideTab active={activeTab==='customers'} icon={<ShoppingCart/>} label="Customers (Sell)" onClick={()=>setActiveTab('customers')} open={isSidebarOpen} />
          <SideTab active={activeTab==='settings'} icon={<Settings/>} label="Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
        <button onClick={()=>signOut(auth)} className="p-4 text-red-400 border-t border-slate-800 flex items-center gap-3 font-bold"><LogIn className="rotate-180" /> {isSidebarOpen && "Logout"}</button>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm z-20">
           <div className="flex items-center gap-4">
              <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="hidden md:block p-2 hover:bg-slate-100 rounded-lg text-slate-600"><Menu size={20}/></button>
              <h1 className="font-black text-slate-800 uppercase tracking-tighter text-sm">{dairySettings.name}</h1>
           </div>
           <div className="flex bg-slate-100 p-1 rounded-xl">
             <button onClick={()=>setShift('Morning')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${shift==='Morning'?'bg-white text-orange-500 shadow-sm':'text-slate-500'}`}>MORNING</button>
             <button onClick={()=>setShift('Evening')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${shift==='Evening'?'bg-white text-blue-600 shadow-sm':'text-slate-500'}`}>EVENING</button>
           </div>
        </header>

        {/* MAIN DASHBOARD */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
           {activeTab === 'dashboard' && (
             <div className="space-y-6">
                <div className="flex justify-between items-center bg-white p-6 rounded-[2rem] border shadow-sm">
                   <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Account Dashboard</p><h2 className="text-2xl font-black text-slate-800 uppercase">Hello, Boss!</h2></div>
                   <div className="flex gap-2">
                      <button onClick={()=>setShowModal('buy')} className="bg-blue-600 text-white px-6 py-3 rounded-2xl text-xs font-black shadow-lg shadow-blue-100 uppercase">+ BUY</button>
                      <button onClick={()=>setShowModal('sell')} className="bg-green-600 text-white px-6 py-3 rounded-2xl text-xs font-black shadow-lg shadow-green-100 uppercase">+ SELL</button>
                   </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Stat label="Total Buy" val={`${allPurchases.filter(p=>p.date === new Date().toISOString().split('T')[0]).reduce((a,b)=>a+b.liters,0)} L`} color="blue" />
                  <Stat label="Total Sale" val={`${allSales.filter(p=>p.date === new Date().toISOString().split('T')[0]).reduce((a,b)=>a+b.liters,0)} L`} color="green" />
                  <Stat label="Farmers" val={farmers.length} color="indigo" />
                  <Stat label="Payable" val={`₹${farmers.reduce((a,b)=>a+(b.balance||0),0).toFixed(0)}`} color="red" />
                </div>
                <div className="bg-white p-6 rounded-[2.5rem] border shadow-sm">
                   <h3 className="font-black text-slate-800 mb-6 flex items-center gap-2 opacity-50 uppercase tracking-widest text-[10px]"><TrendingUp size={16}/> Recent Transactions</h3>
                   <div className="space-y-3">
                      {[...allPurchases, ...allSales].sort((a,b)=>b.timestamp - a.timestamp).slice(0,10).map((r,i)=>(
                         <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <div className="flex items-center gap-4">
                               <div className={`p-3 rounded-2xl ${r.fat ? 'bg-blue-100 text-blue-600':'bg-green-100 text-green-600'}`}>{r.fat ? <ArrowDownLeft size={20}/> : <ArrowUpRight size={20}/>}</div>
                               <div><p className="font-black text-slate-800 text-sm uppercase">{r.personName}</p><p className="text-[10px] font-bold text-slate-400">{r.date} | {r.shift}</p></div>
                            </div>
                            <div className="text-right flex items-center gap-4">
                               <div><p className="font-black text-slate-900">{r.liters} L</p><p className="font-bold text-xs text-green-600">₹{r.amount}</p></div>
                               <button onClick={()=>printBill(r, r.fat ? 'Purchase':'Sale')} className="p-2 text-slate-300 hover:text-blue-600"><Printer size={18}/></button>
                            </div>
                         </div>
                      ))}
                   </div>
                </div>
             </div>
           )}

           {/* FARMERS LIST */}
           {activeTab === 'farmers' && (
             <div className="space-y-4">
                <div className="flex justify-between items-center px-2">
                   <h2 className="font-black text-slate-800 uppercase tracking-widest text-sm">Farmers Passbook</h2>
                   <button onClick={()=>{
                     const n = prompt("Farmer Name:"); const p = prompt("Phone:");
                     if(n) addDoc(collection(db, 'dairy_farmers'), { shopId: user.uid, name: n, phone: p, balance: 0 });
                   }} className="bg-[#0f172a] text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-lg">+ NEW FARMER</button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                   {farmers.map(f => (
                     <div key={f.id} onClick={()=>openProfile(f, 'farmer')} className="bg-white p-6 rounded-[2.5rem] border shadow-sm hover:shadow-xl hover:border-blue-400 transition-all cursor-pointer flex flex-col justify-between group overflow-hidden relative">
                        <div className="absolute top-4 right-4 text-slate-100 group-hover:text-blue-50"><ChevronRight size={48}/></div>
                        <div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Farmer Account</p><p className="font-black text-slate-800 text-xl uppercase tracking-tighter">{f.name}</p></div>
                        <div className="mt-8 pt-4 border-t flex justify-between items-end">
                           <div><p className="text-[10px] font-black text-slate-400 uppercase leading-none">Balance Due</p><p className="text-2xl font-black text-red-500">₹{f.balance?.toFixed(0)}</p></div>
                        </div>
                     </div>
                   ))}
                </div>
             </div>
           )}

           {/* CUSTOMERS LIST */}
           {activeTab === 'customers' && (
              <div className="space-y-4">
                 <div className="flex justify-between items-center px-2">
                    <h2 className="font-black text-slate-800 uppercase tracking-widest text-sm">Customer Sales Ledger</h2>
                    <button onClick={()=>{
                      const n = prompt("Customer Name:"); const p = prompt("Phone:");
                      if(n) addDoc(collection(db, 'dairy_customers'), { shopId: user.uid, name: n, phone: p, balance: 0 });
                    }} className="bg-green-600 text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-lg">+ NEW CUSTOMER</button>
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {customers.map(c => (
                      <div key={c.id} onClick={()=>openProfile(c, 'customer')} className="bg-white p-6 rounded-[2.5rem] border shadow-sm hover:shadow-xl hover:border-green-400 transition-all cursor-pointer flex flex-col justify-between group overflow-hidden relative">
                         <div className="absolute top-4 right-4 text-slate-100 group-hover:text-green-50"><ChevronRight size={48}/></div>
                         <div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Customer Account</p><p className="font-black text-slate-800 text-xl uppercase tracking-tighter">{c.name}</p></div>
                         <div className="mt-8 pt-4 border-t flex justify-between items-end">
                            <div><p className="text-[10px] font-black text-slate-400 uppercase leading-none">Total Unpaid</p><p className="text-2xl font-black text-orange-600">₹{c.balance?.toFixed(0)}</p></div>
                         </div>
                      </div>
                    ))}
                 </div>
              </div>
           )}

           {/* SETTINGS */}
           {activeTab === 'settings' && (
             <div className="max-w-2xl mx-auto bg-white p-8 rounded-[3rem] border shadow-xl space-y-6">
                <h2 className="text-2xl font-black border-b pb-4 flex items-center gap-3 uppercase tracking-tighter"><Settings className="text-blue-600"/> Profile Branding</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-4">
                      <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Dairy Business Name</label><input type="text" value={dairySettings.name} onChange={e=>setDairySettings({...dairySettings, name: e.target.value})} className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 outline-none focus:border-blue-500 shadow-inner" /></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Business Mobile No</label><input type="text" value={dairySettings.phone} onChange={e=>setDairySettings({...dairySettings, phone: e.target.value})} className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 outline-none focus:border-blue-500 shadow-inner" /></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Address/Location</label><textarea value={dairySettings.address} onChange={e=>setDairySettings({...dairySettings, address: e.target.value})} className="w-full p-4 mt-1 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 outline-none focus:border-blue-500 h-24" /></div>
                   </div>
                   <div className="space-y-4">
                      <div className="bg-blue-50 p-6 rounded-[2rem] border-2 border-blue-100"><p className="text-[10px] font-black text-blue-400 uppercase mb-2 text-center">Purchase Fat Rate (₹)</p><input type="number" value={dairySettings.fatRate} onChange={e=>setDairySettings({...dairySettings, fatRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-4xl text-blue-700 text-center outline-none" /></div>
                      <div className="bg-green-50 p-6 rounded-[2rem] border-2 border-green-100"><p className="text-[10px] font-black text-green-400 uppercase mb-2 text-center">Standard Sale Rate (₹)</p><input type="number" value={dairySettings.saleRate} onChange={e=>setDairySettings({...dairySettings, saleRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-4xl text-green-700 text-center outline-none" /></div>
                   </div>
                </div>
                <button onClick={async ()=>{ await setDoc(doc(db, 'dairy_configs', user.uid), dairySettings); alert("Profile Updated!"); }} className="w-full py-5 bg-[#0f172a] text-white rounded-3xl font-black uppercase tracking-widest shadow-xl hover:bg-slate-800 transition-all">SAVE BUSINESS PROFILE</button>
             </div>
           )}
        </main>

        {/* --- MODALS (BUY / SELL) --- */}
        {(showModal === 'buy' || showModal === 'sell') && (
           <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
             <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in duration-300">
                <div className={`p-6 text-white flex justify-between items-center ${showModal==='buy' ? 'bg-blue-600' : 'bg-green-600'}`}>
                   <div><p className="text-[10px] font-black uppercase opacity-60 leading-none mb-1">New Transaction</p><h3 className="text-xl font-black uppercase tracking-tight">{showModal==='buy' ? 'Milk Purchase (Buy)':'Milk Sale (Sell)'}</h3></div>
                   <button onClick={()=>{setShowModal(null); setMilkForm({liters:'', fat:'', rate:'', note:''}); setActivePerson(null); setSearchQuery('');}} className="p-2 bg-white/20 rounded-full hover:bg-white/40"><X/></button>
                </div>
                <div className="p-8 space-y-6">
                   <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">Search {showModal==='buy' ? 'Farmer':'Customer'}</label>
                      <input type="text" placeholder="Start typing name..." className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 outline-none focus:border-blue-500 shadow-inner" 
                        value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                      {searchQuery && !activePerson && (
                        <div className="bg-white border-2 border-slate-100 shadow-2xl rounded-2xl mt-1 max-h-40 overflow-y-auto">
                           {(showModal === 'buy' ? farmers : customers).filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase())).map(p => (
                             <div key={p.id} onClick={()=>{setActivePerson(p); setSearchQuery(p.name)}} className="p-4 border-b font-black text-slate-700 active:bg-slate-50 cursor-pointer">{p.name}</div>
                           ))}
                        </div>
                      )}
                   </div>
                   <div className="grid grid-cols-2 gap-4">
                      <div><label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">Liters</label><input type="number" placeholder="0.0" className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 text-2xl outline-none" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} /></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">{showModal==='buy'?'Fat %':'Rate (₹)'}</label><input type="number" placeholder="0.0" className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-black text-slate-800 text-2xl outline-none" value={showModal==='buy' ? milkForm.fat : milkForm.rate} onChange={e=>setMilkForm({...milkForm, [showModal==='buy'?'fat':'rate']: e.target.value})} /></div>
                   </div>
                   <div className="bg-slate-900 p-6 rounded-3xl text-white flex justify-between items-center">
                      <div><p className="text-[10px] font-black uppercase opacity-50">Total Amount</p><p className="text-3xl font-black">₹{(Number(milkForm.liters || 0) * (showModal==='buy' ? Number(milkForm.fat || 0)*dairySettings.fatRate : (Number(milkForm.rate) || dairySettings.saleRate))).toFixed(2)}</p></div>
                      <Save className="opacity-20" size={40}/>
                   </div>
                   <button onClick={()=>saveEntry(showModal==='buy' ? 'buy':'sell')} className={`w-full py-5 text-white rounded-3xl font-black text-lg uppercase tracking-widest shadow-xl transition-all ${showModal==='buy' ? 'bg-blue-600 shadow-blue-100 hover:bg-blue-700' : 'bg-green-600 shadow-green-100 hover:bg-green-700'}`}>Save & Generate Bill</button>
                </div>
             </div>
           </div>
        )}

        {/* MODAL: PROFILE & HISTORY (PASSBOOK) */}
        {showModal === 'profile' && activePerson && (
           <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-end md:items-center justify-center p-4">
              <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
                 <div className={`p-8 text-white flex justify-between items-start ${activePerson.type === 'farmer' ? 'bg-blue-900':'bg-slate-900'}`}>
                    <div>
                       <p className="text-[10px] font-black uppercase opacity-50">{activePerson.type === 'farmer' ? 'Farmer Passbook':'Customer Sales Book'}</p>
                       <h3 className="text-3xl font-black uppercase tracking-tighter">{activePerson.name}</h3>
                       <p className="mt-2 text-xs font-bold text-slate-400 flex items-center gap-2"><Phone size={14}/> {activePerson.phone || 'No Contact'}</p>
                    </div>
                    <div className="text-right">
                       <p className="text-[10px] font-black uppercase opacity-50">Grand Balance</p>
                       <p className={`text-4xl font-black ${activePerson.type === 'farmer' ? 'text-red-400':'text-orange-400'}`}>₹{activePerson.balance?.toFixed(0)}</p>
                       <button onClick={()=>setShowModal(null)} className="mt-4 p-2 bg-white/10 rounded-full hover:bg-white/30 transition-all"><X/></button>
                    </div>
                 </div>
                 <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3 bg-slate-50">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Detailed Transaction History</h4>
                    {historyData.map((r, i)=>(
                       <div key={i} className="flex justify-between items-center p-4 bg-white rounded-2xl border border-slate-100 shadow-sm group">
                          <div className="flex items-center gap-4">
                             <div className="text-center bg-slate-100 p-2 rounded-xl min-w-[55px]"><p className="text-[8px] font-black uppercase text-slate-400">{r.shift}</p><p className="font-black text-xs text-slate-800">{r.date.split('-')[2]}/{r.date.split('-')[1]}</p></div>
                             <div>
                                <p className="font-black text-slate-800 text-sm uppercase">{r.liters} Ltrs {r.fat ? `@ ${r.fat}% Fat` : ''}</p>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Rate: ₹{r.rate}/L</p>
                             </div>
                          </div>
                          <div className="text-right">
                             <p className="font-black text-slate-900 text-lg">₹{r.amount}</p>
                             <button onClick={()=>printBill(r, activePerson.type === 'farmer' ? 'Purchase':'Sale')} className="text-blue-500 font-black text-[9px] uppercase tracking-wider mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Print Bill</button>
                          </div>
                       </div>
                    ))}
                    {historyData.length === 0 && <div className="text-center py-20 text-slate-300 font-black uppercase tracking-tighter">No History Records Available</div>}
                 </div>
              </div>
           </div>
        )}

        {/* MOBILE NAVIGATION */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 z-[90] shadow-[0_-5px_15px_rgba(0,0,0,0.1)]">
           <MobTab active={activeTab==='dashboard'} icon={<LayoutDashboard size={22}/>} label="Home" onClick={()=>setActiveTab('dashboard')} />
           <MobTab active={activeTab==='farmers'} icon={<Users size={22}/>} label="Farmers" onClick={()=>setActiveTab('farmers')} />
           <MobTab active={activeTab==='customers'} icon={<ShoppingCart size={22}/>} label="Sales" onClick={()=>setActiveTab('customers')} />
           <MobTab active={activeTab==='settings'} icon={<Settings size={22}/>} label="Settings" onClick={()=>setActiveTab('settings')} />
        </div>

      </div>
    </div>
  );
}

// --- REUSABLE UI HELPERS ---
function SideTab({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 border-l-4 transition-all ${active ? 'bg-blue-600/10 border-blue-500 text-blue-500' : 'border-transparent text-slate-500 hover:bg-slate-800'}`}>
      <span className={active ? 'scale-125 transition-transform' : ''}>{icon}</span>
      {open && <span className="font-black text-[10px] uppercase tracking-widest">{label}</span>}
    </button>
  );
}
function MobTab({ icon, label, active, onClick }: any) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center flex-1 transition-all ${active ? 'text-blue-600 scale-110 font-black' : 'text-slate-400'}`}>
      {icon} <span className="text-[9px] uppercase mt-1 tracking-tighter">{label}</span>
    </button>
  );
}
function Stat({ label, val, color }: any) {
  const colors: any = { blue: 'text-blue-600 bg-blue-50 border-blue-200', green: 'text-green-600 bg-green-50 border-green-200', indigo: 'text-indigo-600 bg-indigo-50 border-indigo-200', red: 'text-red-600 bg-red-50 border-red-200' };
  return (
    <div className={`p-4 md:p-6 rounded-[2rem] border shadow-sm border-l-4 ${colors[color]}`}>
       <p className="text-[9px] font-black uppercase opacity-60 mb-1 leading-none">{label}</p>
       <p className="text-sm md:text-2xl font-black tracking-tighter">{val}</p>
    </div>
  );
}
