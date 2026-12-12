'use client';
import React, { useState, useEffect } from 'react';
import { 
  Droplets, Users, LayoutDashboard, Receipt, Wallet, 
  Settings, Menu, X, Plus, Search, Trash2, Calendar, 
  Sun, Moon, LogIn, Save, UserPlus, TrendingUp, ShoppingCart, History, Phone, Printer, MapPin
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch, serverTimestamp, orderBy } from 'firebase/firestore';

export default function MilkDairySaaS() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Auth & Settings States
  const [dairySettings, setDairySettings] = useState<any>({ 
    name: 'Apni Dairy', 
    address: 'Main Market, City', 
    phone: '9876543210',
    fatRate: 6.5, 
    saleRate: 50,
    upiId: '' 
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');

  // Data States
  const [farmers, setFarmers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [salesRecords, setSalesRecords] = useState<any[]>([]);
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', rate: '' });
  const [selectedPerson, setSelectedPerson] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Auth & Data Load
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
        onSnapshot(query(collection(db, 'dairy_sales'), where('shopId', '==', uid), where('date', '==', today), orderBy('timestamp', 'desc')), (s) => setSalesRecords(s.docs.map(d => ({ id: d.id, ...d.data() }))));
      }
    });
    return () => unsub();
  }, []);

  // 2. Bill Printing Logic (Supports Thermal Printer 80mm/58mm)
  const printBill = (record: any) => {
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    if (!printWindow) return alert("Popup blocker को off करें!");

    const htmlContent = `
      <html>
        <head>
          <style>
            @page { margin: 0; }
            body { font-family: 'Courier New', Courier, monospace; padding: 10px; width: 75mm; font-size: 12px; }
            .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 5px; margin-bottom: 5px; }
            .dairy-name { font-size: 16px; font-weight: bold; text-transform: uppercase; }
            .info { font-size: 10px; margin-bottom: 5px; }
            .row { display: flex; justify-content: space-between; margin: 3px 0; }
            .total { font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 5px; margin-top: 5px; }
            .footer { text-align: center; margin-top: 15px; font-size: 10px; border-top: 1px dashed #000; padding-top: 5px; }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="header">
            <div class="dairy-name">${dairySettings.name}</div>
            <div class="info">${dairySettings.address}</div>
            <div class="info">Mob: ${dairySettings.phone}</div>
          </div>
          <div class="info">
            Date: ${record.date} | Shift: ${record.shift}<br>
            Cust: ${record.personName}
          </div>
          <div style="border-bottom: 1px dashed #000; margin: 5px 0;"></div>
          <div class="row"><span>Milk Quantity:</span> <span>${record.liters} Ltr</span></div>
          ${record.fat ? `<div class="row"><span>Milk Fat:</span> <span>${record.fat}%</span></div>` : ''}
          <div class="row"><span>Milk Rate:</span> <span>₹${record.rate}</span></div>
          <div class="row total"><span>GRAND TOTAL:</span> <span>₹${record.amount}</span></div>
          <div class="footer">
            SADAR DHANYAWAD! VISIT AGAIN.<br>
            Powered by Milk-SaaS
          </div>
        </body>
      </html>
    `;
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleTransaction = async (type: 'purchase' | 'sale') => {
    if (!selectedPerson || !milkForm.liters) return alert("डेटा भरें!");
    const rate = type === 'purchase' ? (parseFloat(milkForm.fat) * dairySettings.fatRate) : (parseFloat(milkForm.rate) || dairySettings.saleRate);
    const amount = rate * parseFloat(milkForm.liters);
    const newRecord = {
      shopId: user.uid, personId: selectedPerson.id, personName: selectedPerson.name,
      date: new Date().toISOString().split('T')[0], shift, liters: Number(milkForm.liters),
      fat: type === 'purchase' ? Number(milkForm.fat) : 0, rate: Number(rate.toFixed(2)),
      amount: Number(amount.toFixed(2)), timestamp: serverTimestamp()
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(collection(db, type === 'purchase' ? 'dairy_records' : 'dairy_sales')), newRecord);
      const userRef = doc(db, type === 'purchase' ? 'dairy_farmers' : 'dairy_customers', selectedPerson.id);
      batch.update(userRef, { balance: (selectedPerson.balance || 0) + amount });
      await batch.commit();
      alert("सेव हो गया!");
      if (confirm("क्या आप बिल प्रिंट करना चाहते हैं?")) printBill(newRecord);
      setMilkForm({ liters: '', fat: '', rate: '' }); setSelectedPerson(null); setSearchQuery('');
    } catch (e) { alert("Error!"); }
  };

  if (loading) return <div className="h-screen flex items-center justify-center font-bold text-blue-600">Loading SaaS...</div>;

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 font-sans overflow-hidden">
      
      {/* SIDEBAR */}
      <div className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-[#0f172a] text-white flex-col transition-all duration-300`}>
        <div className="p-4 flex items-center gap-3 h-16 border-b border-slate-700">
           <Droplets className="text-blue-400" />
           {isSidebarOpen && <span className="font-black text-xl tracking-tighter uppercase">{dairySettings.name.substring(0,10)}</span>}
        </div>
        <nav className="flex-1 py-4">
          <NavBtn active={activeTab==='dashboard'} icon={<LayoutDashboard/>} label="Dashboard" onClick={()=>setActiveTab('dashboard')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='sales'} icon={<ShoppingCart/>} label="Milk Sale" onClick={()=>setActiveTab('sales')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='customers'} icon={<Users/>} label="Customers" onClick={()=>setActiveTab('customers')} open={isSidebarOpen} />
          <NavBtn active={activeTab==='settings'} icon={<Settings/>} label="Settings" onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
        </nav>
      </div>

      {/* MAIN */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm z-10">
           <div className="flex items-center gap-2">
             <button onClick={()=>setIsSidebarOpen(!isSidebarOpen)} className="hidden md:block p-2 hover:bg-slate-100 rounded-lg"><Menu size={20}/></button>
             <h2 className="font-black text-slate-800 uppercase tracking-widest text-sm">{activeTab}</h2>
           </div>
           <div className="flex bg-slate-100 p-1 rounded-xl">
             <button onClick={()=>setShift('Morning')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black ${shift==='Morning'?'bg-white text-orange-500 shadow-sm':''}`}><Sun size={14} className="inline mr-1"/> AM</button>
             <button onClick={()=>setShift('Evening')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black ${shift==='Evening'?'bg-white text-blue-600 shadow-sm':''}`}><Moon size={14} className="inline mr-1"/> PM</button>
           </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          
          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Stat label="Total Sold Today" val={`${salesRecords.reduce((a,b)=>a+b.liters,0).toFixed(1)} L`} color="blue" />
                  <Stat label="Total Collection" val={`₹${salesRecords.reduce((a,b)=>a+b.amount,0).toFixed(0)}`} color="green" />
                  <Stat label="Total Customers" val={customers.length} color="indigo" />
                  <Stat label="Dairy Name" val={dairySettings.name} color="orange" />
               </div>
               <div className="bg-white rounded-3xl border shadow-sm p-4 md:p-6">
                  <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2 text-sm"><History size={16}/> TODAY'S BILLS</h3>
                  <div className="space-y-3">
                    {salesRecords.map(s => (
                      <div key={s.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-2xl border border-slate-100 hover:border-blue-300 transition-all">
                        <div><p className="font-bold text-xs uppercase">{s.personName}</p><p className="text-[9px] font-black text-slate-400">SHIFT: {s.shift} | RATE: ₹{s.rate}</p></div>
                        <div className="flex items-center gap-4">
                          <div className="text-right"><p className="font-black text-blue-600 text-sm">{s.liters} L</p><p className="font-bold text-[10px] text-green-600">₹{s.amount}</p></div>
                          <button onClick={()=>printBill(s)} className="p-2 bg-white rounded-xl border text-slate-400 hover:text-blue-600"><Printer size={16}/></button>
                        </div>
                      </div>
                    ))}
                  </div>
               </div>
            </div>
          )}

          {/* TAB: MILK SALES */}
          {activeTab === 'sales' && (
            <div className="max-w-xl mx-auto bg-white p-6 md:p-10 rounded-[40px] shadow-2xl border border-blue-50">
               <div className="flex items-center gap-4 mb-8">
                  <div className="bg-green-600 p-3 rounded-2xl text-white shadow-lg"><ShoppingCart/></div>
                  <div><h1 className="text-2xl font-black text-slate-800 tracking-tight">Milk Sale</h1><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{shift} Shift Bill Entry</p></div>
               </div>
               <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">Search Customer</label>
                    <input type="text" placeholder="नाम या मोबाइल नंबर डालें..." className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold outline-none focus:border-green-500" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                    {searchQuery && !selectedPerson && (
                      <div className="bg-white border-2 border-slate-100 shadow-2xl rounded-2xl max-h-40 overflow-y-auto mt-1">
                        {customers.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.phone.includes(searchQuery)).map(c => (
                          <div key={c.id} onClick={()=>{setSelectedPerson(c); setSearchQuery(c.name)}} className="p-4 border-b font-bold active:bg-green-50 cursor-pointer">{c.name} ({c.phone})</div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-4 rounded-3xl border-2 border-slate-100"><label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Liters</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none" placeholder="0.0" value={milkForm.liters} onChange={e=>setMilkForm({...milkForm, liters: e.target.value})} /></div>
                    <div className="bg-green-50 p-4 rounded-3xl border-2 border-green-100"><label className="text-[9px] font-black text-green-400 uppercase mb-1 block">Rate (₹)</label><input type="number" className="w-full bg-transparent font-black text-3xl outline-none text-green-700" placeholder={dairySettings.saleRate} value={milkForm.rate} onChange={e=>setMilkForm({...milkForm, rate: e.target.value})} /></div>
                  </div>
                  <div className="bg-slate-900 p-6 rounded-3xl text-white flex justify-between items-center shadow-xl">
                      <div><p className="text-[10px] font-black uppercase opacity-50">Grand Total</p><p className="text-4xl font-black">₹{(Number(milkForm.liters || 0) * (Number(milkForm.rate) || dairySettings.saleRate)).toFixed(1)}</p></div>
                      <div className="text-right opacity-30"><ShoppingCart size={40}/></div>
                  </div>
                  <button onClick={()=>handleTransaction('sale')} className="w-full py-5 bg-blue-600 text-white rounded-[24px] font-black text-xl uppercase shadow-xl hover:bg-blue-700 active:scale-95 transition-all">GENERATE BILL</button>
               </div>
            </div>
          )}

          {/* TAB: SETTINGS (Dairy Branding) */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl mx-auto space-y-6 pb-20">
              <div className="bg-white p-8 rounded-[40px] border shadow-lg space-y-6">
                <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2 border-b pb-4"><Settings className="text-blue-600"/> Dairy Setup</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Dairy Name (बिल पर दिखेगा)</label><input type="text" value={dairySettings.name} onChange={e=>setDairySettings({...dairySettings, name: e.target.value})} className="w-full p-4 border-2 border-slate-100 rounded-2xl font-bold focus:border-blue-500 outline-none" /></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Mobile Number</label><input type="text" value={dairySettings.phone} onChange={e=>setDairySettings({...dairySettings, phone: e.target.value})} className="w-full p-4 border-2 border-slate-100 rounded-2xl font-bold focus:border-blue-500 outline-none" /></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Address (शहर / इलाका)</label><textarea value={dairySettings.address} onChange={e=>setDairySettings({...dairySettings, address: e.target.value})} className="w-full p-4 border-2 border-slate-100 rounded-2xl font-bold focus:border-blue-500 outline-none" /></div>
                  </div>
                  <div className="space-y-4">
                    <div className="bg-blue-50 p-6 rounded-3xl border-2 border-blue-100">
                      <p className="text-[10px] font-black text-blue-400 uppercase mb-2">Default Sale Rate (₹)</p>
                      <input type="number" value={dairySettings.saleRate} onChange={e=>setDairySettings({...dairySettings, saleRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-4xl text-blue-700 outline-none" />
                      <p className="text-[9px] text-blue-400 mt-2 font-bold italic">दूध बेचते समय यह रेट अपने आप आएगा।</p>
                    </div>
                    <div className="bg-slate-50 p-6 rounded-3xl border-2 border-slate-200">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Purchase Fat Rate (₹)</p>
                      <input type="number" value={dairySettings.fatRate} onChange={e=>setDairySettings({...dairySettings, fatRate: Number(e.target.value)})} className="w-full bg-transparent font-black text-4xl text-slate-800 outline-none" />
                    </div>
                  </div>
                </div>
                <button onClick={async ()=>{
                  await setDoc(doc(db, 'dairy_configs', user.uid), dairySettings);
                  alert("Dairy Branding Updated Successfully!");
                }} className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black uppercase tracking-widest shadow-xl">SAVE DAIRY PROFILE</button>
              </div>
              <button onClick={()=>signOut(auth)} className="w-full py-4 text-red-500 font-bold border-2 border-red-100 rounded-2xl bg-red-50">LOGOUT FROM ACCOUNT</button>
            </div>
          )}

        </main>

        {/* MOBILE NAV */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around p-3 z-50 shadow-[0_-4px_15px_rgba(0,0,0,0.1)]">
          <MobTab active={activeTab==='dashboard'} icon={<LayoutDashboard size={22}/>} label="Home" onClick={()=>setActiveTab('dashboard')} />
          <MobTab active={activeTab==='sales'} icon={<ShoppingCart size={22}/>} label="Sale" onClick={()=>setActiveTab('sales')} />
          <MobTab active={activeTab==='customers'} icon={<Users size={22}/>} label="Cust" onClick={()=>setActiveTab('customers')} />
          <MobTab active={activeTab==='settings'} icon={<Settings size={22}/>} label="Setup" onClick={()=>setActiveTab('settings')} />
        </div>

      </div>
    </div>
  );
}

// --- SUB COMPONENTS ---
function NavBtn({ icon, label, active, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 border-l-4 transition-all ${active ? 'bg-blue-600/10 border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:bg-slate-800'}`}>
      <span className={active ? 'scale-110 text-blue-500' : ''}>{icon}</span>
      {open && <span className="font-black text-[10px] uppercase tracking-widest">{label}</span>}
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
    <div className={`p-4 rounded-2xl border shadow-sm ${colors[color]} border-l-4`}>
       <p className="text-[9px] font-black uppercase opacity-60 mb-1">{label}</p>
       <p className="text-sm md:text-lg font-black">{val}</p>
    </div>
  );
}
