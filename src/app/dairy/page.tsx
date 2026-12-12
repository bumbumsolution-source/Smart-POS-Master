'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, LogIn, Save, UserPlus, TrendingUp, ShoppingCart, History, Phone, Printer, MapPin, ChevronRight
} from 'lucide-react';

// --- FIREBASE ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp, orderBy } from 'firebase/firestore';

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

  // Dairy Configs
  const [dairySettings, setDairySettings] = useState<any>({ 
    name: 'Apni Dairy', address: '', phone: '', fatRate: 6.5, saleRate: 50 
  });

  // Data States
  const [farmers, setFarmers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [purchasesToday, setPurchasesToday] = useState<any[]>([]);
  const [salesToday, setSalesToday] = useState<any[]>([]);

  // Entry Form States
  const [selectedPerson, setSelectedPerson] = useState<any>(null);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', rate: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewHistory, setViewHistory] = useState<any>(null);

  // 1. Auth & Initial Load
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        const uid = u.uid;
        onSnapshot(doc(db, 'dairy_configs', uid), (s) => s.exists() && setDairySettings(s.data()));
        onSnapshot(query(collection(db, 'dairy_farmers'), where('shopId', '==', uid)), (s) => setFarmers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        onSnapshot(query(collection(db, 'dairy_customers'), where('shopId', '==', uid)), (s) => setCustomers(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        
        const today = new Date().toISOString().split('T')[0];
        onSnapshot(query(collection(db, 'dairy_records'), where('shopId', '==', uid), where('date', '==', today)), (s) => setPurchasesToday(s.docs.map(d => ({ id: d.id, ...d.data() }))));
        onSnapshot(query(collection(db, 'dairy_sales'), where('shopId', '==', uid), where('date', '==', today)), (s) => setSalesToday(s.docs.map(d => ({ id: d.id, ...d.data() }))));
      }
    });
    return () => unsub();
  }, []);

  // 2. Bill Print Helper
  const printReceipt = (record: any, type: 'Purchase' | 'Sale') => {
    const p = window.open('', '_blank', 'width=350,height=600');
    if (!p) return;
    p.document.write(`
      <html><body style="font-family:monospace;width:75mm;padding:10px;" onload="window.print();window.close();">
        <center><b style="font-size:16px;">${dairySettings.name}</b><br>${dairySettings.address}<br>Mob: ${dairySettings.phone}</center>
        <hr><b>${type.toUpperCase()} BILL</b><br>
        Date: ${record.date} | Shift: ${record.shift}<br>
        Name: ${record.personName}<br><hr>
        Qty: ${record.liters} Ltr<br>
        Rate: ₹${record.rate} ${record.fat ? `(Fat:${record.fat}%)` : ''}<br>
        <b style="font-size:14px;">TOTAL: ₹${record.amount}</b><hr>
        <center>Thank You!</center>
      </body></html>
    `);
  };

  // 3. Transaction Logic
  const handleSave = async (type: 'buy' | 'sell') => {
    if (!selectedPerson || !milkForm.liters) return alert("Fill data!");
    const rate = type === 'buy' ? (parseFloat(milkForm.fat) * dairySettings.fatRate) : (parseFloat(milkForm.rate) || dairySettings.saleRate);
    const amount = rate * parseFloat(milkForm.liters);

    try {
      const batch = writeBatch(db);
      const colName = type === 'buy' ? 'dairy_records' : 'dairy_sales';
      const recordRef = doc(collection(db, colName));
      const recordData = {
        shopId: user.uid, personId: selectedPerson.id, personName: selectedPerson.name,
        date: new Date().toISOString().split('T')[0], shift, liters: Number(milkForm.liters),
        fat: type === 'buy' ? Number(milkForm.fat) : 0, rate: Number(rate.toFixed(2)),
        amount: Number(amount.toFixed(2)), timestamp: serverTimestamp()
      };
      batch.set(recordRef, recordData);
      const userCol = type === 'buy' ? 'dairy_farmers' : 'dairy_customers';
      const userRef = doc(db, userCol, selectedPerson.id);
      batch.update(userRef, { balance: (selectedPerson.balance || 0) + amount });
      await batch.commit();
      alert("Success!");
      if(confirm("Print Bill?")) printReceipt(recordData, type === 'buy' ? 'Purchase' : 'Sale');
      setMilkForm({ liters: '', fat: '', rate: '' }); setSelectedPerson(null); setSearchQuery('');
    } catch (e) { alert("Save Failed!"); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-blue-900 text-white font-bold animate-pulse tracking-widest">LOADING DAIRY...</div>;

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 p-4">
        <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md text-center">
          <Droplets size={48} className="mx-auto text-blue-600 mb-4" />
          <h2 className="text-2xl font-black mb-6">DAIRY SAAS LOGIN</h2>
          <form onSubmit={(e:any)=>{e.preventDefault(); signInWithEmailAndPassword(auth, authEmail, authPassword)}} className="space-y-4">
            <input type="email" placeholder="Email" className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" onChange={e=>setAuthEmail(e.target.value)} />
            <input type="password" placeholder="Password" className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" onChange={e=>setAuthPassword(e.target.value)} />
            <button className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase shadow-lg">Login</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-100 overflow-hidden font-sans">
      
      {/* SIDEBAR */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-slate-900 text-white flex-col transition-all duration-300`}>
        <div className="p-4 flex items-center gap-3 h-16 border-b border-slate-800 font-black"><Droplets className="text-blue-400"/> {dairySettings.name.substring(0,10)}</div>
        <nav className="flex-1 py-4">
          <NavBtn active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Home" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='buy'} icon={<Plus/>} label="Milk Buy" onClick={()=>setActiveTab('buy')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='sell'} icon={<ShoppingCart/>} label="Milk Sell" onClick={()=>setActiveTab('sell')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='farmers'} icon={<Users/>} label="Farmers" onClick={()=>setActiveTab('farmers')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='customers'} icon={<UserPlus/>} label="Customers" onClick={()=>setActiveTab('customers')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='settings'} icon={<Settings/>} label="Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden pb-16 md:pb-0">
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm">
          <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="hidden md:block p-2 hover:bg-slate-100 rounded-lg"><Menu size={20}/></button>
          <div className="flex bg-slate-100 p-1 rounded-xl">
             <button onClick={()=>setShift('Morning')} className={`px-4 py-1.5 rounded-lg text-xs font-black ${shift==='Morning'?'bg-white text-orange-500 shadow-sm':''}`}><Sun size={14} className="mr-1 inline"/> AM</button>
             <button onClick={()=>setShift('Evening')} className={`px-4 py-1.5 rounded-lg text-xs font-black ${shift==='Evening'?'bg-white text-blue-600 shadow-sm':''}`}><Moon size={14} className="mr-1 inline"/> PM</button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          
          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Stat label="Today Buy" val={`${purchasesToday.reduce((a,b)=>a+b.liters,0).toFixed(1)}L`} color="blue" />
                <Stat label="Today Sale" val={`${salesToday.reduce((a,b)=>a+b.liters,0).toFixed(1)}L`} color="green" />
                <Stat label="Farmers" val={farmers.length} color="indigo" />
                <Stat label="Customers" val={customers.length} color="orange" />
              </div>
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2 text-sm uppercase tracking-widest opacity-60"><History size={16}/> Recent Transactions</h3>
                <div className="space-y-3">
                  {[...purchasesToday, ...salesToday].sort((a:any,b:any)=>b.timestamp - a.timestamp).slice(0,10).map((r,i)=>(
                    <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <div>
                        <p className="font-bold text-xs uppercase">{r.personName} <span className={`text-[9px] px-2 rounded-full ${r.fat ? 'bg-blue-100 text-blue-600':'bg-green-100 text-green-600'}`}>{r.fat ? 'BUY':'SELL'}</span></p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">{r.shift} Shift | Rate: ₹{r.rate}</p>
                      </div>
                      <div className="text-right flex items-center gap-4">
                        <div><p className="font-black text-slate-800 text-sm">{r.liters} L</p><p className="font-bold text-xs text-slate-500">₹{r.amount}</p></div>
                        <button onClick={()=>printReceipt(r, r.fat ? 'Purchase':'Sale')} className="p-2 text-slate-400 hover:text-blue-600"><Printer size={16}/></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* BUY FROM FARMER */}
          {activeTab === 'buy' && (
             <div className="max-w-xl mx-auto bg-white p-8 rounded-[40px] shadow-xl border-2 border-blue-50">
               <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-2"><Droplets className="text-blue-600"/> Milk Purchase</h2>
               <div className="space-y-6">
                  <input type="text" placeholder="Search Farmer..." className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                  {searchQuery && !selectedPerson && (
                    <div className="bg-white border shadow-xl rounded-2xl max-h-40 overflow-y-auto">
                      {farmers.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase())).map(f => (
                        <div key={f.id} onClick={()=>{setSelectedPerson(f); setSearchQuery(f.name)}} className="p-4 border-b font-bold active:bg-blue-50 cursor-pointer">{f.name}</div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-50 p-4 rounded-3xl border-2 border-blue-100"><label className="text-[10px] font-black text-blue-400 uppercase mb-1 block">Liters</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none" placeholder="0.0" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} /></div>
                    <div className="bg-orange-50 p-4 rounded-3xl border-2 border-orange-100"><label className="text-[10px] font-black text-orange-400 uppercase mb-1 block">Fat %</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none" placeholder="0.0" value={milkForm.fat} onChange={e=>setMilkForm({...milkForm, fat: e.target.value})} /></div>
                  </div>
                  <div className="bg-slate-900 p-6 rounded-3xl text-white flex justify-between">
                     <div><p className="text-[10px] opacity-50 font-black uppercase">Rate (Fat*Rate)</p><p className="text-3xl font-black">₹{(Number(milkForm.fat) * dairySettings.fatRate).toFixed(1)}</p></div>
                     <div className="text-right font-black"><p className="text-[10px] opacity-50 uppercase">Total</p><p className="text-3xl text-green-400">₹{((Number(milkForm.fat)*dairySettings.fatRate) * (Number(milkForm.liters)||0)).toFixed(1)}</p></div>
                  </div>
                  <button onClick={()=>handleSave('buy')} className="w-full py-5 bg-blue-600 text-white rounded-3xl font-black text-lg shadow-xl active:scale-95 transition-all">SAVE PURCHASE</button>
               </div>
             </div>
          )}

          {/* SELL TO CUSTOMER */}
          {activeTab === 'sell' && (
            <div className="max-w-xl mx-auto bg-white p-8 rounded-[40px] shadow-xl border-2 border-green-50">
               <h2 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-2"><ShoppingCart className="text-green-600"/> Milk Sale</h2>
               <div className="space-y-6">
                  <input type="text" placeholder="Search Customer..." className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                  {searchQuery && !selectedPerson && (
                    <div className="bg-white border shadow-xl rounded-2xl max-h-40 overflow-y-auto">
                      {customers.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase())).map(c => (
                        <div key={c.id} onClick={()=>{setSelectedPerson(c); setSearchQuery(c.name)}} className="p-4 border-b font-bold active:bg-green-50 cursor-pointer">{c.name} ({c.phone})</div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-4 rounded-3xl border-2 border-slate-100"><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Liters</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none" placeholder="0.0" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} /></div>
                    <div className="bg-green-50 p-4 rounded-3xl border-2 border-green-100"><label className="text-[10px] font-black text-green-400 uppercase mb-1 block">Rate (₹)</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none text-green-700" placeholder={dairySettings.saleRate} value={milkForm.rate} onChange={e=>setMilkForm({...milkForm, rate: e.target.value})} /></div>
                  </div>
                  <div className="bg-slate-900 p-6 rounded-3xl text-white flex justify-between">
                     <div><p className="text-[10px] opacity-50 font-black uppercase">Grand Total</p><p className="text-3xl font-black text-green-400">₹{(Number(milkForm.liters || 0) * (Number(milkForm.rate) || dairySettings.saleRate)).toFixed(1)}</p></div>
                     <ShoppingCart className="opacity-20" size={40} />
                  </div>
                  <button onClick={()=>handleSave('sell')} className="w-full py-5 bg-green-600 text-white rounded-3xl font-black text-lg shadow-xl active:scale-95 transition-all uppercase tracking-widest">Generate Bill</button>
               </div>
            </div>
          )}

          {/* FARMERS LIST */}
          {activeTab === 'farmers' && (
            <div className="space-y-4">
               <div className="bg-white p-6 rounded-2xl border shadow-sm flex justify-between items-center">
                  <h2 className="font-black text-slate-800">FARMER LIST</h2>
                  <button onClick={()=>{
                    const n = prompt("Farmer Name:");
                    if(n) addDoc(collection(db, 'dairy_farmers'), { shopId: user.uid, name: n, balance: 0, totalMilk: 0 });
                  }} className="bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold shadow-lg">+ NEW FARMER</button>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                 {farmers.map(f => (
                   <div key={f.id} className="bg-white p-6 rounded-3xl border shadow-sm flex justify-between items-center">
                     <div><p className="font-black text-slate-800 text-lg uppercase">{f.name}</p><p className="text-[10px] text-slate-400 font-bold uppercase">Farmer Group</p></div>
                     <div className="text-right"><p className="text-[10px] font-black opacity-50 uppercase">Balance</p><p className="text-xl font-black text-red-500">₹{f.balance?.toFixed(0)}</p></div>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {/* CUSTOMERS LIST */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
               <div className="bg-white p-6 rounded-2xl border shadow-sm flex justify-between items-center">
                  <h2 className="font-black text-slate-800 uppercase">Customer List</h2>
                  <button onClick={()=>{
                    const n = prompt("Customer Name:"); const p = prompt("Phone:");
                    if(n) addDoc(collection(db, 'dairy_customers'), { shopId: user.uid, name: n, phone: p, balance: 0 });
                  }} className="bg-green-600 text-white px-6 py-2 rounded-xl text-xs font-bold shadow-lg">+ NEW CUSTOMER</button>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                 {customers.map(c => (
                   <div key={c.id} className="bg-white p-6 rounded-3xl border shadow-sm flex flex-col justify-between">
                     <div className="flex justify-between items-start">
                        <div><p className="font-black text-slate-800 text-lg uppercase">{c.name}</p><p className="text-[10px] text-slate-400 font-bold uppercase"><Phone size={10} className="inline"/> {c.phone}</p></div>
                        <button onClick={()=>{
                           const q = query(collection(db, 'dairy_sales'), where('personId', '==', c.id), orderBy('timestamp', 'desc'));
                           onSnapshot(q, (s) => setViewHistory({ name: c.name, records: s.docs.map(d => d.data()) }));
                        }} className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-blue-600 transition-all"><History size={18}/></button>
                     </div>
                     <div className="mt-4 pt-4 border-t flex justify-between">
                        <p className="text-[10px] font-black uppercase opacity-50">Dues Balance</p>
                        <p className="text-xl font-black text-orange-600">₹{c.balance?.toFixed(0)}</p>
                     </div>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-[40px] border shadow-2xl space-y-6">
              <h2 className="text-xl font-black border-b pb-4 flex items-center gap-2 uppercase tracking-tighter"><Settings className="text-blue-600"/> Dairy Branding & Rates</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                   <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Dairy Name</label><input type="text" value={dairySettings.name} onChange={e=>setDairySettings({...dairySettings, name: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" /></div>
                   <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Mobile No</label><input type="text" value={dairySettings.phone} onChange={e=>setDairySettings({...dairySettings, phone: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" /></div>
                   <div><label className="text-[10px] font-black text-slate-400 uppercase ml-1">Address</label><textarea value={dairySettings.address} onChange={e=>setDairySettings({...dairySettings, address: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl font-bold" /></div>
                </div>
                <div className="space-y-4">
                   <div className="bg-blue-50 p-4 rounded-3xl border-2 border-blue-100"><p className="text-[10px] font-black text-blue-400 uppercase">Purchase Fat Rate (₹)</p><input type="number" value={dairySettings.fatRate} onChange={e=>setDairySettings({...dairySettings, fatRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-3xl outline-none" /></div>
                   <div className="bg-green-50 p-4 rounded-3xl border-2 border-green-100"><p className="text-[10px] font-black text-green-400 uppercase">Sale Rate (₹/Ltr)</p><input type="number" value={dairySettings.saleRate} onChange={e=>setDairySettings({...dairySettings, saleRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-3xl outline-none text-green-700" /></div>
                </div>
              </div>
              <button onClick={async ()=>{
                await setDoc(doc(db, 'dairy_configs', user.uid), dairySettings);
                alert("Branding Updated!");
              }} className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black shadow-xl tracking-widest uppercase transition-all">Save Profile Settings</button>
              <button onClick={()=>signOut(auth)} className="w-full py-3 text-red-500 font-bold">Logout From Session</button>
            </div>
          )}

        </main>

        {/* MOBILE NAVIGATION */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 z-50 shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
          <MobBtn active={activeTab==='dashboard'} icon={<LayoutDashboard size={20}/>} label="Home" onClick={()=>setActiveTab('dashboard')} />
          <MobBtn active={activeTab==='buy'} icon={<Plus size={20}/>} label="Buy" onClick={()=>setActiveTab('buy')} />
          <MobBtn active={activeTab==='sell'} icon={<ShoppingCart size={20}/>} label="Sell" onClick={()=>setActiveTab('sell')} />
          <MobBtn active={activeTab==='customers'} icon={<Users size={20}/>} label="Users" onClick={()=>setActiveTab('customers')} />
          <MobBtn active={activeTab==='settings'} icon={<Settings size={20}/>} label="Setup" onClick={()=>setActiveTab('settings')} />
        </div>

        {/* HISTORY POPUP */}
        {viewHistory && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
             <div className="bg-white w-full max-w-lg rounded-[40px] shadow-2xl overflow-hidden">
                <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                   <div><p className="text-[10px] font-black uppercase opacity-50">Sales History</p><h3 className="text-xl font-black">{viewHistory.name}</h3></div>
                   <button onClick={()=>setViewHistory(null)} className="p-2 bg-white/10 rounded-full"><X/></button>
                </div>
                <div className="p-4 max-h-[60vh] overflow-y-auto space-y-3">
                   {viewHistory.records.map((r:any, i:number)=>(
                     <div key={i} className="flex justify-between p-4 bg-slate-50 rounded-2xl border">
                        <div><p className="font-bold text-xs">{r.date}</p><p className="text-[9px] font-bold text-slate-400 uppercase">{r.shift} Shift</p></div>
                        <div className="text-right"><p className="font-black text-slate-800 text-sm">{r.liters}L @ ₹{r.rate}</p><p className="font-bold text-[10px] text-green-600">Total: ₹{r.amount}</p></div>
                     </div>
                   ))}
                </div>
             </div>
          </div>
        )}

      </div>
    </div>
  );
}

// --- SMALL COMPONENTS ---
function NavBtn({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 border-l-4 transition-all ${active ? 'bg-blue-600/10 border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:bg-slate-800'}`}>
      <span className={active ? 'text-blue-500 scale-110' : ''}>{icon}</span>
      {open && <span className="font-black text-[10px] uppercase tracking-widest">{label}</span>}
    </button>
  );
}

function MobBtn({ icon, label, active, onClick }: any) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center flex-1 transition-all ${active ? 'text-blue-600 scale-110' : 'text-slate-400'}`}>
      {icon} <span className="text-[9px] font-black uppercase mt-1 leading-none">{label}</span>
    </button>
  );
}

function Stat({ label, val, color }: any) {
  const colors: any = { blue: 'text-blue-600 bg-blue-50', green: 'text-green-600 bg-green-50', indigo: 'text-indigo-600 bg-indigo-50', orange: 'text-orange-600 bg-orange-50' };
  return (
    <div className={`p-4 rounded-3xl border border-l-4 shadow-sm ${colors[color]}`}>
       <p className="text-[9px] font-black uppercase opacity-60 leading-none mb-1">{label}</p>
       <p className="text-sm md:text-lg font-black">{val}</p>
    </div>
  );
}
