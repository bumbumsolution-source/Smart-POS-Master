'use client';
import React, { useState, useEffect } from 'react';
import {
  Droplets, Users, LayoutDashboard, Wallet, Settings, Menu, X, Plus,
  Search, Trash2, Calendar, Sun, Moon, LogIn, Save, UserPlus,
  ShoppingCart, History, Phone, Printer, MapPin, ChevronRight, ArrowDownLeft,
  ArrowUpRight, Edit3, CheckCircle2, AlertCircle, Download, QrCode,
  IndianRupee, Share2, ShieldAlert, ArrowLeft, BarChart3, Truck, Check,
  Ban, RotateCcw, Package, Receipt, TrendingUp
} from 'lucide-react';

const toTitleCase = (str: string) => str.replace(/(?:^|\s)\S/g, (c) => c.toUpperCase());

const formatDate = (d: string) => {
  if (!d) return '';
  const parts = d.split('-');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : d;
};
// --- FIREBASE ---
import { auth, db } from '@/lib/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';

export default function MilkDairySaaS() {
  // --- AUTH STATES ---
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  // --- UI STATES ---
 const [activeTab, setActiveTab] = useState<'dashboard' | 'route' | 'udhar' | 'galla' | 'products' | 'farmers' | 'customers' | 'reports' | 'settings'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [shift, setShift] = useState<'Morning' | 'Evening'>(new Date().getHours() < 14 ? 'Morning' : 'Evening');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // --- MODAL STATES ---
  const [modal, setModal] = useState<
    null | 'buy' | 'sell' | 'product_sell' | 'add_product' | 'edit_tx' | 'add_expense' | 'add_farmer' | 'add_customer' | 'edit_person' | 'profile' | 'payment' | 'udhar_add' | 'confirm_delete' | 'confirm_deliver_all'
  >(null);
  const [returnToProfile, setReturnToProfile] = useState(false);

  // --- DAIRY CONFIG & DATA ---
  const [dairySettings, setDairySettings] = useState<any>({
    name: 'My Digital Dairy',
    phone: '',
    address: '',
    upiId: '',
    fatRate: 6.5,
    saleRate: 55,
    paperSize: '80mm',
    validUpto: null
  });

  const [farmers, setFarmers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [allPurchases, setAllPurchases] = useState<any[]>([]);
  const [allSales, setAllSales] = useState<any[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);
  const [allUdhar, setAllUdhar] = useState<any[]>([]);
  const [routeSkips, setRouteSkips] = useState<any[]>([]);
  const [udharSubTab, setUdharSubTab] = useState<'customers' | 'farmers'>('customers');
  const [udharSearch, setUdharSearch] = useState('');
  const [udharOnlyDue, setUdharOnlyDue] = useState(true);
  const [udharForm, setUdharForm] = useState({ amount: '', note: '' });

  // --- PRODUCTS, CART, TODAY FEED & EDIT TX STATES ---
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [productForm, setProductForm] = useState({ id: '', name: '', unit: 'Kg', price: '', stock: '' });
  const [productCart, setProductCart] = useState<any[]>([]);
  const [productPayStatus, setProductPayStatus] = useState<'paid' | 'udhar'>('paid');
  const [productPayMode, setProductPayMode] = useState<'Cash' | 'UPI'>('Cash');
  const [walkinInfo, setWalkinInfo] = useState({ name: '', phone: '' });
  const [todayTxFilter, setTodayTxFilter] = useState<'all' | 'paid' | 'udhar' | 'buy' | 'expense'>('all');
  const [editTx, setEditTx] = useState<any>(null);
  const [editTxForm, setEditTxForm] = useState({
    personId: '', personName: '', personPhone: '', liters: '', rate: '', amount: '',
    note: '', paymentStatus: 'paid' as 'paid' | 'udhar', paymentMode: 'Cash'
  });

  // --- EXPENSES & GALLA CLOSING STATES ---
  const [allExpenses, setAllExpenses] = useState<any[]>([]);
  const [gallaDate, setGallaDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [expenseForm, setExpenseForm] = useState({
    title: '', category: 'Petrol / Transport', amount: '', mode: 'Cash', note: ''
  });

  // --- ROUTE & SEARCH & FILTER STATES ---
 const todayStr = new Date().toLocaleDateString('en-CA');
  const [routeDate, setRouteDate] = useState(todayStr);
  const [routeFilter, setRouteFilter] = useState<'all' | 'pending' | 'delivered' | 'absent'>('all');
  const [showAllInRoute, setShowAllInRoute] = useState(false);
  const [routeSearch, setRouteSearch] = useState('');
  const [isProcessingRoute, setIsProcessingRoute] = useState(false);

  const [listSearch, setListSearch] = useState('');
  const [reportFilter, setReportFilter] = useState<'today' | 'yesterday' | 'month' | 'custom'>('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // --- FORM STATES ---
  const [selectedPerson, setSelectedPerson] = useState<any>(null);
  const [personSearch, setPersonSearch] = useState('');
  const [milkForm, setMilkForm] = useState({ liters: '', fat: '', snf: '', rate: '', note: '' });
  const [personForm, setPersonForm] = useState({
    name: '', code: '', phone: '', address: '', customRate: '',
    routeOrder: '', morningQty: '', eveningQty: ''
  });
  const [paymentForm, setPaymentForm] = useState({ amount: '', mode: 'Cash', note: '' });

  // --- PROFILE & DELETE STATES ---
  const [profilePerson, setProfilePerson] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  // ==========================================
  // 1. FIREBASE REAL-TIME SYNC (Isolated Dairy Collections)
  // ==========================================
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);

      if (u) {
        const uid = u.uid;
        const u1 = onSnapshot(doc(db, 'dairy_configs', uid), (s) => {
          if (s.exists()) setDairySettings((prev: any) => ({ ...prev, ...s.data() }));
        });
        const u2 = onSnapshot(query(collection(db, 'dairy_farmers'), where('shopId', '==', uid)), (s) =>
          setFarmers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
        const u3 = onSnapshot(query(collection(db, 'dairy_customers'), where('shopId', '==', uid)), (s) =>
          setCustomers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
        const u4 = onSnapshot(query(collection(db, 'dairy_records'), where('shopId', '==', uid)), (s) =>
          setAllPurchases(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
        const u5 = onSnapshot(query(collection(db, 'dairy_sales'), where('shopId', '==', uid)), (s) =>
          setAllSales(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
        const u6 = onSnapshot(query(collection(db, 'dairy_payments'), where('shopId', '==', uid)), (s) =>
          setAllPayments(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
       const u7 = onSnapshot(query(collection(db, 'dairy_route_skips'), where('shopId', '==', uid)), (s) =>
          setRouteSkips(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
       const u8 = onSnapshot(query(collection(db, 'dairy_udhar'), where('shopId', '==', uid)), (s) =>
          setAllUdhar(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
       const u9 = onSnapshot(query(collection(db, 'dairy_products'), where('shopId', '==', uid)), (s) =>
          setAllProducts(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );
        const u10 = onSnapshot(query(collection(db, 'dairy_expenses'), where('shopId', '==', uid)), (s) =>
          setAllExpenses(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        );

        return () => { u1(); u2(); u3(); u4(); u5(); u6(); u7(); u8(); u9(); u10(); };
      } else {
        setFarmers([]); setCustomers([]); setAllPurchases([]); setAllSales([]); setAllPayments([]); setAllUdhar([]); setAllProducts([]); setAllExpenses([]); setRouteSkips([]);
      }
    });
    return () => unsubAuth();
  }, []);

  // Keep profilePerson synced with live balance updates
  useEffect(() => {
    if (!profilePerson) return;
    const list = profilePerson.type === 'farmer' ? farmers : customers;
    const updated = list.find((p) => p.id === profilePerson.id);
    if (updated) setProfilePerson({ ...updated, type: profilePerson.type });
  }, [farmers, customers]);

  // ==========================================
  // 2. AUTHENTICATION HANDLER
  // ==========================================
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        showToast('सफलतापूर्वक लॉगिन हो गया!');
      } else if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        const trialEnd = new Date();
        trialEnd.setMonth(trialEnd.getMonth() + 2);
       await setDoc(doc(db, 'dairy_configs', cred.user.uid), {
          shopId: cred.user.uid,
          ownerEmail: cred.user.email || authEmail,
          name: 'My New Dairy',
          phone: '',
          address: '',
          upiId: '',
          fatRate: 6.5,
          saleRate: 55,
          paperSize: '80mm',
          validUpto: trialEnd.toISOString()
        });
        showToast('बधाई हो! आपकी डेयरी रजिस्टर हो गई (2 महीने का Free Trial)।');
      } else {
        await sendPasswordResetEmail(auth, authEmail);
        showToast('पासवर्ड रीसेट लिंक आपके ईमेल पर भेज दिया गया है।');
        setAuthMode('login');
      }
    } catch (err: any) {
      showToast(err.message || 'Authentication failed', 'error');
    }
  };

  // ==========================================
  // 3. FARMER & CUSTOMER CRUD HANDLERS
  // ==========================================
  const openAddPersonModal = (type: 'farmer' | 'customer') => {
    setReturnToProfile(false);
    setPersonForm({
      name: '', code: '', phone: '', address: '', customRate: '',
      routeOrder: type === 'customer' ? String(customers.length + 1) : '',
      morningQty: '', eveningQty: ''
    });
    setModal(type === 'farmer' ? 'add_farmer' : 'add_customer');
  };

  const openEditPersonModal = (person: any, type: 'farmer' | 'customer', fromProfile: boolean) => {
    setProfilePerson({ ...person, type });
    setReturnToProfile(fromProfile);
    setPersonForm({
      name: person.name || '',
      code: person.code || '',
      phone: person.phone || '',
      address: person.address || '',
      customRate: person.customRate ? String(person.customRate) : '',
      routeOrder: person.routeOrder !== undefined && person.routeOrder !== null ? String(person.routeOrder) : '',
      morningQty: person.morningQty ? String(person.morningQty) : '',
      eveningQty: person.eveningQty ? String(person.eveningQty) : ''
    });
    setModal('edit_person');
  };

  const handleSaveNewPerson = async (e: React.FormEvent, type: 'farmer' | 'customer') => {
    e.preventDefault();
    if (!user || !personForm.name.trim()) return showToast('कृपया नाम दर्ज करें!', 'error');

    try {
      const colName = type === 'farmer' ? 'dairy_farmers' : 'dairy_customers';
      const payload: any = {
        shopId: user.uid,
        name: personForm.name.trim(),
        code: personForm.code.trim() || String(Math.floor(100 + Math.random() * 900)),
        phone: personForm.phone.trim(),
        address: personForm.address.trim(),
        customRate: Number(personForm.customRate) || 0,
        balance: 0,
        totalMilk: 0,
        createdAtMs: Date.now()
      };
      if (type === 'customer') {
        payload.routeOrder = Number(personForm.routeOrder) || customers.length + 1;
        payload.morningQty = Number(personForm.morningQty) || 0;
        payload.eveningQty = Number(personForm.eveningQty) || 0;
      }
      await addDoc(collection(db, colName), payload);
      showToast(type === 'farmer' ? 'नया किसान जुड़ गया!' : 'नया ग्राहक जुड़ गया!');
      setModal(null);
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  const handleUpdatePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profilePerson || !personForm.name.trim()) return showToast('नाम खाली नहीं हो सकता!', 'error');
    try {
      const colName = profilePerson.type === 'farmer' ? 'dairy_farmers' : 'dairy_customers';
      const payload: any = {
        name: personForm.name.trim(),
        code: personForm.code.trim(),
        phone: personForm.phone.trim(),
        address: personForm.address.trim(),
        customRate: Number(personForm.customRate) || 0
      };
      if (profilePerson.type === 'customer') {
        payload.routeOrder = Number(personForm.routeOrder) || 999;
        payload.morningQty = Number(personForm.morningQty) || 0;
        payload.eveningQty = Number(personForm.eveningQty) || 0;
      }
      await updateDoc(doc(db, colName, profilePerson.id), payload);
      showToast('प्रोफाइल अपडेट हो गई!');
      setModal(returnToProfile ? 'profile' : null);
    } catch (err: any) {
      showToast('Update failed: ' + err.message, 'error');
    }
  };

  // ==========================================
  // 4. MILK ENTRY (BUY / SELL) & PAYMENT HANDLERS
  // ==========================================
  const openMilkModal = (type: 'buy' | 'sell', preselected: any = null, fromProfile = false, customDate?: string) => {
    setReturnToProfile(fromProfile);
    setSelectedPerson(preselected);
    setPersonSearch(preselected ? preselected.name : '');
    const defaultQty = type === 'sell' && preselected
      ? (shift === 'Morning' ? preselected.morningQty : preselected.eveningQty)
      : '';
    setMilkForm({
      liters: defaultQty ? String(defaultQty) : '',
      fat: '',
      snf: '',
      rate: type === 'sell' ? String(preselected?.customRate || dairySettings.saleRate || 55) : '',
      note: customDate ? customDate : ''
    });
    setModal(type);
  };

  const handleSaveMilkEntry = async (type: 'buy' | 'sell', shouldPrint: boolean) => {
    if (!user) return;
    if (!selectedPerson) return showToast(type === 'buy' ? 'कृपया किसान चुनें!' : 'कृपया ग्राहक चुनें!', 'error');
    const liters = parseFloat(milkForm.liters);
    if (!liters || liters <= 0) return showToast('सही दूध की मात्रा (Liters) डालें!', 'error');

    let rate = 0;
    let fat = 0;
    if (type === 'buy') {
      fat = parseFloat(milkForm.fat);
      if (!fat || fat <= 0) return showToast('कृपया Fat % दर्ज करें!', 'error');
      rate = fat * (Number(dairySettings.fatRate) || 6.5);
    } else {
      rate = parseFloat(milkForm.rate) || Number(dairySettings.saleRate) || 55;
    }

    const amount = Number((liters * rate).toFixed(2));
    const entryDate = activeTab === 'route' && type === 'sell' ? routeDate : todayStr;

    const recordData: any = {
      shopId: user.uid,
      personId: selectedPerson.id,
      personName: selectedPerson.name,
      personPhone: selectedPerson.phone || '',
      date: entryDate,
      shift,
      liters,
      fat,
      snf: Number(milkForm.snf) || 0,
      rate: Number(rate.toFixed(2)),
      amount,
      note: type === 'buy' ? milkForm.note.trim() : '',
      entryType: type === 'buy' ? 'Purchase' : 'Sale',
      createdAtMs: Date.now(),
      timestamp: serverTimestamp()
    };

    try {
      const batch = writeBatch(db);
      const colName = type === 'buy' ? 'dairy_records' : 'dairy_sales';
      batch.set(doc(collection(db, colName)), recordData);

      const userCol = type === 'buy' ? 'dairy_farmers' : 'dairy_customers';
      batch.update(doc(db, userCol, selectedPerson.id), {
        balance: Number(((selectedPerson.balance || 0) + amount).toFixed(2)),
        totalMilk: Number(((selectedPerson.totalMilk || 0) + liters).toFixed(2))
      });

      // If marked absent earlier for this shift, clear the skip doc
      if (type === 'sell') {
        const skipDocId = `${user.uid}_${entryDate}_${shift}_${selectedPerson.id}`;
        batch.delete(doc(db, 'dairy_route_skips', skipDocId));
      }

      await batch.commit();
      showToast(type === 'buy' ? 'दूध खरीद एंट्री सेव हो गई!' : 'दूध बिक्री एंट्री सेव हो गई!');
      if (shouldPrint) printReceipt(recordData, type === 'buy' ? 'Purchase' : 'Sale');

      setModal(returnToProfile && profilePerson ? 'profile' : null);
      setSelectedPerson(null);
      setPersonSearch('');
    } catch (err: any) {
      showToast('Save failed: ' + err.message, 'error');
    }
  };

  // ==========================================
  // 5. DAILY ROUTE DELIVERY ONE-TAP HANDLERS
  // ==========================================
  const handleQuickDeliver = async (customer: any, customLiters?: number) => {
    if (!user || isProcessingRoute) return;
    const fixedQty = shift === 'Morning' ? Number(customer.morningQty || 0) : Number(customer.eveningQty || 0);
    const liters = customLiters !== undefined ? customLiters : fixedQty;
    if (!liters || liters <= 0) {
      return openMilkModal('sell', customer, false);
    }

    const rate = Number(customer.customRate) || Number(dairySettings.saleRate) || 55;
    const amount = Number((liters * rate).toFixed(2));
    const skipDocId = `${user.uid}_${routeDate}_${shift}_${customer.id}`;

    const recordData = {
      shopId: user.uid,
      personId: customer.id,
      personName: customer.name,
      personPhone: customer.phone || '',
      date: routeDate,
      shift,
      liters,
      fat: 0,
      snf: 0,
      rate: Number(rate.toFixed(2)),
      amount,
      note: 'Route Delivery',
      entryType: 'Sale',
      createdAtMs: Date.now(),
      timestamp: serverTimestamp()
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(collection(db, 'dairy_sales')), recordData);
      batch.update(doc(db, 'dairy_customers', customer.id), {
        balance: Number(((customer.balance || 0) + amount).toFixed(2)),
        totalMilk: Number(((customer.totalMilk || 0) + liters).toFixed(2))
      });
      batch.delete(doc(db, 'dairy_route_skips', skipDocId));
      await batch.commit();
      showToast(`${customer.name}: ${liters}L Delivered (₹${amount})`);
    } catch (err: any) {
      showToast('Delivery save failed: ' + err.message, 'error');
    }
  };

  const handleMarkAbsent = async (customer: any) => {
    if (!user) return;
    const skipDocId = `${user.uid}_${routeDate}_${shift}_${customer.id}`;
    try {
      await setDoc(doc(db, 'dairy_route_skips', skipDocId), {
        shopId: user.uid,
        personId: customer.id,
        personName: customer.name,
        date: routeDate,
        shift,
        createdAtMs: Date.now()
      });
      showToast(`${customer.name} को नागा (Absent) मार्क किया गया।`);
    } catch (err: any) {
      showToast('Failed: ' + err.message, 'error');
    }
  };

  const handleUndoAbsent = async (customer: any) => {
    if (!user) return;
    const skipDocId = `${user.uid}_${routeDate}_${shift}_${customer.id}`;
    try {
      await deleteDoc(doc(db, 'dairy_route_skips', skipDocId));
      showToast(`${customer.name} वापस Pending लिस्ट में आ गए।`);
    } catch (err: any) {
      showToast('Undo failed: ' + err.message, 'error');
    }
  };

  const handleUndoRouteDelivery = async (customer: any, saleRecord: any) => {
    if (!user || !saleRecord) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'dairy_sales', saleRecord.id));
      batch.update(doc(db, 'dairy_customers', customer.id), {
        balance: Number(((customer.balance || 0) - (saleRecord.amount || 0)).toFixed(2)),
        totalMilk: Math.max(0, Number(((customer.totalMilk || 0) - (saleRecord.liters || 0)).toFixed(2)))
      });
      await batch.commit();
      showToast(`${customer.name} की डिलीवरी Undo कर दी गई!`);
    } catch (err: any) {
      showToast('Undo failed: ' + err.message, 'error');
    }
  };

  const handleDeliverAllPending = async () => {
    if (!user || isProcessingRoute) return;
    setIsProcessingRoute(true);
    try {
      const pendingCustomers = routeCustomers.filter((c) => {
        const fixedQty = shift === 'Morning' ? Number(c.morningQty || 0) : Number(c.eveningQty || 0);
        const isDelivered = allSales.some((s) => s.personId === c.id && s.date === routeDate && s.shift === shift);
        const isSkipped = routeSkips.some((k) => k.personId === c.id && k.date === routeDate && k.shift === shift);
        return fixedQty > 0 && !isDelivered && !isSkipped;
      });

      if (pendingCustomers.length === 0) {
        setModal(null);
        setIsProcessingRoute(false);
        return showToast('कोई Pending नियमित ग्राहक बाकी नहीं है!', 'error');
      }

      // Firestore batch supports up to 500 ops (2 ops per customer -> chunk by 200)
      for (let i = 0; i < pendingCustomers.length; i += 200) {
        const chunk = pendingCustomers.slice(i, i + 200);
        const batch = writeBatch(db);
        chunk.forEach((c) => {
          const liters = shift === 'Morning' ? Number(c.morningQty || 0) : Number(c.eveningQty || 0);
          const rate = Number(c.customRate) || Number(dairySettings.saleRate) || 55;
          const amount = Number((liters * rate).toFixed(2));
          batch.set(doc(collection(db, 'dairy_sales')), {
            shopId: user.uid,
            personId: c.id,
            personName: c.name,
            personPhone: c.phone || '',
            date: routeDate,
            shift,
            liters,
            fat: 0,
            snf: 0,
            rate: Number(rate.toFixed(2)),
            amount,
            note: 'Bulk Route Delivery',
            entryType: 'Sale',
            createdAtMs: Date.now(),
            timestamp: serverTimestamp()
          });
          batch.update(doc(db, 'dairy_customers', c.id), {
            balance: Number(((c.balance || 0) + amount).toFixed(2)),
            totalMilk: Number(((c.totalMilk || 0) + liters).toFixed(2))
          });
        });
        await batch.commit();
      }

      showToast(`${pendingCustomers.length} ग्राहकों की डिलीवरी एक साथ सेव हो गई!`);
      setModal(null);
    } catch (err: any) {
      showToast('Bulk save failed: ' + err.message, 'error');
    } finally {
      setIsProcessingRoute(false);
    }
  };

  // ==========================================
  // 6. PAYMENTS & DELETE HANDLERS
  // ==========================================
  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profilePerson) return;
    const amt = parseFloat(paymentForm.amount);
    if (!amt || amt <= 0) return showToast('सही राशि दर्ज करें!', 'error');

    const payData = {
      shopId: user.uid,
      personId: profilePerson.id,
      personName: profilePerson.name,
      personType: profilePerson.type,
      date: todayStr,
      amount: Number(amt.toFixed(2)),
      mode: paymentForm.mode,
      note: paymentForm.note.trim(),
      entryType: 'Payment',
      createdAtMs: Date.now(),
      timestamp: serverTimestamp()
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(collection(db, 'dairy_payments')), payData);

      const userCol = profilePerson.type === 'farmer' ? 'dairy_farmers' : 'dairy_customers';
      const newBalance = Number(((profilePerson.balance || 0) - amt).toFixed(2));
      batch.update(doc(db, userCol, profilePerson.id), { balance: newBalance });

      await batch.commit();
      showToast(profilePerson.type === 'farmer' ? 'किसान को पेमेंट दर्ज हो गया!' : 'ग्राहक से पैसे जमा हो गए!');
     setPaymentForm({ amount: '', mode: 'Cash', note: '' });
      setModal(returnToProfile ? 'profile' : null);
    } catch (err: any) {
      showToast('Payment failed: ' + err.message, 'error');
    }
  };

  const handleSaveExtraUdhar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPerson) return;
    const amt = parseFloat(udharForm.amount);
    if (!amt || amt <= 0) return showToast('सही उधार राशि दर्ज करें!', 'error');

    const udharData = {
      shopId: user.uid,
      personId: selectedPerson.id,
      personName: selectedPerson.name,
      personType: 'customer',
      date: todayStr,
      amount: Number(amt.toFixed(2)),
      note: udharForm.note.trim() || 'Extra Udhar',
      entryType: 'Udhar',
      createdAtMs: Date.now(),
      timestamp: serverTimestamp()
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(collection(db, 'dairy_udhar')), udharData);
      batch.update(doc(db, 'dairy_customers', selectedPerson.id), {
        balance: Number(((selectedPerson.balance || 0) + amt).toFixed(2))
      });
      await batch.commit();
      showToast(`${selectedPerson.name} के खाते में ₹${amt} उधार जुड़ गया!`);
      setUdharForm({ amount: '', note: '' });
      setModal(returnToProfile && profilePerson ? 'profile' : null);
    } catch (err: any) {
      showToast('Udhar save failed: ' + err.message, 'error');
    }
  };

  // --- PRODUCTS CRUD & PRODUCT SALE ---
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !productForm.name.trim() || !productForm.price) return showToast('नाम और रेट ज़रूरी है!', 'error');
    const payload = {
      shopId: user.uid,
      name: toTitleCase(productForm.name.trim()),
      unit: productForm.unit,
      price: Number(productForm.price),
      stock: Number(productForm.stock) || 0,
      createdAtMs: Date.now()
    };
    try {
      if (productForm.id) {
        await updateDoc(doc(db, 'dairy_products', productForm.id), payload);
        showToast('प्रोडक्ट अपडेट हो गया!');
      } else {
        await addDoc(collection(db, 'dairy_products'), payload);
        showToast('नया प्रोडक्ट जुड़ गया!');
      }
      setProductForm({ id: '', name: '', unit: 'Kg', price: '', stock: '' });
      setModal(null);
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  const addToProductCart = (prod: any) => {
    setProductCart((prev) => {
      const exists = prev.find((i) => i.id === prod.id);
      if (exists) return prev.map((i) => i.id === prod.id ? { ...i, qty: Number((i.qty + 1).toFixed(2)) } : i);
      return [...prev, { id: prod.id, name: prod.name, unit: prod.unit, price: prod.price, qty: 1 }];
    });
  };

  const openProductSaleModal = () => {
    setSelectedPerson(null);
    setPersonSearch('');
    setWalkinInfo({ name: '', phone: '' });
    setProductCart([]);
    setProductPayStatus('paid');
    setProductPayMode('Cash');
    setModal('product_sell');
  };

  const handleSaveProductSale = async (shouldPrint: boolean) => {
    if (!user || productCart.length === 0) return showToast('कार्ट में कम से कम 1 आइटम जोड़ें!', 'error');
    const totalAmt = Number(productCart.reduce((s, i) => s + Number(i.price) * Number(i.qty), 0).toFixed(2));
    if (totalAmt <= 0) return showToast('सही मात्रा और रेट डालें!', 'error');
    if (productPayStatus === 'udhar' && !selectedPerson && !walkinInfo.name.trim()) {
      return showToast('उधार के लिए ग्राहक चुनें या नाम लिखें!', 'error');
    }

    try {
      const batch = writeBatch(db);
      let finalPersonId = selectedPerson?.id || 'walkin';
      let finalPersonName = selectedPerson?.name || toTitleCase(walkinInfo.name.trim()) || 'Walk-in Cash';
      let finalPersonPhone = selectedPerson?.phone || walkinInfo.phone.trim();

      if (productPayStatus === 'udhar') {
        if (selectedPerson) {
          batch.update(doc(db, 'dairy_customers', selectedPerson.id), {
            balance: Number(((selectedPerson.balance || 0) + totalAmt).toFixed(2))
          });
        } else {
          const newCustRef = doc(collection(db, 'dairy_customers'));
          finalPersonId = newCustRef.id;
          batch.set(newCustRef, {
            shopId: user.uid,
            name: finalPersonName,
            code: String(Math.floor(100 + Math.random() * 900)),
            phone: finalPersonPhone,
            address: '',
            customRate: 0,
            routeOrder: customers.length + 1,
            morningQty: 0,
            eveningQty: 0,
            balance: totalAmt,
            totalMilk: 0,
            createdAtMs: Date.now()
          });
        }
      }

      productCart.forEach((cItem) => {
        const prod = allProducts.find((p) => p.id === cItem.id);
        if (prod && prod.stock > 0) {
          batch.update(doc(db, 'dairy_products', prod.id), {
            stock: Math.max(0, Number((prod.stock - Number(cItem.qty)).toFixed(2)))
          });
        }
      });

      const saleRecord = {
        shopId: user.uid,
        personId: finalPersonId,
        personName: finalPersonName,
        personPhone: finalPersonPhone,
        date: todayStr,
        shift,
        liters: 0,
        fat: 0,
        snf: 0,
        rate: 0,
        amount: totalAmt,
        items: productCart.map((i) => ({ name: i.name, unit: i.unit, qty: Number(i.qty), price: Number(i.price) })),
        paymentStatus: productPayStatus,
        paymentMode: productPayStatus === 'paid' ? productPayMode : 'Udhar',
        note: productCart.map((i) => `${i.name} (${i.qty}${i.unit})`).join(', '),
        entryType: 'ProductSale',
        createdAtMs: Date.now(),
        timestamp: serverTimestamp()
      };

      batch.set(doc(collection(db, 'dairy_sales')), saleRecord);
      await batch.commit();
      showToast(productPayStatus === 'udhar' ? 'प्रोडक्ट उधार बिल सेव हो गया!' : 'प्रोडक्ट नकद बिल सेव हो गया!');
      if (shouldPrint) printReceipt(saleRecord, 'ProductSale');
      setModal(null);
      setProductCart([]);
    } catch (err: any) {
      showToast('Save failed: ' + err.message, 'error');
    }
  };

  // --- RE-EDIT BILL & MOVE TO UDHAR ---
  const openEditTxModal = (tx: any, forceUdhar = false) => {
    setEditTx(tx);
    setEditTxForm({
      personId: tx.personId === 'walkin' ? '' : (tx.personId || ''),
      personName: tx.personName === 'Walk-in Cash' ? '' : (tx.personName || ''),
      personPhone: tx.personPhone || '',
      liters: tx.liters ? String(tx.liters) : '',
      rate: tx.rate ? String(tx.rate) : '',
      amount: String(tx.amount || ''),
      note: tx.note || '',
      paymentStatus: forceUdhar ? 'udhar' : (tx.paymentStatus || 'udhar'),
      paymentMode: tx.paymentMode === 'UPI' ? 'UPI' : 'Cash'
    });
    setModal('edit_tx');
  };

  const handleSaveEditTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editTx) return;

    const wasUdhar = editTx.paymentStatus !== 'paid';
    const nowUdhar = editTxForm.paymentStatus === 'udhar';
    const oldAmt = Number(editTx.amount || 0);
    const newLiters = editTx.entryType === 'Sale' ? (parseFloat(editTxForm.liters) || 0) : 0;
    const newRate = editTx.entryType === 'Sale' ? (parseFloat(editTxForm.rate) || 0) : 0;
    const newAmt = editTx.entryType === 'Sale' && newLiters > 0 && newRate > 0
      ? Number((newLiters * newRate).toFixed(2))
      : Number((parseFloat(editTxForm.amount) || 0).toFixed(2));

    if (newAmt <= 0) return showToast('सही राशि दर्ज करें!', 'error');
    if (nowUdhar && !editTxForm.personId && !editTxForm.personName.trim()) {
      return showToast('उधार के लिए ग्राहक का नाम लिखें या लिस्ट से चुनें!', 'error');
    }

    try {
      const batch = writeBatch(db);
      const oldPersonId = editTx.personId && editTx.personId !== 'walkin' ? editTx.personId : '';
      let finalPersonId = editTxForm.personId || (nowUdhar ? '' : 'walkin');
      let finalPersonName = toTitleCase(editTxForm.personName.trim()) || (nowUdhar ? '' : 'Walk-in Cash');
      const finalPersonPhone = editTxForm.personPhone.trim();

      // Create new customer automatically if converting Walk-in to Udhar without existing customer
      if (nowUdhar && !finalPersonId) {
        const newCustRef = doc(collection(db, 'dairy_customers'));
        finalPersonId = newCustRef.id;
        batch.set(newCustRef, {
          shopId: user.uid,
          name: finalPersonName,
          code: String(Math.floor(100 + Math.random() * 900)),
          phone: finalPersonPhone,
          address: '',
          customRate: 0,
          routeOrder: customers.length + 1,
          morningQty: 0,
          eveningQty: 0,
          balance: newAmt,
          totalMilk: newLiters,
          createdAtMs: Date.now()
        });
      }

      // Adjust balances if old customer existed or selected customer exists
      if (oldPersonId && oldPersonId === finalPersonId) {
        const oldCust = customers.find((c) => c.id === oldPersonId);
        if (oldCust) {
          const balDelta = (nowUdhar ? newAmt : 0) - (wasUdhar ? oldAmt : 0);
          const milkDelta = newLiters - (editTx.liters || 0);
          batch.update(doc(db, 'dairy_customers', oldPersonId), {
            balance: Number(((oldCust.balance || 0) + balDelta).toFixed(2)),
            totalMilk: Math.max(0, Number(((oldCust.totalMilk || 0) + milkDelta).toFixed(2))),
            ...(finalPersonPhone ? { phone: finalPersonPhone } : {})
          });
        }
      } else {
        if (oldPersonId) {
          const oldCust = customers.find((c) => c.id === oldPersonId);
          if (oldCust) {
            batch.update(doc(db, 'dairy_customers', oldPersonId), {
              balance: Number(((oldCust.balance || 0) - (wasUdhar ? oldAmt : 0)).toFixed(2)),
              totalMilk: Math.max(0, Number(((oldCust.totalMilk || 0) - (editTx.liters || 0)).toFixed(2)))
            });
          }
        }
        if (editTxForm.personId && finalPersonId === editTxForm.personId) {
          const newCust = customers.find((c) => c.id === finalPersonId);
          if (newCust) {
            finalPersonName = newCust.name;
            batch.update(doc(db, 'dairy_customers', finalPersonId), {
              balance: Number(((newCust.balance || 0) + (nowUdhar ? newAmt : 0)).toFixed(2)),
              totalMilk: Number(((newCust.totalMilk || 0) + newLiters).toFixed(2))
            });
          }
        }
      }

      batch.update(doc(db, 'dairy_sales', editTx.id), {
        personId: finalPersonId || 'walkin',
        personName: finalPersonName,
        personPhone: finalPersonPhone,
        liters: newLiters,
        rate: newRate,
        amount: newAmt,
        note: toTitleCase(editTxForm.note.trim()),
        paymentStatus: editTxForm.paymentStatus,
        paymentMode: nowUdhar ? 'Udhar' : editTxForm.paymentMode
      });

      await batch.commit();
      showToast(nowUdhar ? 'बिल अपडेट होकर Udhar में जुड़ गया!' : 'बिल अपडेट हो गया!');
      setModal(null);
      setEditTx(null);
    } catch (err: any) {
      showToast('Update failed: ' + err.message, 'error');
    }
  };
// --- EXPENSE & GALLA CLOSING HANDLERS ---
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !expenseForm.title.trim()) return showToast('खर्चे का नाम लिखें!', 'error');
    const amt = parseFloat(expenseForm.amount);
    if (!amt || amt <= 0) return showToast('सही राशि दर्ज करें!', 'error');

    try {
      await addDoc(collection(db, 'dairy_expenses'), {
        shopId: user.uid,
        date: activeTab === 'galla' ? gallaDate : todayStr,
        title: toTitleCase(expenseForm.title.trim()),
        category: expenseForm.category,
        amount: Number(amt.toFixed(2)),
        mode: expenseForm.mode,
        note: toTitleCase(expenseForm.note.trim()),
        entryType: 'Expense',
        createdAtMs: Date.now(),
        timestamp: serverTimestamp()
      });
      showToast(`₹${amt} खर्चा सेव हो गया!`);
      setExpenseForm({ title: '', category: 'Petrol / Transport', amount: '', mode: 'Cash', note: '' });
      setModal(null);
    } catch (err: any) {
      showToast('Save failed: ' + err.message, 'error');
    }
  };

  const handleDeleteExpense = async (expId: string) => {
    try {
      await deleteDoc(doc(db, 'dairy_expenses', expId));
      showToast('खर्चा हटा दिया गया!');
    } catch (err: any) {
      showToast('Delete failed: ' + err.message, 'error');
    }
  };

  const printGallaClosing = (stats: any) => {
    const win = window.open('', '_blank', 'width=420,height=700');
    if (!win) return showToast('कृपया Pop-up Allow करें!', 'error');
    const widthCss = dairySettings.paperSize === '58mm' ? '48mm' : '72mm';
    win.document.write(`
      <html>
        <head>
          <style>
            @page { margin: 0; }
            body { font-family: monospace; width: ${widthCss}; margin: 0 auto; padding: 8px; font-size: 12px; color: #000; }
            .center { text-align: center; }
            .line { border-top: 1px dashed #000; margin: 6px 0; }
            .row { display: flex; justify-content: space-between; margin: 3px 0; }
            .bold { font-weight: bold; }
          </style>
        </head>
        <body onload="setTimeout(()=>{ window.print(); window.close(); }, 500);">
          <div class="center bold" style="font-size:15px;">${dairySettings.name}</div>
          <div class="center">DAILY GALLA & PROFIT CLOSING</div>
          <div class="center">Date: ${formatDate(gallaDate)}</div>
          <div class="line"></div>
          <div class="bold">MILK STOCK BALANCE</div>
          <div class="row"><span>Milk Buy (In):</span><span>${stats.buyLiters.toFixed(1)} L</span></div>
          <div class="row"><span>Milk Sold (Out):</span><span>${stats.saleLiters.toFixed(1)} L</span></div>
          <div class="row bold"><span>Milk Balance:</span><span>${stats.milkLeftLiters.toFixed(1)} L</span></div>
          <div class="line"></div>
          <div class="bold">GALLA CASH FLOW</div>
          <div class="row"><span>Paid Sales (Cash/UPI):</span><span>Rs.${stats.paidSalesAmt.toFixed(0)}</span></div>
          <div class="row"><span>Customer Udhar Jama:</span><span>Rs.${stats.custJamaAmt.toFixed(0)}</span></div>
          <div class="row bold"><span>Total Cash In (+):</span><span>Rs.${stats.totalCashIn.toFixed(0)}</span></div>
          <div class="row"><span>Farmer Paid (-):</span><span>Rs.${stats.farmerPaidAmt.toFixed(0)}</span></div>
          <div class="row"><span>Shop Expenses (-):</span><span>Rs.${stats.expensesAmt.toFixed(0)}</span></div>
          <div class="row bold" style="font-size:14px;"><span>NET GALLA CASH:</span><span>Rs.${stats.netGallaCash.toFixed(0)}</span></div>
          <div class="line"></div>
          <div class="bold">BUSINESS PROFIT</div>
          <div class="row"><span>Total Sales Value:</span><span>Rs.${stats.totalSalesValue.toFixed(0)}</span></div>
          <div class="row"><span>Milk Buy Cost (-):</span><span>Rs.${stats.buyAmt.toFixed(0)}</span></div>
          <div class="row"><span>Expenses (-):</span><span>Rs.${stats.expensesAmt.toFixed(0)}</span></div>
          <div class="row bold" style="font-size:14px;"><span>NET PROFIT:</span><span>Rs.${stats.netProfit.toFixed(0)}</span></div>
          <div class="line"></div>
          <div class="center">Printed: ${new Date().toLocaleTimeString()}</div>
        </body>
      </html>
    `);
    win.document.close();
  };
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const batch = writeBatch(db);
      if (deleteTarget.kind === 'record') {
        const rec = deleteTarget.item;
        const colName =
          rec.entryType === 'Purchase' ? 'dairy_records' :
          (rec.entryType === 'Sale' || rec.entryType === 'ProductSale') ? 'dairy_sales' :
          rec.entryType === 'Udhar' ? 'dairy_udhar' : 'dairy_payments';
        batch.delete(doc(db, colName, rec.id));

        const userCol = profilePerson.type === 'farmer' ? 'dairy_farmers' : 'dairy_customers';
        const diff = rec.entryType === 'Payment' ? +rec.amount : rec.paymentStatus === 'paid' ? 0 : -rec.amount;
        const milkDiff = rec.liters ? -rec.liters : 0;
        batch.update(doc(db, userCol, profilePerson.id), {
          balance: Number(((profilePerson.balance || 0) + diff).toFixed(2)),
          totalMilk: Math.max(0, Number(((profilePerson.totalMilk || 0) + milkDiff).toFixed(2)))
        });
        await batch.commit();
        showToast('एंट्री डिलीट और बैलेंस अपडेट हो गया!');
        setModal('profile');
      } else if (deleteTarget.kind === 'person') {
        const p = deleteTarget.item;
        const colName = p.type === 'farmer' ? 'dairy_farmers' : 'dairy_customers';
        batch.delete(doc(db, colName, p.id));
        await batch.commit();
        showToast('खाता डिलीट कर दिया गया!');
        setProfilePerson(null);
        setModal(null);
      }
    } catch (err: any) {
      showToast('Delete failed: ' + err.message, 'error');
    }
    setDeleteTarget(null);
  };

  // ==========================================
  // 7. PRINTING, WHATSAPP & CSV EXPORT
  // ==========================================
const printReceipt = (record: any, type: 'Purchase' | 'Sale' | 'Payment' | 'Udhar' | 'ProductSale') => {
    const win = window.open('', '_blank', 'width=400,height=650');
    if (!win) return showToast('कृपया ब्राउज़र में Pop-up Allow करें!', 'error');

    const widthCss = dairySettings.paperSize === '58mm' ? '48mm' : '72mm';
    const upiUri = dairySettings.upiId
      ? `upi://pay?pa=${dairySettings.upiId}&pn=${encodeURIComponent(dairySettings.name)}&am=${Number(record.amount).toFixed(2)}&cu=INR`
      : '';
    const qrUrl = upiUri ? `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(upiUri)}` : '';

    win.document.write(`
      <html>
        <head>
          <style>
            @page { margin: 0; }
            body { font-family: monospace; width: ${widthCss}; margin: 0 auto; padding: 8px; font-size: 12px; color: #000; }
            .center { text-align: center; }
            .line { border-top: 1px dashed #000; margin: 6px 0; }
            .row { display: flex; justify-content: space-between; margin: 3px 0; }
            .bold { font-weight: bold; }
          </style>
        </head>
        <body onload="setTimeout(()=>{ window.print(); window.close(); }, 600);">
          <div class="center">
            <div style="font-size:16px;font-weight:bold;text-transform:uppercase;">${dairySettings.name}</div>
            ${dairySettings.address ? `<div>${dairySettings.address}</div>` : ''}
            ${dairySettings.phone ? `<div>Mob: ${dairySettings.phone}</div>` : ''}
          </div>
          <div class="line"></div>
         <div class="center bold">${type === 'Purchase' ? 'MILK PURCHASE SLIP' : type === 'ProductSale' ? 'DAIRY PRODUCTS BILL' : type === 'Sale' ? 'MILK SALE BILL' : type === 'Udhar' ? 'EXTRA UDHAR SLIP' : 'PAYMENT RECEIPT'}</div>
          <div class="line"></div>
          <div>Date: ${formatDate(record.date)} ${record.shift ? `| ${record.shift}` : ''}</div>
          <div>Name: ${record.personName} ${record.personPhone ? `(${record.personPhone})` : ''}</div>
          ${record.paymentMode ? `<div>Mode: ${record.paymentMode}</div>` : ''}
          <div class="line"></div>
          ${type === 'ProductSale' && record.items ? `
            ${record.items.map((it: any) => `<div class="row"><span>${it.name} (${it.qty}${it.unit})</span><span>Rs.${(it.qty * it.price).toFixed(0)}</span></div>`).join('')}
          ` : type !== 'Payment' && type !== 'Udhar' ? `
            <div class="row"><span>Quantity:</span><span class="bold">${record.liters} Ltr</span></div>
            ${record.fat ? `<div class="row"><span>Fat %:</span><span>${record.fat}%</span></div>` : ''}
            ${record.snf ? `<div class="row"><span>SNF %:</span><span>${record.snf}%</span></div>` : ''}
            <div class="row"><span>Rate:</span><span>Rs. ${record.rate}/L</span></div>
          ` : `
            ${record.mode ? `<div class="row"><span>Mode:</span><span>${record.mode}</span></div>` : ''}
            ${record.note ? `<div class="row"><span>Note:</span><span>${record.note}</span></div>` : ''}
          `}
          <div class="line"></div>
          <div class="row" style="font-size:15px;font-weight:bold;">
            <span>TOTAL:</span><span>Rs. ${record.amount}</span>
          </div>
          ${(type === 'Sale' || type === 'ProductSale') && qrUrl ? `
            <div class="line"></div>
            <div class="center">
              <div style="font-size:10px;">Scan to Pay UPI</div>
              <img src="${qrUrl}" style="width:110px;height:110px;margin:4px 0;" />
              <div style="font-size:10px;">${dairySettings.upiId}</div>
            </div>
          ` : ''}
          <div class="line"></div>
          <div class="center" style="margin-top:8px;">Thank You! Visit Again.</div>
        </body>
      </html>
    `);
    win.document.close();
  };

  const printFullStatement = (person: any, historyList: any[]) => {
    const win = window.open('', '_blank', 'width=600,height=800');
    if (!win) return showToast('कृपया Pop-up Allow करें!', 'error');

    const rowsHtml = historyList.map((r) => `
      <tr>
        <td>${formatDate(r.date)} (${r.shift || '-'})</td>
        <td>${r.entryType === 'Payment' ? `Payment (${r.mode})` : `${r.entryType} - ${r.liters}L ${r.fat ? `@ ${r.fat}%` : ''}`}</td>
        <td>${r.rate ? `Rs.${r.rate}` : '-'}</td>
        <td style="text-align:right;font-weight:bold;">${r.entryType === 'Payment' ? `- Rs.${r.amount}` : `Rs.${r.amount}`}</td>
      </tr>
    `).join('');

    win.document.write(`
      <html>
        <head>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #111; }
            h2 { margin: 0; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 13px; }
            th, td { border-bottom: 1px solid #ddd; padding: 8px 4px; text-align: left; }
            th { background: #f3f4f6; }
          </style>
        </head>
        <body onload="setTimeout(()=>{ window.print(); window.close(); }, 500);">
          <h2>${dairySettings.name}</h2>
          <div>${dairySettings.address || ''} | Mob: ${dairySettings.phone || ''}</div>
          <hr/>
          <h3>${person.type === 'farmer' ? 'Farmer Passbook' : 'Customer Statement'}: ${person.name}</h3>
          <div>Phone: ${person.phone || 'N/A'} | Code: ${person.code || '-'}</div>
          <div style="font-size:16px;font-weight:bold;margin-top:8px;">Current Balance: Rs. ${(person.balance || 0).toFixed(2)}</div>
          <table>
            <thead><tr><th>Date & Shift</th><th>Details</th><th>Rate</th><th style="text-align:right;">Amount</th></tr></thead>
            <tbody>${rowsHtml || '<tr><td colspan="4">No records</td></tr>'}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
  };

  const shareOnWhatsApp = (person: any, historyList: any[]) => {
    const phone = String(person.phone || '').replace(/\D/g, '');
   const latest = historyList.slice(0, 5).map((r) =>
      r.entryType === 'Payment'
        ? `• ${formatDate(r.date)}: Paid/Recd ₹${r.amount} (${r.mode})`
        : `• ${formatDate(r.date)} (${r.shift}): ${r.liters}L @ ₹${r.rate} = ₹${r.amount}`
    ).join('\n');

    const msg = encodeURIComponent(
      `*${dairySettings.name}*\n` +
      `Namaste *${person.name}*,\n` +
      `Aapka Current Balance: *₹${(person.balance || 0).toFixed(2)}*\n\n` +
      `*Recent Entries:*\n${latest || 'No recent entries'}`
    );
    window.open(phone.length >= 10 ? `https://wa.me/91${phone.slice(-10)}?text=${msg}` : `https://wa.me/?text=${msg}`, '_blank');
  };

  const exportReportCSV = (data: any[]) => {
    if (data.length === 0) return showToast('Export करने के लिए कोई डेटा नहीं है!', 'error');
    const headers = ['Date', 'Shift', 'Type', 'Name', 'Liters', 'Fat%', 'Rate', 'Amount'];
   const rows = data.map((r) => [
      formatDate(r.date), r.shift || '-', r.entryType, `"${r.personName}"`, r.liters || 0, r.fat || 0, r.rate || 0, r.amount || 0
    ].join(','));
    const csv = 'data:text/csv;charset=utf-8,' + headers.join(',') + '\n' + rows.join('\n');
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `dairy_report_${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Excel/CSV रिपोर्ट डाउनलोड हो गई!');
  };

  // ==========================================
  // 8. COMPUTED DATA, ROUTE & FILTERS
  // ==========================================
  const sortDesc = (arr: any[]) =>
    [...arr].sort((a, b) => (b.createdAtMs || b.timestamp?.toMillis?.() || 0) - (a.createdAtMs || a.timestamp?.toMillis?.() || 0));

  const todayBuyLiters = allPurchases.filter((p) => p.date === todayStr).reduce((s, x) => s + (x.liters || 0), 0);
  const todayBuyAmt = allPurchases.filter((p) => p.date === todayStr).reduce((s, x) => s + (x.amount || 0), 0);
  const todaySaleLiters = allSales.filter((p) => p.date === todayStr).reduce((s, x) => s + (x.liters || 0), 0);
  const todaySaleAmt = allSales.filter((p) => p.date === todayStr).reduce((s, x) => s + (x.amount || 0), 0);

  const totalPayable = farmers.reduce((s, f) => s + (f.balance || 0), 0);
  const totalReceivable = customers.reduce((s, c) => s + (c.balance || 0), 0);

 const todayAllTx = sortDesc([...allPurchases, ...allSales, ...allPayments, ...allUdhar, ...allExpenses]).filter((r) => r.date === todayStr);
  const filteredTodayTx = todayAllTx.filter((r) => {
    if (todayTxFilter === 'paid') return r.paymentStatus === 'paid' || r.entryType === 'Payment';
    if (todayTxFilter === 'udhar') return ((r.entryType === 'Sale' || r.entryType === 'ProductSale') && r.paymentStatus !== 'paid') || r.entryType === 'Udhar';
    if (todayTxFilter === 'buy') return r.entryType === 'Purchase';
    if (todayTxFilter === 'expense') return r.entryType === 'Expense';
    return true;
  });

  const getDailyClosingStats = (targetDate: string) => {
    const dayPurchases = allPurchases.filter((p) => p.date === targetDate);
    const daySales = allSales.filter((s) => s.date === targetDate);
    const dayPayments = allPayments.filter((p) => p.date === targetDate);
    const dayExpenses = allExpenses.filter((e) => e.date === targetDate);

    const buyAM = dayPurchases.filter((p) => p.shift === 'Morning').reduce((s, x) => s + (x.liters || 0), 0);
    const buyPM = dayPurchases.filter((p) => p.shift === 'Evening').reduce((s, x) => s + (x.liters || 0), 0);
    const buyLiters = buyAM + buyPM;
    const buyAmt = dayPurchases.reduce((s, x) => s + (x.amount || 0), 0);

    const saleMilkAM = daySales.filter((s) => s.entryType === 'Sale' && s.shift === 'Morning').reduce((sum, x) => sum + (x.liters || 0), 0);
    const saleMilkPM = daySales.filter((s) => s.entryType === 'Sale' && s.shift === 'Evening').reduce((sum, x) => sum + (x.liters || 0), 0);
    const saleLiters = saleMilkAM + saleMilkPM;
    const milkLeftLiters = Number((buyLiters - saleLiters).toFixed(2));

    const totalSalesValue = daySales.reduce((s, x) => s + (x.amount || 0), 0);
    const paidSalesAmt = daySales.filter((s) => s.paymentStatus === 'paid').reduce((s, x) => s + (x.amount || 0), 0);
    const udharSalesAmt = totalSalesValue - paidSalesAmt;
    const custJamaAmt = dayPayments.filter((p) => p.personType === 'customer').reduce((s, x) => s + (x.amount || 0), 0);
    const farmerPaidAmt = dayPayments.filter((p) => p.personType === 'farmer').reduce((s, x) => s + (x.amount || 0), 0);
    const expensesAmt = dayExpenses.reduce((s, x) => s + (x.amount || 0), 0);

    const totalCashIn = paidSalesAmt + custJamaAmt;
    const totalCashOut = farmerPaidAmt + expensesAmt;
    const netGallaCash = totalCashIn - totalCashOut;
    const netProfit = totalSalesValue - buyAmt - expensesAmt;

    return {
      buyAM, buyPM, buyLiters, buyAmt,
      saleMilkAM, saleMilkPM, saleLiters, milkLeftLiters,
      totalSalesValue, paidSalesAmt, udharSalesAmt, custJamaAmt,
      farmerPaidAmt, expensesAmt, totalCashIn, totalCashOut,
      netGallaCash, netProfit, dayExpenses
    };
  };

  const todayClosing = getDailyClosingStats(todayStr);
  const gallaStats = getDailyClosingStats(gallaDate);
  // Route Computations
  const sortedCustomersByRoute = [...customers].sort((a, b) => {
    const orderA = Number(a.routeOrder) || 9999;
    const orderB = Number(b.routeOrder) || 9999;
    if (orderA !== orderB) return orderA - orderB;
    return (a.name || '').localeCompare(b.name || '');
  });

  const routeCustomers = sortedCustomersByRoute.filter((c) => {
    const fixedQty = shift === 'Morning' ? Number(c.morningQty || 0) : Number(c.eveningQty || 0);
    if (!showAllInRoute && fixedQty <= 0) return false;
    if (routeSearch.trim()) {
      const q = routeSearch.toLowerCase();
      return (c.name || '').toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.address || '').toLowerCase().includes(q);
    }
    return true;
  });

  const routeStats = sortedCustomersByRoute.reduce(
    (acc, c) => {
      const fixedQty = shift === 'Morning' ? Number(c.morningQty || 0) : Number(c.eveningQty || 0);
      const salesForShift = allSales.filter((s) => s.personId === c.id && s.date === routeDate && s.shift === shift);
      const isDelivered = salesForShift.length > 0;
      const isSkipped = routeSkips.some((k) => k.personId === c.id && k.date === routeDate && k.shift === shift);

      if (fixedQty > 0) {
        acc.totalFixedCustomers += 1;
        acc.plannedLoadLiters += fixedQty;
      }
      if (isDelivered) {
        acc.deliveredCount += 1;
        acc.deliveredLiters += salesForShift.reduce((s, x) => s + (x.liters || 0), 0);
      } else if (isSkipped) {
        acc.absentCount += 1;
      } else if (fixedQty > 0) {
        acc.pendingCount += 1;
        acc.remainingLiters += fixedQty;
      }
      return acc;
    },
    { totalFixedCustomers: 0, plannedLoadLiters: 0, deliveredCount: 0, deliveredLiters: 0, absentCount: 0, pendingCount: 0, remainingLiters: 0 }
  );

 const getPersonHistory = (person: any) => {
    if (!person) return [];
    const milkList = person.type === 'farmer'
      ? allPurchases.filter((r) => r.personId === person.id)
      : allSales.filter((r) => r.personId === person.id);
    const payList = allPayments.filter((p) => p.personId === person.id);
    const udharList = person.type === 'customer' ? allUdhar.filter((u) => u.personId === person.id) : [];
    return sortDesc([...milkList, ...payList, ...udharList]);
  };

  const getFilteredReportData = () => {
    const today = new Date();
    const yest = new Date(); yest.setDate(today.getDate() - 1);
    const yestStr = yest.toLocaleDateString('en-CA');
    const monthPrefix = todayStr.slice(0, 7);

    const combined = sortDesc([...allPurchases, ...allSales]);
    return combined.filter((r) => {
      if (reportFilter === 'today') return r.date === todayStr;
      if (reportFilter === 'yesterday') return r.date === yestStr;
      if (reportFilter === 'month') return (r.date || '').startsWith(monthPrefix);
      if (reportFilter === 'custom') {
        if (customStart && r.date < customStart) return false;
        if (customEnd && r.date > customEnd) return false;
        return true;
      }
      return true;
    });
  };

  const reportData = getFilteredReportData();
  const profileHistory = getPersonHistory(profilePerson);

  // --- LOADING SCREEN ---
  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-900 text-white font-sans">
        <Droplets size={48} className="text-blue-400 animate-bounce mb-3" />
        <p className="font-black tracking-widest text-sm uppercase">Loading Dairy SaaS...</p>
      </div>
    );
  }

  // --- AUTH SCREEN ---
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4 font-sans">
        {toast && <ToastBanner toast={toast} />}
        <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md border border-slate-200">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
              <Droplets size={32} />
            </div>
            <h1 className="text-2xl font-black text-slate-900 uppercase">Milk Dairy</h1>
            <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-wider">
              {authMode === 'login' ? 'Login to Your Dairy' : authMode === 'signup' ? 'Register New Dairy (2 Months Free)' : 'Reset Password'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase ml-1">Email Address</label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full mt-1 p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
              />
            </div>
            {authMode !== 'forgot' && (
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase ml-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full mt-1 p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
              </div>
            )}
            <button
              type="submit"
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black uppercase tracking-wider shadow-lg transition-all"
            >
              {authMode === 'login' ? 'Login Securely' : authMode === 'signup' ? 'Create My Dairy' : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 text-xs font-bold text-slate-500">
            {authMode === 'login' && (
              <>
                <button onClick={() => setAuthMode('forgot')} className="hover:text-blue-600">Forgot Password?</button>
                <button onClick={() => setAuthMode('signup')} className="text-blue-600 hover:underline">New Dairy Owner? Register Here</button>
              </>
            )}
            {authMode !== 'login' && (
              <button onClick={() => setAuthMode('login')} className="flex items-center gap-1 text-blue-600 hover:underline">
                <ArrowLeft size={14} /> Back to Login
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- SUBSCRIPTION CHECK (SaaS Rent Lock) ---
  const nowMs = Date.now();
  const validUptoMs = dairySettings.validUpto ? new Date(dairySettings.validUpto).getTime() : nowMs + 86400000;
 if (nowMs > validUptoMs) {
    const adminUpi = 'YOUR_UPI_ID@upi'; // <-- यहाँ अपनी UPI ID डालें
    const adminWhatsapp = '919876543210'; // <-- यहाँ 91 के साथ अपना WhatsApp नंबर डालें
    const waText = encodeURIComponent(`Namaste Sir, mera Dairy Software (${dairySettings.name} | ${user?.email}) expire ho gaya hai. Maine ₹500 rent pay kar diya hai, please renew kar dein.`);
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`upi://pay?pa=${adminUpi}&pn=DairySaaS&am=500&cu=INR`)}`;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 p-6 text-white text-center font-sans">
        <ShieldAlert size={72} className="text-red-500 mb-3 animate-pulse" />
        <h1 className="text-3xl md:text-4xl font-black text-red-500 mb-2">SUBSCRIPTION EXPIRED</h1>
        <p className="text-slate-300 font-bold max-w-md mb-6 text-sm">
          आपकी डेयरी सॉफ्टवेयर की वैलिडिटी समाप्त हो गई है। सेवा चालू रखने के लिए नीचे QR कोड स्कैन करके पेमेंट करें।
        </p>
        <div className="bg-white p-5 rounded-3xl shadow-2xl mb-6 text-slate-900">
          <img src={qrSrc} alt="Pay UPI" className="w-48 h-48 mx-auto rounded-xl border border-slate-200" />
          <p className="font-black text-xl mt-3">Scan & Pay ₹500</p>
          <p className="text-xs font-bold text-slate-500">Monthly Dairy SaaS Rent</p>
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          <a
            href={`https://wa.me/${adminWhatsapp}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="bg-green-600 hover:bg-green-700 px-6 py-3 rounded-full font-black text-sm shadow-lg"
          >
            WhatsApp पर Screenshot भेजें
          </a>
          <button onClick={() => signOut(auth)} className="bg-red-600 hover:bg-red-700 px-8 py-3 rounded-full font-black text-sm">
            Logout
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // 9. MAIN APPLICATION UI
  // ==========================================
  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-100 text-slate-900 font-sans overflow-hidden">
      {toast && <ToastBanner toast={toast} />}

      {/* --- DESKTOP SIDEBAR --- */}
      <aside className={`${isSidebarOpen ? 'w-64' : 'w-20'} hidden md:flex bg-slate-900 text-white flex-col transition-all duration-300 shrink-0 z-20`}>
        <div className="p-4 h-16 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="p-2 bg-blue-600 rounded-xl text-white shrink-0"><Droplets size={20} /></div>
            {isSidebarOpen && <span className="font-black text-base tracking-tight truncate uppercase">{dairySettings.name}</span>}
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
          <SideBtn active={activeTab === 'dashboard'} icon={<LayoutDashboard size={20} />} label="Dashboard" onClick={() => setActiveTab('dashboard')} open={isSidebarOpen} />
         <SideBtn active={activeTab === 'route'} icon={<Truck size={20} />} label="Delivery Route" onClick={() => setActiveTab('route')} open={isSidebarOpen} />
         <SideBtn active={activeTab === 'udhar'} icon={<Wallet size={20} />} label="Udhar Khata" onClick={() => setActiveTab('udhar')} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'galla'} icon={<Receipt size={20} />} label="Galla & Kharcha" onClick={() => setActiveTab('galla')} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'products'} icon={<Package size={20} />} label="Products & Stock" onClick={() => setActiveTab('products')} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'farmers'} icon={<Users size={20} />} label="Farmers (Buy)" onClick={() => { setActiveTab('farmers'); setListSearch(''); }} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'customers'} icon={<ShoppingCart size={20} />} label="Customers (Sell)" onClick={() => { setActiveTab('customers'); setListSearch(''); }} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'reports'} icon={<BarChart3 size={20} />} label="Reports" onClick={() => setActiveTab('reports')} open={isSidebarOpen} />
          <SideBtn active={activeTab === 'settings'} icon={<Settings size={20} />} label="Settings" onClick={() => setActiveTab('settings')} open={isSidebarOpen} />
        </nav>

        <div className="p-3 border-t border-slate-800">
          {isSidebarOpen && <p className="text-[11px] text-slate-400 font-mono truncate px-3 mb-2">{user.email}</p>}
          <button
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-red-400 hover:bg-red-500/10 hover:text-red-300 font-bold text-sm transition-colors"
          >
            <LogIn size={20} className="rotate-180 shrink-0" />
            {isSidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* --- RIGHT CONTENT AREA --- */}
      <div className="flex-1 flex flex-col overflow-hidden pb-16 md:pb-0">
        {/* TOP HEADER */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="hidden md:flex p-2 rounded-lg text-slate-700 hover:bg-slate-100">
              <Menu size={20} />
            </button>
            <div className="md:hidden flex items-center gap-2">
              <Droplets className="text-blue-600" size={22} />
              <span className="font-black text-slate-900 text-sm uppercase truncate max-w-[140px]">{dairySettings.name}</span>
            </div>
            <span className="hidden md:inline font-black text-slate-800 uppercase tracking-wider text-sm">
              {activeTab === 'dashboard'
                ? 'Overview'
                : activeTab === 'route'
                ? 'Daily Delivery Route'
                : activeTab === 'udhar'
                ? 'Udhar Khata (Credit Ledger)'
               : activeTab === 'galla'
                ? 'Galla Closing & Expenses'
                : activeTab === 'products'
                ? 'Paneer, Khoya & Dairy Products'
                : activeTab === 'farmers'
                ? 'Farmers Passbook'
                : activeTab === 'customers'
                ? 'Customers Ledger'
                : activeTab}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setShift('Morning')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${shift === 'Morning' ? 'bg-orange-500 text-white shadow' : 'text-slate-600'}`}
              >
                <Sun size={13} /> AM
              </button>
              <button
                onClick={() => setShift('Evening')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${shift === 'Evening' ? 'bg-blue-600 text-white shadow' : 'text-slate-600'}`}
              >
                <Moon size={13} /> PM
              </button>
            </div>
          </div>
        </header>

        {/* MAIN SCROLLABLE AREA */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">

          {/* ================= TAB 1: DASHBOARD ================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <p className="text-xs font-black text-blue-600 uppercase tracking-wider">{shift} Shift Active</p>
                  <h2 className="text-xl md:text-2xl font-black text-slate-900">{dairySettings.name}</h2>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => setActiveTab('route')}
                    className="flex-1 sm:flex-none bg-slate-900 hover:bg-slate-800 text-white px-4 py-3 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
                  >
                    <Truck size={16} /> ROUTE ({routeStats.remainingLiters.toFixed(1)}L)
                  </button>
                  <button
                    onClick={() => openMilkModal('buy')}
                    className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
                  >
                    <Plus size={16} /> BUY MILK
                  </button>
                  <button
                    onClick={() => openMilkModal('sell')}
                    className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white px-4 py-3 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
                  >
                    <ShoppingCart size={16} /> SELL MILK
                  </button>
                  <button
                    onClick={openProductSaleModal}
                    className="flex-1 sm:flex-none bg-purple-600 hover:bg-purple-700 text-white px-4 py-3 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
                  >
                    <Package size={16} /> SELL ITEMS
                  </button>
                  <button
                    onClick={() => setActiveTab('products')}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-3.5 py-3 rounded-xl text-xs font-black border border-slate-200"
                  >
                    Items ({allProducts.length})
                  </button>
                  <button
                    onClick={() => { setExpenseForm({ title: '', category: 'Petrol / Transport', amount: '', mode: 'Cash', note: '' }); setModal('add_expense'); }}
                    className="bg-red-50 hover:bg-red-100 text-red-700 px-3.5 py-3 rounded-xl text-xs font-black border border-red-200"
                  >
                    + Kharcha
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <StatCard label="Today Buy" value={`${todayBuyLiters.toFixed(1)} L`} sub={`₹${todayBuyAmt.toFixed(0)}`} color="blue" />
                <StatCard label="Today Sale" value={`₹${todaySaleAmt.toFixed(0)}`} sub={`Milk: ${todaySaleLiters.toFixed(1)} L`} color="green" />
                <StatCard label="Payable (Farmers)" value={`₹${totalPayable.toFixed(0)}`} sub={`${farmers.length} Farmers`} color="red" />
                <StatCard label="Receivable (Cust.)" value={`₹${totalReceivable.toFixed(0)}`} sub={`${customers.length} Customers`} color="orange" />
              </div>

              {/* LIVE MILK STOCK BALANCE & GALLA SUMMARY BAR */}
              <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-md grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="flex items-center justify-between gap-3 md:border-r md:border-slate-700 md:pr-5">
                  <div>
                    <p className="text-[10px] font-black uppercase text-blue-400 tracking-wider">आज का दूध स्टॉक (Milk Balance)</p>
                    <p className="text-xs font-bold text-slate-300 mt-1">
                      आया: {todayClosing.buyLiters.toFixed(1)}L (AM {todayClosing.buyAM.toFixed(1)} / PM {todayClosing.buyPM.toFixed(1)})
                      <br />
                      बिका: {todayClosing.saleLiters.toFixed(1)}L (AM {todayClosing.saleMilkAM.toFixed(1)} / PM {todayClosing.saleMilkPM.toFixed(1)})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase text-slate-400">बचा हुआ दूध</p>
                    <p className={`text-2xl font-black ${todayClosing.milkLeftLiters >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {todayClosing.milkLeftLiters.toFixed(1)} L
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase text-orange-400 tracking-wider">आज का गल्ला और मुनाफ़ा</p>
                    <p className="text-xs font-bold text-slate-300 mt-1">
                      गल्ला कैश: <span className="text-white font-black">₹{todayClosing.netGallaCash.toFixed(0)}</span> | खर्चा: <span className="text-red-300 font-black">₹{todayClosing.expensesAmt.toFixed(0)}</span>
                    </p>
                    <p className="text-xs font-bold text-slate-300 mt-0.5">
                      शुद्ध मुनाफ़ा (Profit): <span className={todayClosing.netProfit >= 0 ? 'text-green-400 font-black' : 'text-red-400 font-black'}>₹{todayClosing.netProfit.toFixed(0)}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('galla')}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-black shrink-0"
                  >
                    Open Galla →
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h3 className="font-black text-slate-800 text-sm uppercase tracking-wider flex items-center gap-2">
                    <History size={18} className="text-blue-600" /> आज के सारे ट्रांजेक्शन ({todayAllTx.length})
                  </h3>
                  <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto w-full sm:w-auto">
                    {([
                      { id: 'all', label: 'All' },
                      { id: 'paid', label: 'Paid (Cash)' },
                      { id: 'udhar', label: 'Udhar' },
                      { id: 'buy', label: 'Buy' },
                      { id: 'expense', label: 'Kharcha' }
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setTodayTxFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap ${todayTxFilter === f.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600'}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredTodayTx.length === 0 ? (
                    <p className="text-center py-10 text-slate-400 font-bold">आज का कोई ट्रांजेक्शन नहीं मिला।</p>
                  ) : (
                    filteredTodayTx.map((r, i) => {
                      const isSaleTx = r.entryType === 'Sale' || r.entryType === 'ProductSale';
                      const isExpense = r.entryType === 'Expense';
                      const isPaid = r.paymentStatus === 'paid';
                      return (
                        <div key={r.id || i} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                          <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl shrink-0 ${isExpense ? 'bg-red-100 text-red-700' : r.entryType === 'Purchase' ? 'bg-blue-100 text-blue-700' : isSaleTx ? (isPaid ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700') : 'bg-purple-100 text-purple-700'}`}>
                              {isExpense ? <Receipt size={18} /> : r.entryType === 'Purchase' ? <ArrowDownLeft size={18} /> : r.entryType === 'ProductSale' ? <Package size={18} /> : isSaleTx ? <ArrowUpRight size={18} /> : <Wallet size={18} />}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-black text-slate-900 text-sm">{r.personName || r.title}</span>
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${isExpense ? 'bg-red-100 text-red-700' : r.entryType === 'Purchase' ? 'bg-blue-100 text-blue-700' : r.entryType === 'ProductSale' ? 'bg-purple-100 text-purple-700' : r.entryType === 'Sale' ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-700'}`}>
                                  {r.entryType === 'ProductSale' ? 'Items' : isExpense ? 'Kharcha' : r.entryType}
                                </span>
                                {isSaleTx && (
                                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${isPaid ? 'bg-emerald-600 text-white' : 'bg-orange-500 text-white'}`}>
                                    {isPaid ? `PAID (${r.paymentMode || 'Cash'})` : 'UDHAR'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-slate-500 mt-0.5">
                                {r.personPhone ? `${r.personPhone} | ` : ''}
                                {isExpense ? `${r.category} (${r.mode}) ${r.note ? `| ${r.note}` : ''}` : r.liters ? `${r.liters}L @ ₹${r.rate}` : (r.note || r.mode || 'Entry')}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                            <span className={`font-black text-base mr-1 ${isExpense ? 'text-red-600' : 'text-slate-900'}`}>
                              {isExpense ? `- ₹${r.amount}` : `₹${r.amount}`}
                            </span>
                            {isSaleTx && isPaid && (
                              <button
                                onClick={() => openEditTxModal(r, true)}
                                className="bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 px-2.5 py-1.5 rounded-xl text-[11px] font-black"
                              >
                                To Udhar
                              </button>
                            )}
                            {isSaleTx && (
                              <button
                                onClick={() => openEditTxModal(r, false)}
                                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1"
                              >
                                <Edit3 size={12} /> Edit
                              </button>
                            )}
                            {!isExpense ? (
                              <button
                                onClick={() => printReceipt(r, r.entryType)}
                                title="Print Slip"
                                className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-blue-600"
                              >
                                <Printer size={15} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleDeleteExpense(r.id)}
                                title="Delete Expense"
                                className="p-2 bg-red-50 border border-red-200 rounded-xl text-red-600 hover:bg-red-500 hover:text-white"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>            </div>
          )}

          {/* ================= TAB 2: DAILY DELIVERY ROUTE ================= */}
          {activeTab === 'route' && (
            <div className="space-y-5 max-w-6xl mx-auto">
              {/* Route Load Summary Banner */}
              <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-lg">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                  <div>
                    <p className="text-[11px] font-black uppercase text-blue-400 tracking-wider flex items-center gap-1.5">
                      <Truck size={14} /> Daily Milk Delivery ({shift} Shift)
                    </p>
                    <h2 className="text-xl font-black mt-0.5">गाड़ी लोड और रूट लिस्ट</h2>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <input
                      type="date"
                      value={routeDate}
                      onChange={(e) => setRouteDate(e.target.value)}
                      className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-black text-white outline-none"
                    />
                    {routeStats.pendingCount > 0 && (
                      <button
                        onClick={() => setModal('confirm_deliver_all')}
                        className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow"
                      >
                        <Check size={15} /> Deliver All ({routeStats.pendingCount})
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-white/10 p-3 rounded-2xl">
                    <p className="text-[10px] font-black uppercase text-slate-300">Total Load</p>
                    <p className="text-lg md:text-2xl font-black text-blue-300">{routeStats.plannedLoadLiters.toFixed(1)} L</p>
                    <p className="text-[10px] font-bold text-slate-400">{routeStats.totalFixedCustomers} Fixed Houses</p>
                  </div>
                  <div className="bg-white/10 p-3 rounded-2xl">
                    <p className="text-[10px] font-black uppercase text-slate-300">Delivered</p>
                    <p className="text-lg md:text-2xl font-black text-green-400">{routeStats.deliveredLiters.toFixed(1)} L</p>
                    <p className="text-[10px] font-bold text-slate-400">{routeStats.deliveredCount} Done</p>
                  </div>
                  <div className="bg-white/10 p-3 rounded-2xl">
                    <p className="text-[10px] font-black uppercase text-slate-300">Remaining</p>
                    <p className="text-lg md:text-2xl font-black text-orange-400">{routeStats.remainingLiters.toFixed(1)} L</p>
                    <p className="text-[10px] font-bold text-slate-400">{routeStats.pendingCount} Left | {routeStats.absentCount} Naga</p>
                  </div>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto">
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'pending', label: `Pending (${routeStats.pendingCount})` },
                    { id: 'delivered', label: `Done (${routeStats.deliveredCount})` },
                    { id: 'absent', label: `Naga (${routeStats.absentCount})` }
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setRouteFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap ${routeFilter === f.id ? 'bg-blue-600 text-white shadow' : 'text-slate-600'}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 items-center flex-1">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 text-slate-400" size={16} />
                    <input
                      type="text"
                      placeholder="नाम या मोहल्ला सर्च करें..."
                      value={routeSearch}
                      onChange={(e) => setRouteSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    onClick={() => setShowAllInRoute(!showAllInRoute)}
                    className={`px-3 py-2 rounded-xl text-xs font-black border shrink-0 ${showAllInRoute ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                  >
                    {showAllInRoute ? 'All Cust.' : 'Fixed Only'}
                  </button>
                  <button
                    onClick={() => openAddPersonModal('customer')}
                    className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-black shrink-0"
                  >
                    + New
                  </button>
                </div>
              </div>

              {/* Delivery Cards List */}
              <div className="space-y-3">
                {routeCustomers
                  .filter((c) => {
                    const isDelivered = allSales.some((s) => s.personId === c.id && s.date === routeDate && s.shift === shift);
                    const isSkipped = routeSkips.some((k) => k.personId === c.id && k.date === routeDate && k.shift === shift);
                    if (routeFilter === 'pending') return !isDelivered && !isSkipped;
                    if (routeFilter === 'delivered') return isDelivered;
                    if (routeFilter === 'absent') return isSkipped;
                    return true;
                  })
                  .map((c) => {
                    const fixedQty = shift === 'Morning' ? Number(c.morningQty || 0) : Number(c.eveningQty || 0);
                    const rate = Number(c.customRate) || Number(dairySettings.saleRate) || 55;
                    const salesForShift = allSales.filter((s) => s.personId === c.id && s.date === routeDate && s.shift === shift);
                    const isDelivered = salesForShift.length > 0;
                    const latestSale = salesForShift[0];
                    const totalDelivLiters = salesForShift.reduce((s, x) => s + (x.liters || 0), 0);
                    const totalDelivAmt = salesForShift.reduce((s, x) => s + (x.amount || 0), 0);
                    const isSkipped = routeSkips.some((k) => k.personId === c.id && k.date === routeDate && k.shift === shift);

                    return (
                      <div
                        key={c.id}
                        className={`p-4 rounded-3xl border shadow-sm transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${
                          isDelivered
                            ? 'bg-green-50/70 border-green-300'
                            : isSkipped
                            ? 'bg-slate-100 border-slate-300 opacity-80'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white font-black text-xs flex items-center justify-center shrink-0">
                            #{c.routeOrder || '-'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3
                                onClick={() => { setProfilePerson({ ...c, type: 'customer' }); setModal('profile'); }}
                                className="font-black text-slate-900 text-base uppercase cursor-pointer hover:text-blue-600"
                              >
                                {c.name}
                              </h3>
                              {isDelivered && (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-green-600 text-white uppercase">
                                  Delivered: {totalDelivLiters}L (₹{totalDelivAmt.toFixed(0)})
                                </span>
                              )}
                              {isSkipped && !isDelivered && (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-100 text-red-600 uppercase">
                                  Absent / Naga
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-500 mt-0.5">
                              {c.address ? `${c.address} | ` : ''}
                              {fixedQty > 0 ? `Fixed: ${fixedQty}L @ ₹${rate}` : `No Fixed Qty (Rate ₹${rate})`}
                              {` | Bal: ₹${(c.balance || 0).toFixed(0)}`}
                            </p>
                          </div>
                        </div>

                        {/* One-Tap Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                          {!isDelivered && !isSkipped && (
                            <>
                              {fixedQty > 0 ? (
                                <button
                                  onClick={() => handleQuickDeliver(c)}
                                  className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow active:scale-95"
                                >
                                  <Check size={15} /> Delivered ({fixedQty}L)
                                </button>
                              ) : (
                                <button
                                  onClick={() => openEditPersonModal(c, 'customer', false)}
                                  className="flex-1 sm:flex-none bg-blue-50 text-blue-700 border border-blue-200 px-3 py-2.5 rounded-xl text-xs font-black"
                                >
                                  Set Daily Qty
                                </button>
                              )}
                              <button
                                onClick={() => openMilkModal('sell', c, false)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2.5 rounded-xl text-xs font-black flex items-center gap-1 shadow active:scale-95"
                              >
                                <Edit3 size={14} /> +/- Qty
                              </button>
                              <button
                                onClick={() => handleMarkAbsent(c)}
                                className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3.5 py-2.5 rounded-xl text-xs font-black flex items-center gap-1"
                              >
                                <Ban size={14} /> Naga
                              </button>
                            </>
                          )}

                          {isDelivered && latestSale && (
                            <>
                              <button
                                onClick={() => printReceipt(latestSale, 'Sale')}
                                className="bg-white border border-slate-300 text-slate-700 px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                              >
                                <Printer size={14} /> Bill
                              </button>
                              <button
                                onClick={() => openMilkModal('sell', c, false)}
                                className="bg-blue-50 border border-blue-200 text-blue-700 px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                              >
                                <Plus size={14} /> Extra
                              </button>
                              <button
                                onClick={() => handleUndoRouteDelivery(c, latestSale)}
                                className="bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-700 px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                              >
                                <RotateCcw size={14} /> Undo
                              </button>
                            </>
                          )}

                          {isSkipped && !isDelivered && (
                            <button
                              onClick={() => handleUndoAbsent(c)}
                              className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5"
                            >
                              <RotateCcw size={14} /> Undo Naga
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {routeCustomers.length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-3">
                    <Truck size={40} className="mx-auto text-slate-300" />
                    <p className="font-black text-slate-700">इस शिफ्ट ({shift}) के लिए अभी कोई फिक्स ग्राहक सेट नहीं है।</p>
                    <p className="text-xs font-bold text-slate-500 max-w-md mx-auto">
                      नया ग्राहक जोड़ते समय उसका &quot;Morning / Evening Daily Liters&quot; भरें, या पुराने ग्राहकों में सेट करने के लिए &quot;Fixed Only&quot; बटन दबाकर &quot;All Cust.&quot; चुनें।
                    </p>
                    <div className="flex justify-center gap-2 pt-2">
                      <button onClick={() => setShowAllInRoute(true)} className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-black">
                        Show All Customers
                      </button>
                      <button onClick={() => openAddPersonModal('customer')} className="bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-black">
                        + Add Route Customer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB: UDHAR KHATA ================= */}
          {activeTab === 'udhar' && (
            <div className="space-y-5 max-w-6xl mx-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <StatCard
                  label="कुल ग्राहक उधार (लेना है)"
                  value={`₹${totalReceivable.toFixed(0)}`}
                  sub={`${customers.filter((c) => (c.balance || 0) > 0).length} Customers Due`}
                  color="orange"
                />
                <StatCard
                  label="किसानों को देना है"
                  value={`₹${totalPayable.toFixed(0)}`}
                  sub={`${farmers.filter((f) => (f.balance || 0) > 0).length} Farmers Due`}
                  color="red"
                />
                <StatCard
                  label="आज कैश जमा हुआ"
                  value={`₹${allPayments.filter((p) => p.date === todayStr && p.personType === 'customer').reduce((s, x) => s + (x.amount || 0), 0).toFixed(0)}`}
                  sub="Today Received"
                  color="green"
                />
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setUdharSubTab('customers')}
                    className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-black ${udharSubTab === 'customers' ? 'bg-orange-500 text-white shadow' : 'text-slate-600'}`}
                  >
                    ग्राहक उधार (लेना है)
                  </button>
                  <button
                    onClick={() => setUdharSubTab('farmers')}
                    className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-black ${udharSubTab === 'farmers' ? 'bg-red-600 text-white shadow' : 'text-slate-600'}`}
                  >
                    किसान बकाया (देना है)
                  </button>
                </div>

                <div className="flex gap-2 items-center flex-1">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 text-slate-400" size={16} />
                    <input
                      type="text"
                      placeholder="नाम या मोबाइल से खोजें..."
                      value={udharSearch}
                      onChange={(e) => setUdharSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    onClick={() => setUdharOnlyDue(!udharOnlyDue)}
                    className={`px-3 py-2 rounded-xl text-xs font-black border shrink-0 ${udharOnlyDue ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                  >
                    {udharOnlyDue ? 'Due > ₹0' : 'Show All'}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {(udharSubTab === 'customers' ? customers : farmers)
                  .filter((p) => {
                    if (udharOnlyDue && (p.balance || 0) <= 0) return false;
                    if (udharSearch.trim()) {
                      const q = udharSearch.toLowerCase();
                      return (p.name || '').toLowerCase().includes(q) || (p.phone || '').includes(q);
                    }
                    return true;
                  })
                  .sort((a, b) => (b.balance || 0) - (a.balance || 0))
                  .map((p) => {
                    const pType = udharSubTab === 'customers' ? 'customer' : 'farmer';
                    return (
                      <div key={p.id} className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div
                          onClick={() => { setProfilePerson({ ...p, type: pType }); setModal('profile'); }}
                          className="cursor-pointer flex-1"
                        >
                          <div className="flex items-center gap-2">
                            <h3 className="font-black text-slate-900 text-base uppercase hover:text-blue-600">{p.name}</h3>
                            <span className="text-[10px] font-black text-slate-400">#{p.code || '-'}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-500 mt-0.5">
                            {p.phone || 'No Phone'} {p.address ? `| ${p.address}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                          <div className="mr-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase">
                              {pType === 'customer' ? 'उधार बाकी' : 'देना बाकी'}
                            </p>
                            <p className={`text-xl font-black ${pType === 'customer' ? 'text-orange-600' : 'text-red-600'}`}>
                              ₹{(p.balance || 0).toFixed(0)}
                            </p>
                          </div>

                          {pType === 'customer' && (
                            <button
                              onClick={() => {
                                setSelectedPerson(p);
                                setReturnToProfile(false);
                                setUdharForm({ amount: '', note: '' });
                                setModal('udhar_add');
                              }}
                              className="bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 px-3 py-2 rounded-xl text-xs font-black"
                            >
                              + Udhar
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setProfilePerson({ ...p, type: pType });
                              setReturnToProfile(false);
                              setPaymentForm({ amount: '', mode: 'Cash', note: '' });
                              setModal('payment');
                            }}
                            className="bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow"
                          >
                            {pType === 'customer' ? '₹ Jama' : '₹ Pay'}
                          </button>

                          <button
                            onClick={() => shareOnWhatsApp({ ...p, type: pType }, getPersonHistory({ ...p, type: pType }))}
                            className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                            title="WhatsApp Reminder"
                          >
                            <Share2 size={14} /> WhatsApp
                          </button>
                        </div>
                      </div>
                    );
                  })}

                {(udharSubTab === 'customers' ? customers : farmers).filter((p) => !udharOnlyDue || (p.balance || 0) > 0).length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-slate-400 font-bold">
                    अभी किसी का बकाया उधार नहीं है!
                  </div>
                )}
              </div>
            </div>
          )}
          {/* ================= TAB: GALLA CLOSING & EXPENSES ================= */}
          {activeTab === 'galla' && (
            <div className="space-y-5 max-w-6xl mx-auto">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h2 className="font-black text-slate-900 text-base uppercase flex items-center gap-2">
                    <TrendingUp size={18} className="text-blue-600" /> Daily Galla Closing & Profit
                  </h2>
                  <p className="text-xs font-bold text-slate-500">दूध स्टॉक, नकद गल्ला, और दुकान के खर्चे</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={gallaDate}
                    onChange={(e) => setGallaDate(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-black text-slate-900 outline-none"
                  />
                  <button
                    onClick={() => { setExpenseForm({ title: '', category: 'Petrol / Transport', amount: '', mode: 'Cash', note: '' }); setModal('add_expense'); }}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1 shadow"
                  >
                    <Plus size={15} /> Add Kharcha
                  </button>
                  <button
                    onClick={() => printGallaClosing(gallaStats)}
                    className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow"
                  >
                    <Printer size={15} /> Print Closing
                  </button>
                </div>
              </div>

              {/* 1. MILK STOCK BALANCE */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="font-black text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                  <Droplets size={16} className="text-blue-600" /> Milk Stock Balance ({formatDate(gallaDate)})
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl">
                    <p className="text-[10px] font-black uppercase text-blue-700">दूध आया (Buy)</p>
                    <p className="text-xl md:text-2xl font-black text-blue-900 mt-1">{gallaStats.buyLiters.toFixed(1)} L</p>
                    <p className="text-[11px] font-bold text-blue-700">AM: {gallaStats.buyAM.toFixed(1)}L | PM: {gallaStats.buyPM.toFixed(1)}L</p>
                  </div>
                  <div className="p-4 bg-green-50 border border-green-200 rounded-2xl">
                    <p className="text-[10px] font-black uppercase text-green-700">दूध बिका (Sale)</p>
                    <p className="text-xl md:text-2xl font-black text-green-900 mt-1">{gallaStats.saleLiters.toFixed(1)} L</p>
                    <p className="text-[11px] font-bold text-green-700">AM: {gallaStats.saleMilkAM.toFixed(1)}L | PM: {gallaStats.saleMilkPM.toFixed(1)}L</p>
                  </div>
                  <div className={`p-4 border rounded-2xl ${gallaStats.milkLeftLiters >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                    <p className="text-[10px] font-black uppercase text-slate-600">बचा हुआ दूध</p>
                    <p className={`text-xl md:text-2xl font-black mt-1 ${gallaStats.milkLeftLiters >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {gallaStats.milkLeftLiters.toFixed(1)} L
                    </p>
                    <p className="text-[11px] font-bold text-slate-500">दही / पनीर / खोया स्टॉक</p>
                  </div>
                </div>
              </div>

              {/* 2. GALLA CASH FLOW & BUSINESS PROFIT */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                  <h3 className="font-black text-slate-800 text-xs uppercase tracking-wider">गल्ला कैश हिसाब (Cash In Hand)</h3>
                  <div className="space-y-2 text-sm font-bold">
                    <div className="flex justify-between text-slate-600"><span>नकद/UPI बिक्री (+):</span><span className="text-green-700">+ ₹{gallaStats.paidSalesAmt.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>ग्राहक उधार जमा (+):</span><span className="text-green-700">+ ₹{gallaStats.custJamaAmt.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>किसानों को पेमेंट (-):</span><span className="text-red-600">- ₹{gallaStats.farmerPaidAmt.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>दुकान का खर्चा (-):</span><span className="text-red-600">- ₹{gallaStats.expensesAmt.toFixed(0)}</span></div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-lg font-black">
                      <span>गल्ले में बचा कैश:</span>
                      <span className={gallaStats.netGallaCash >= 0 ? 'text-green-700' : 'text-red-600'}>₹{gallaStats.netGallaCash.toFixed(0)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                  <h3 className="font-black text-slate-800 text-xs uppercase tracking-wider">आज का शुद्ध मुनाफ़ा (Net Business Profit)</h3>
                  <div className="space-y-2 text-sm font-bold">
                    <div className="flex justify-between text-slate-600"><span>कुल बिक्री (Cash + Udhar):</span><span className="text-blue-700">₹{gallaStats.totalSalesValue.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>जिसमें उधार गया:</span><span className="text-orange-600">₹{gallaStats.udharSalesAmt.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>दूध खरीद लागत (-):</span><span className="text-red-600">- ₹{gallaStats.buyAmt.toFixed(0)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>दुकान का खर्चा (-):</span><span className="text-red-600">- ₹{gallaStats.expensesAmt.toFixed(0)}</span></div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-lg font-black">
                      <span>असली मुनाफ़ा (Net Profit):</span>
                      <span className={gallaStats.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>₹{gallaStats.netProfit.toFixed(0)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. EXPENSES LIST FOR SELECTED DATE */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="font-black text-slate-800 text-xs uppercase tracking-wider">
                 खर्चों की लिस्ट ({formatDate(gallaDate)}) — Total: ₹{gallaStats.expensesAmt.toFixed(0)}
                </h3>
                {gallaStats.dayExpenses.length === 0 ? (
                  <p className="text-center py-8 text-slate-400 font-bold text-sm">इस तारीख को कोई खर्चा दर्ज नहीं हुआ है।</p>
                ) : (
                  <div className="space-y-2">
                    {sortDesc(gallaStats.dayExpenses).map((ex) => (
                      <div key={ex.id} className="flex justify-between items-center p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                        <div>
                          <p className="font-black text-slate-900 text-sm">{ex.title}</p>
                          <p className="text-xs font-bold text-slate-500">{ex.category} | {ex.mode} {ex.note ? `| ${ex.note}` : ''}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-red-600 text-base">- ₹{ex.amount}</span>
                          <button
                            onClick={() => handleDeleteExpense(ex.id)}
                            className="p-2 bg-red-50 hover:bg-red-500 text-red-600 hover:text-white rounded-xl"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          {/* ================= TAB: PRODUCTS & STOCK ================= */}
          {activeTab === 'products' && (
            <div className="space-y-5 max-w-6xl mx-auto">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h2 className="font-black text-slate-900 text-base uppercase">Dairy Products (पनीर, खोया, क्रीम, मटर)</h2>
                  <p className="text-xs font-bold text-slate-500">यहाँ अपने सारे आइटम और उनका स्टॉक सेव करें</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={openProductSaleModal}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow"
                  >
                    <ShoppingCart size={15} /> Sell Items
                  </button>
                  <button
                    onClick={() => { setProductForm({ id: '', name: '', unit: 'Kg', price: '', stock: '' }); setModal('add_product'); }}
                    className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow"
                  >
                    <Plus size={15} /> Add Item
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {allProducts.map((prod) => (
                  <div key={prod.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 uppercase">Per {prod.unit}</span>
                        <h3 className="font-black text-slate-900 text-lg uppercase mt-1.5">{prod.name}</h3>
                        <p className="text-xl font-black text-green-600 mt-1">₹{prod.price} <span className="text-xs text-slate-400">/ {prod.unit}</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase">Stock</p>
                        <p className={`text-lg font-black ${prod.stock <= 2 ? 'text-red-600' : 'text-slate-900'}`}>
                          {prod.stock} {prod.unit}
                        </p>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex gap-2">
                      <button
                        onClick={() => {
                          setProductForm({ id: prod.id, name: prod.name, unit: prod.unit, price: String(prod.price), stock: String(prod.stock) });
                          setModal('add_product');
                        }}
                        className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1"
                      >
                        <Edit3 size={14} /> Edit / Stock
                      </button>
                      <button
                        onClick={async () => {
                          await deleteDoc(doc(db, 'dairy_products', prod.id));
                          showToast('प्रोडक्ट हटा दिया गया!');
                        }}
                        className="bg-red-50 hover:bg-red-500 text-red-500 hover:text-white px-3 py-2 rounded-xl text-xs font-black transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {allProducts.length === 0 && (
                <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 font-bold">
                  अभी कोई प्रोडक्ट नहीं जुड़ा है। ऊपर &quot;+ Add Item&quot; से Paneer, Khoya, Frozen Matar आदि जोड़ें।
                </div>
              )}
            </div>
          )}
          {/* ================= TAB 3 & 4: FARMERS / CUSTOMERS ================= */}
          {(activeTab === 'farmers' || activeTab === 'customers') && (
            <div className="space-y-4 max-w-6xl mx-auto">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-3.5 text-slate-400" size={18} />
                  <input
                    type="text"
                    placeholder={activeTab === 'farmers' ? 'किसान का नाम या नंबर सर्च करें...' : 'ग्राहक का नाम या नंबर सर्च करें...'}
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  onClick={() => openAddPersonModal(activeTab === 'farmers' ? 'farmer' : 'customer')}
                  className={`${activeTab === 'farmers' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'} text-white px-5 py-3 rounded-xl text-xs font-black uppercase shadow-md flex items-center justify-center gap-2 shrink-0`}
                >
                  <UserPlus size={16} /> {activeTab === 'farmers' ? 'Add New Farmer' : 'Add New Customer'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(activeTab === 'farmers' ? farmers : sortedCustomersByRoute)
                  .filter((p) =>
                    p.name.toLowerCase().includes(listSearch.toLowerCase()) ||
                    (p.phone || '').includes(listSearch) ||
                    (p.code || '').toLowerCase().includes(listSearch.toLowerCase())
                  )
                  .map((p) => {
                    const type = activeTab === 'farmers' ? 'farmer' : 'customer';
                    return (
                      <div
                        key={p.id}
                        className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div
                          onClick={() => { setProfilePerson({ ...p, type }); setModal('profile'); }}
                          className="cursor-pointer"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                {type === 'customer' ? `Route #${p.routeOrder || '-'} | Code: #${p.code || '-'}` : `Code: #${p.code || '-'}`}
                              </span>
                              <h3 className="font-black text-slate-900 text-lg uppercase leading-tight mt-0.5">{p.name}</h3>
                              <p className="text-xs font-bold text-slate-500 flex items-center gap-1 mt-1">
                                <Phone size={12} /> {p.phone || 'No Phone'}
                              </p>
                              {type === 'customer' && (p.morningQty > 0 || p.eveningQty > 0) && (
                                <div className="flex gap-1.5 mt-2">
                                  {p.morningQty > 0 && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">AM: {p.morningQty}L</span>}
                                  {p.eveningQty > 0 && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">PM: {p.eveningQty}L</span>}
                                </div>
                              )}
                            </div>
                            <span className="p-2 bg-slate-100 rounded-xl text-slate-600"><ChevronRight size={18} /></span>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
                          <div onClick={() => { setProfilePerson({ ...p, type }); setModal('profile'); }} className="cursor-pointer">
                            <p className="text-[10px] font-black text-slate-400 uppercase">
                              {type === 'farmer' ? 'Payable Balance' : 'Due Balance'}
                            </p>
                            <p className={`text-xl font-black ${type === 'farmer' ? 'text-red-600' : 'text-orange-600'}`}>
                              ₹{(p.balance || 0).toFixed(0)}
                            </p>
                          </div>
                          <button
                            onClick={() => openMilkModal(type === 'farmer' ? 'buy' : 'sell', p, false)}
                            className={`${type === 'farmer' ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white' : 'bg-green-50 text-green-700 border-green-200 hover:bg-green-600 hover:text-white'} border px-3.5 py-2 rounded-xl text-xs font-black transition-colors`}
                          >
                            {type === 'farmer' ? '+ Buy' : '+ Sell'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {(activeTab === 'farmers' ? farmers : customers).length === 0 && (
                <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400 font-bold">
                  कोई डेटा नहीं मिला। ऊपर &quot;{activeTab === 'farmers' ? 'Add New Farmer' : 'Add New Customer'}&quot; बटन दबाकर जोड़ें।
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 5: REPORTS ================= */}
          {activeTab === 'reports' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-3">
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto">
                  {(['today', 'yesterday', 'month', 'custom'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setReportFilter(f)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-black uppercase ${reportFilter === f ? 'bg-blue-600 text-white shadow' : 'text-slate-600'}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {reportFilter === 'custom' && (
                  <div className="flex items-center gap-2">
                    <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900" />
                    <span className="text-xs font-bold text-slate-500">To</span>
                    <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900" />
                  </div>
                )}

                <button
                  onClick={() => exportReportCSV(reportData)}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow"
                >
                  <Download size={15} /> Export Excel/CSV
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard label="Buy Milk" value={`${reportData.filter((r) => r.entryType === 'Purchase').reduce((s, r) => s + r.liters, 0).toFixed(1)} L`} color="blue" />
                <StatCard label="Buy Amount" value={`₹${reportData.filter((r) => r.entryType === 'Purchase').reduce((s, r) => s + r.amount, 0).toFixed(0)}`} color="red" />
                <StatCard label="Sale Milk" value={`${reportData.filter((r) => r.entryType === 'Sale').reduce((s, r) => s + r.liters, 0).toFixed(1)} L`} color="green" />
                <StatCard label="Sale Amount" value={`₹${reportData.filter((r) => r.entryType === 'Sale').reduce((s, r) => s + r.amount, 0).toFixed(0)}`} color="orange" />
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[620px]">
                  <thead className="bg-slate-900 text-white text-xs uppercase">
                    <tr>
                      <th className="p-4">Date & Shift</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Name</th>
                      <th className="p-4">Liters / Fat</th>
                      <th className="p-4">Rate</th>
                      <th className="p-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-bold text-slate-700">
                    {reportData.length === 0 ? (
                      <tr><td colSpan={6} className="p-8 text-center text-slate-400">इस समय का कोई रिकॉर्ड नहीं है।</td></tr>
                    ) : (
                      reportData.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50">
                          <td className="p-4">{formatDate(r.date)} <span className="text-xs text-slate-400">({r.shift})</span></td>
                          <td className="p-4">
                            <span className={`text-[10px] font-black px-2 py-1 rounded-full uppercase ${r.entryType === 'Purchase' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                              {r.entryType}
                            </span>
                          </td>
                          <td className="p-4 text-slate-900">{r.personName}</td>
                          <td className="p-4">{r.entryType === 'ProductSale' ? (r.note || 'Products') : `${r.liters} L ${r.fat ? `(${r.fat}% Fat)` : ''}`}</td>
                          <td className="p-4">{r.entryType === 'ProductSale' ? (r.paymentMode || '-') : `₹${r.rate}`}</td>
                          <td className="p-4 text-right font-black text-slate-900">₹{r.amount}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= TAB 6: SETTINGS ================= */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl mx-auto bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <h2 className="text-xl font-black text-slate-900 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Settings className="text-blue-600" /> Dairy Branding & Rate Settings
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Dairy Name (बिल पर छपेगा)</label>
                    <input
                      type="text"
                      value={dairySettings.name}
                      onChange={(e) => setDairySettings({ ...dairySettings, name: toTitleCase(e.target.value) })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Dairy Mobile Number</label>
                    <input
                      type="tel"
                      value={dairySettings.phone}
                      onChange={(e) => setDairySettings({ ...dairySettings, phone: e.target.value })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Dairy Address</label>
                    <textarea
                      value={dairySettings.address}
                      onChange={(e) => setDairySettings({ ...dairySettings, address: toTitleCase(e.target.value) })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-blue-500 h-24"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase flex items-center gap-1">
                      <QrCode size={14} /> UPI ID (Bill QR Code के लिए)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 9876543210@ybl"
                      value={dairySettings.upiId || ''}
                      onChange={(e) => setDairySettings({ ...dairySettings, upiId: e.target.value })}
                      className="w-full mt-1 p-3 bg-blue-50 border-2 border-blue-200 rounded-xl font-mono font-bold text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-blue-50 border-2 border-blue-200 rounded-2xl">
                    <label className="text-xs font-black text-blue-700 uppercase">Purchase Fat Rate (₹ per 1% Fat)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={dairySettings.fatRate}
                      onChange={(e) => setDairySettings({ ...dairySettings, fatRate: Number(e.target.value) })}
                      className="w-full mt-2 p-3 bg-white border border-blue-200 rounded-xl font-black text-2xl text-blue-700 outline-none"
                    />
                    <p className="text-[11px] font-bold text-blue-600 mt-1.5">उदाहरण: अगर 6.5 है तो 6 Fat का रेट ₹39/Ltr बनेगा।</p>
                  </div>

                  <div className="p-4 bg-green-50 border-2 border-green-200 rounded-2xl">
                    <label className="text-xs font-black text-green-700 uppercase">Default Sale Rate (₹ per Liter)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={dairySettings.saleRate}
                      onChange={(e) => setDairySettings({ ...dairySettings, saleRate: Number(e.target.value) })}
                      className="w-full mt-2 p-3 bg-white border border-green-200 rounded-xl font-black text-2xl text-green-700 outline-none"
                    />
                  </div>

                  <div className="p-4 bg-slate-50 border-2 border-slate-200 rounded-2xl">
                    <label className="text-xs font-black text-slate-600 uppercase">Thermal Printer Size</label>
                    <select
                      value={dairySettings.paperSize || '80mm'}
                      onChange={(e) => setDairySettings({ ...dairySettings, paperSize: e.target.value })}
                      className="w-full mt-2 p-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                    >
                      <option value="80mm">80mm Thermal Printer (Standard)</option>
                      <option value="58mm">58mm Thermal Printer (Mini)</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                onClick={async () => {
                  await setDoc(doc(db, 'dairy_configs', user.uid), { ...dairySettings, shopId: user.uid, ownerEmail: user.email || '' }, { merge: true });
                  showToast('डेयरी सेटिंग्स क्लाउड में सेव हो गईं!');
                }}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black uppercase tracking-wider shadow-lg transition-all"
              >
                Save All Settings
              </button>

              <button
                onClick={() => signOut(auth)}
                className="md:hidden w-full py-3 bg-red-50 border border-red-200 text-red-600 rounded-2xl font-black text-xs uppercase"
              >
                Logout From App
              </button>
            </div>
          )}
        </main>
      </div>

     {/* --- MOBILE BOTTOM NAVIGATION --- */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 grid grid-cols-7 py-2 px-0.5 z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <MobBtn active={activeTab === 'dashboard'} icon={<LayoutDashboard size={18} />} label="Home" onClick={() => setActiveTab('dashboard')} />
        <MobBtn active={activeTab === 'route'} icon={<Truck size={18} />} label="Route" onClick={() => setActiveTab('route')} />
        <MobBtn active={activeTab === 'udhar'} icon={<Wallet size={18} />} label="Udhar" onClick={() => setActiveTab('udhar')} />
        <MobBtn active={activeTab === 'farmers'} icon={<Users size={18} />} label="Kisan" onClick={() => { setActiveTab('farmers'); setListSearch(''); }} />
        <MobBtn active={activeTab === 'customers'} icon={<ShoppingCart size={18} />} label="Cust." onClick={() => { setActiveTab('customers'); setListSearch(''); }} />
        <MobBtn active={activeTab === 'reports'} icon={<BarChart3 size={18} />} label="Report" onClick={() => setActiveTab('reports')} />
        <MobBtn active={activeTab === 'settings'} icon={<Settings size={18} />} label="Setup" onClick={() => setActiveTab('settings')} />
      </nav>

      {/* ======================================================== */}
      {/* MODAL 1: ADD FARMER / ADD CUSTOMER / EDIT PERSON FORM    */}
      {/* ======================================================== */}
      {(modal === 'add_farmer' || modal === 'add_customer' || modal === 'edit_person') && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className={`p-5 text-white flex justify-between items-center shrink-0 ${modal === 'add_farmer' ? 'bg-blue-600' : modal === 'add_customer' ? 'bg-green-600' : 'bg-slate-900'}`}>
              <div>
                <p className="text-[10px] font-black uppercase opacity-75">
                  {modal === 'edit_person' ? 'Update Details' : 'New Registration'}
                </p>
                <h3 className="text-lg font-black uppercase">
                  {modal === 'add_farmer' ? 'Add New Farmer (किसान)' : modal === 'add_customer' ? 'Add New Customer (ग्राहक)' : `Edit ${profilePerson?.name}`}
                </h3>
              </div>
              <button onClick={() => setModal(modal === 'edit_person' && returnToProfile ? 'profile' : null)} className="p-2 bg-white/20 rounded-full hover:bg-white/30">
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => modal === 'edit_person' ? handleUpdatePerson(e) : handleSaveNewPerson(e, modal === 'add_farmer' ? 'farmer' : 'customer')}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="पूरा नाम लिखें..."
                  value={personForm.name}
                  onChange={(e) => setPersonForm({ ...personForm, name: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Mobile Number</label>
                  <input
                    type="tel"
                    maxLength={10}
                    placeholder="10 Digit No."
                    value={personForm.phone}
                    onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value.replace(/\D/g, '') })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">ID / Code</label>
                  <input
                    type="text"
                    placeholder="Auto if blank"
                    value={personForm.code}
                    onChange={(e) => setPersonForm({ ...personForm, code: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {(modal === 'add_customer' || (modal === 'edit_person' && profilePerson?.type === 'customer')) && (
                <>
                  <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl space-y-3">
                    <p className="text-[11px] font-black text-blue-700 uppercase">Daily Delivery Route Settings (रोज़ का दूध)</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-black text-slate-600 uppercase">Route No.</label>
                        <input
                          type="number"
                          placeholder="1, 2, 3"
                          value={personForm.routeOrder}
                          onChange={(e) => setPersonForm({ ...personForm, routeOrder: e.target.value })}
                          className="w-full mt-1 p-2.5 bg-white border border-blue-200 rounded-xl font-black text-slate-900 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-orange-600 uppercase">AM Liters</label>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="0.0"
                          value={personForm.morningQty}
                          onChange={(e) => setPersonForm({ ...personForm, morningQty: e.target.value })}
                          className="w-full mt-1 p-2.5 bg-white border border-orange-200 rounded-xl font-black text-slate-900 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-blue-600 uppercase">PM Liters</label>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="0.0"
                          value={personForm.eveningQty}
                          onChange={(e) => setPersonForm({ ...personForm, eveningQty: e.target.value })}
                          className="w-full mt-1 p-2.5 bg-white border border-blue-200 rounded-xl font-black text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Special Sale Rate (₹/Ltr Optional)</label>
                    <input
                      type="number"
                      placeholder={`Default: ₹${dairySettings.saleRate}`}
                      value={personForm.customRate}
                      onChange={(e) => setPersonForm({ ...personForm, customRate: e.target.value })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-green-500"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Village / Gali / Address</label>
                <input
                  type="text"
                  placeholder="गाँव या मोहल्ला..."
                  value={personForm.address}
                  onChange={(e) => setPersonForm({ ...personForm, address: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                className={`w-full py-4 text-white rounded-xl font-black uppercase tracking-wider shadow-lg ${modal === 'add_farmer' ? 'bg-blue-600 hover:bg-blue-700' : modal === 'add_customer' ? 'bg-green-600 hover:bg-green-700' : 'bg-slate-900 hover:bg-slate-800'}`}
              >
                {modal === 'edit_person' ? 'Update Profile' : 'Save Details'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: MILK BUY / SELL POPUP FORM                      */}
      {/* ======================================================== */}
      {(modal === 'buy' || modal === 'sell') && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className={`p-5 text-white flex justify-between items-center ${modal === 'buy' ? 'bg-blue-600' : 'bg-green-600'}`}>
              <div>
                <p className="text-[10px] font-black uppercase opacity-80">{shift} Shift Entry</p>
                <h3 className="text-xl font-black uppercase">
                  {modal === 'buy' ? 'Milk Purchase (किसान से दूध लें)' : 'Milk Sale (ग्राहक को दूध बेचें)'}
                </h3>
              </div>
              <button onClick={() => setModal(returnToProfile && profilePerson ? 'profile' : null)} className="p-2 bg-white/20 rounded-full hover:bg-white/30">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="relative">
                <label className="text-xs font-black text-slate-600 uppercase">
                  {modal === 'buy' ? 'Select Farmer *' : 'Select Customer *'}
                </label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    placeholder="नाम, कोड या मोबाइल से खोजें..."
                    value={personSearch}
                    onChange={(e) => {
                      setPersonSearch(e.target.value);
                      setSelectedPerson(null);
                    }}
                    className="w-full p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => openAddPersonModal(modal === 'buy' ? 'farmer' : 'customer')}
                    className="px-4 bg-slate-900 text-white rounded-xl font-black text-xs shrink-0"
                  >
                    + New
                  </button>
                </div>

                {!selectedPerson && (
                  <div className="mt-1.5 max-h-36 overflow-y-auto bg-white border-2 border-slate-200 rounded-xl divide-y divide-slate-100 shadow-lg">
                    {(modal === 'buy' ? farmers : customers)
                      .filter((p) =>
                        p.name.toLowerCase().includes(personSearch.toLowerCase()) ||
                        (p.phone || '').includes(personSearch) ||
                        (p.code || '').toLowerCase().includes(personSearch.toLowerCase())
                      )
                      .map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedPerson(p);
                            setPersonSearch(p.name);
                            if (modal === 'sell') {
                              const defQty = shift === 'Morning' ? p.morningQty : p.eveningQty;
                              setMilkForm((prev) => ({
                                ...prev,
                                liters: defQty ? String(defQty) : prev.liters,
                                rate: String(p.customRate || dairySettings.saleRate || 55)
                              }));
                            }
                          }}
                          className="p-3 hover:bg-blue-50 cursor-pointer flex justify-between items-center"
                        >
                          <span className="font-black text-slate-900 text-sm">{p.name}</span>
                          <span className="text-xs font-bold text-slate-500">#{p.code} {p.phone ? `| ${p.phone}` : ''}</span>
                        </div>
                      ))}
                    {(modal === 'buy' ? farmers : customers).length === 0 && (
                      <div className="p-3 text-xs font-bold text-slate-400 text-center">कोई नाम नहीं मिला। &quot;+ New&quot; से जोड़ें।</div>
                    )}
                  </div>
                )}

                {selectedPerson && (
                  <p className="text-xs font-black text-blue-600 mt-1.5">
                    Selected: {selectedPerson.name} (Current Bal: ₹{(selectedPerson.balance || 0).toFixed(0)})
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Liters (मात्रा) *</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="0.0"
                    value={milkForm.liters}
                    onChange={(e) => setMilkForm({ ...milkForm, liters: e.target.value })}
                    className="w-full mt-1 p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-2xl text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>

                {modal === 'buy' ? (
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Fat % *</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0.0"
                      value={milkForm.fat}
                      onChange={(e) => setMilkForm({ ...milkForm, fat: e.target.value })}
                      className="w-full mt-1 p-3.5 bg-orange-50 border-2 border-orange-200 rounded-xl font-black text-2xl text-orange-700 outline-none focus:border-orange-500"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Sale Rate (₹/L) *</label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder={String(dairySettings.saleRate)}
                      value={milkForm.rate}
                      onChange={(e) => setMilkForm({ ...milkForm, rate: e.target.value })}
                      className="w-full mt-1 p-3.5 bg-green-50 border-2 border-green-200 rounded-xl font-black text-2xl text-green-700 outline-none focus:border-green-500"
                    />
                  </div>
                )}
              </div>

              {modal === 'buy' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">SNF % (Optional)</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="8.5"
                      value={milkForm.snf}
                      onChange={(e) => setMilkForm({ ...milkForm, snf: e.target.value })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Note (Optional)</label>
                    <input
                      type="text"
                      placeholder="Cow / Buffalo"
                      value={milkForm.note}
                      onChange={(e) => setMilkForm({ ...milkForm, note: toTitleCase(e.target.value) })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="bg-slate-900 text-white p-4 rounded-2xl flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">Rate Per Liter</p>
                  <p className="text-xl font-black">
                    ₹{(modal === 'buy'
                      ? (Number(milkForm.fat) || 0) * (Number(dairySettings.fatRate) || 6.5)
                      : Number(milkForm.rate) || Number(dairySettings.saleRate) || 55
                    ).toFixed(2)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase text-slate-400">Total Amount</p>
                  <p className="text-2xl font-black text-green-400">
                    ₹{(
                      (Number(milkForm.liters) || 0) *
                      (modal === 'buy'
                        ? (Number(milkForm.fat) || 0) * (Number(dairySettings.fatRate) || 6.5)
                        : Number(milkForm.rate) || Number(dairySettings.saleRate) || 55)
                    ).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveMilkEntry(modal === 'buy' ? 'buy' : 'sell', false)}
                  className="py-3.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-black text-sm uppercase flex items-center justify-center gap-1.5"
                >
                  <Save size={16} /> Save Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveMilkEntry(modal === 'buy' ? 'buy' : 'sell', true)}
                  className={`py-3.5 text-white rounded-xl font-black text-sm uppercase flex items-center justify-center gap-1.5 shadow-lg ${modal === 'buy' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'}`}
                >
                  <Printer size={16} /> Save & Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: CASH PAYMENT / RECEIVE FORM                     */}
      {/* ======================================================== */}
      {modal === 'payment' && profilePerson && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-5 bg-purple-700 text-white flex justify-between items-center">
              <div>
                <p className="text-[10px] font-black uppercase opacity-80">{profilePerson.name}</p>
                <h3 className="text-lg font-black uppercase">
                  {profilePerson.type === 'farmer' ? 'Pay Cash to Farmer (पैसे दें)' : 'Receive Cash (पैसे जमा करें)'}
                </h3>
              </div>
              <button onClick={() => setModal(returnToProfile ? 'profile' : null)} className="p-2 bg-white/20 rounded-full"><X size={18} /></button>
            </div>

            <form onSubmit={handleSavePayment} className="p-6 space-y-4">
              <div className="p-3 bg-slate-100 rounded-xl flex justify-between items-center">
                <span className="text-xs font-black text-slate-600 uppercase">Current Balance:</span>
                <span className="text-lg font-black text-slate-900">₹{(profilePerson.balance || 0).toFixed(2)}</span>
              </div>

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.5"
                  required
                  placeholder="0.00"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  className="w-full mt-1 p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-2xl text-slate-900 outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Payment Mode</label>
                  <select
                    value={paymentForm.mode}
                    onChange={(e) => setPaymentForm({ ...paymentForm, mode: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                  >
                    <option value="Cash">Cash (नकद)</option>
                    <option value="UPI">UPI / PhonePe</option>
                    <option value="Bank">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Note</label>
                  <input
                    type="text"
                    placeholder="Optional note"
                    value={paymentForm.note}
                    onChange={(e) => setPaymentForm({ ...paymentForm, note: toTitleCase(e.target.value) })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                  />
                </div>
              </div>

              <button type="submit" className="w-full py-4 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-black uppercase shadow-lg">
                Save Payment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3B: ADD EXTRA UDHAR (GHEE / PANEER / CASH)         */}
      {/* ======================================================== */}
      {modal === 'udhar_add' && selectedPerson && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-5 bg-orange-600 text-white flex justify-between items-center">
              <div>
                <p className="text-[10px] font-black uppercase opacity-80">{selectedPerson.name}</p>
                <h3 className="text-lg font-black uppercase">Add Extra Udhar (नकद / घी / पनीर)</h3>
              </div>
              <button onClick={() => setModal(returnToProfile ? 'profile' : null)} className="p-2 bg-white/20 rounded-full">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveExtraUdhar} className="p-6 space-y-4">
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl flex justify-between items-center">
                <span className="text-xs font-black text-orange-800 uppercase">Current Udhar:</span>
                <span className="text-lg font-black text-orange-700">₹{(selectedPerson.balance || 0).toFixed(2)}</span>
              </div>

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Udhar Amount (₹) *</label>
                <input
                  type="number"
                  step="1"
                  required
                  placeholder="0.00"
                  value={udharForm.amount}
                  onChange={(e) => setUdharForm({ ...udharForm, amount: e.target.value })}
                  className="w-full mt-1 p-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-2xl text-slate-900 outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">किस चीज़ का उधार? (Note)</label>
                <input
                  type="text"
                  placeholder="जैसे: 1kg घी, पनीर, या नकद उधार"
                  value={udharForm.note}
                  onChange={(e) => setUdharForm({ ...udharForm, note: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-orange-500"
                />
              </div>

              <button type="submit" className="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-black uppercase shadow-lg">
                Save Udhar Entry
              </button>
            </form>
          </div>
        </div>
      )}
      {/* ======================================================== */}
      {/* MODAL 3C: ADD / EDIT DAIRY PRODUCT                       */}
      {/* ======================================================== */}
      {modal === 'add_product' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-5 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="text-lg font-black uppercase">{productForm.id ? 'Edit Product' : 'Add New Product'}</h3>
              <button onClick={() => setModal(null)} className="p-2 bg-white/20 rounded-full"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paneer, Khoya, Frozen Matar"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-purple-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Unit</label>
                  <select
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                  >
                    <option value="Kg">Kg</option>
                    <option value="Gm">Gm</option>
                    <option value="Pkt">Packet</option>
                    <option value="Ltr">Ltr</option>
                    <option value="Pc">Piece</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="360"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Stock</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="10"
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-slate-900 outline-none"
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-black uppercase shadow-lg">
                Save Product
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3D: SELL DAIRY PRODUCTS (MULTI-ITEM CART)          */}
      {/* ======================================================== */}
      {modal === 'product_sell' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="p-5 bg-purple-700 text-white flex justify-between items-center shrink-0">
              <div>
                <p className="text-[10px] font-black uppercase opacity-80">Counter / Customer Sale</p>
                <h3 className="text-lg font-black uppercase">Sell Paneer, Khoya, Matar & Items</h3>
              </div>
              <button onClick={() => setModal(null)} className="p-2 bg-white/20 rounded-full"><X size={18} /></button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Quick Product Picker */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-black text-slate-600 uppercase">Tap Item to Add:</label>
                  <button
                    onClick={() => { setProductForm({ id: '', name: '', unit: 'Kg', price: '', stock: '' }); setModal('add_product'); }}
                    className="text-xs font-black text-purple-600 hover:underline"
                  >
                    + Add New Item
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                  {allProducts.map((prod) => (
                    <button
                      type="button"
                      key={prod.id}
                      onClick={() => addToProductCart(prod)}
                      className="p-2.5 bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-400 rounded-xl text-left transition-all"
                    >
                      <p className="font-black text-slate-900 text-xs truncate">{prod.name}</p>
                      <p className="text-[11px] font-bold text-purple-700">₹{prod.price}/{prod.unit} <span className="text-slate-400">({prod.stock})</span></p>
                    </button>
                  ))}
                  {allProducts.length === 0 && (
                    <p className="col-span-3 text-xs font-bold text-slate-400 text-center py-4">पहले &quot;+ Add New Item&quot; से आइटम जोड़ें।</p>
                  )}
                </div>
              </div>

              {/* Cart Items */}
              {productCart.length > 0 && (
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                  {productCart.map((cItem, idx) => (
                    <div key={cItem.id} className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                      <div className="flex-1 min-w-0">
                        <p className="font-black text-slate-900 text-xs truncate">{cItem.name} ({cItem.unit})</p>
                        <p className="text-[11px] font-bold text-slate-500">₹{cItem.price}/{cItem.unit}</p>
                      </div>
                      <input
                        type="number"
                        step="0.05"
                        value={cItem.qty}
                        onChange={(e) => setProductCart((prev) => prev.map((x, i) => i === idx ? { ...x, qty: e.target.value } : x))}
                        className="w-20 p-1.5 bg-slate-50 border border-slate-300 rounded-lg font-black text-center text-sm text-slate-900"
                      />
                      <span className="font-black text-slate-900 text-sm w-16 text-right">₹{(Number(cItem.qty || 0) * Number(cItem.price)).toFixed(0)}</span>
                      <button
                        type="button"
                        onClick={() => setProductCart((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200 px-1">
                    <span className="font-black text-slate-600 text-xs uppercase">Grand Total:</span>
                    <span className="font-black text-xl text-purple-700">
                      ₹{productCart.reduce((s, i) => s + Number(i.price) * Number(i.qty || 0), 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Payment Status: Cash/UPI vs Udhar */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setProductPayStatus('paid')}
                  className={`py-2.5 rounded-xl text-xs font-black border ${productPayStatus === 'paid' ? 'bg-green-600 text-white border-green-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  ✓ Paid (Cash / UPI)
                </button>
                <button
                  type="button"
                  onClick={() => setProductPayStatus('udhar')}
                  className={`py-2.5 rounded-xl text-xs font-black border ${productPayStatus === 'udhar' ? 'bg-orange-600 text-white border-orange-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  Udhar (खाते में जोड़ें)
                </button>
              </div>

              {productPayStatus === 'paid' && (
                <div className="flex gap-2">
                  {(['Cash', 'UPI'] as const).map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setProductPayMode(m)}
                      className={`flex-1 py-2 rounded-xl text-xs font-black border ${productPayMode === m ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {/* Customer Search / Walk-in Details */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-600 uppercase">
                  Customer ({productPayStatus === 'paid' ? 'Optional - Walk-in' : 'Select or Type Name *'})
                </label>
                <input
                  type="text"
                  placeholder="पुराना ग्राहक सर्च करें (या नीचे नया नाम लिखें)..."
                  value={personSearch}
                  onChange={(e) => { setPersonSearch(toTitleCase(e.target.value)); setSelectedPerson(null); }}
                  className="w-full p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-purple-500"
                />
                {personSearch && !selectedPerson && (
                  <div className="max-h-28 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y">
                    {customers
                      .filter((c) => c.name.toLowerCase().includes(personSearch.toLowerCase()) || (c.phone || '').includes(personSearch))
                      .map((c) => (
                        <div
                          key={c.id}
                          onClick={() => { setSelectedPerson(c); setPersonSearch(c.name); }}
                          className="p-2.5 hover:bg-purple-50 cursor-pointer flex justify-between text-xs font-black"
                        >
                          <span>{c.name}</span>
                          <span className="text-slate-400">{c.phone}</span>
                        </div>
                      ))}
                  </div>
                )}

                {!selectedPerson && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Walk-in Name (Optional)"
                      value={walkinInfo.name}
                      onChange={(e) => setWalkinInfo({ ...walkinInfo, name: toTitleCase(e.target.value) })}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-900 outline-none"
                    />
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="Mobile No. (Optional)"
                      value={walkinInfo.phone}
                      onChange={(e) => setWalkinInfo({ ...walkinInfo, phone: e.target.value.replace(/\D/g, '') })}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-900 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveProductSale(false)}
                  className="py-3.5 bg-slate-900 text-white rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5"
                >
                  <Save size={15} /> Save Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveProductSale(true)}
                  className="py-3.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1.5 shadow-lg"
                >
                  <Printer size={15} /> Save & Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3E: RE-EDIT TRANSACTION / MOVE TO UDHAR            */}
      {/* ======================================================== */}
      {modal === 'edit_tx' && editTx && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="p-5 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <p className="text-[10px] font-black uppercase text-orange-400">Re-Edit Bill / Move to Udhar</p>
                <h3 className="text-lg font-black uppercase">बिल सुधारें या उधार में जोड़ें</h3>
              </div>
              <button onClick={() => { setModal(null); setEditTx(null); }} className="p-2 bg-white/20 rounded-full"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveEditTx} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditTxForm({ ...editTxForm, paymentStatus: 'paid' })}
                  className={`py-2.5 rounded-xl text-xs font-black border ${editTxForm.paymentStatus === 'paid' ? 'bg-green-600 text-white border-green-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  ✓ Paid (Cash/UPI)
                </button>
                <button
                  type="button"
                  onClick={() => setEditTxForm({ ...editTxForm, paymentStatus: 'udhar' })}
                  className={`py-2.5 rounded-xl text-xs font-black border ${editTxForm.paymentStatus === 'udhar' ? 'bg-orange-600 text-white border-orange-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  Udhar (बाकी में डालें)
                </button>
              </div>

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Link Existing Customer (Optional)</label>
                <select
                  value={editTxForm.personId}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    setEditTxForm({
                      ...editTxForm,
                      personId: e.target.value,
                      personName: c ? c.name : '',
                      personPhone: c ? (c.phone || '') : ''
                    });
                  }}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                >
                  <option value="">-- नया नाम नीचे लिखें / Walk-in --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone || 'No No.'})</option>
                  ))}
                </select>
              </div>

              {!editTxForm.personId && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Customer Name {editTxForm.paymentStatus === 'udhar' ? '*' : ''}</label>
                    <input
                      type="text"
                      placeholder="ग्राहक का नाम..."
                      value={editTxForm.personName}
                      onChange={(e) => setEditTxForm({ ...editTxForm, personName: toTitleCase(e.target.value) })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Mobile No.</label>
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="10 Digit No."
                      value={editTxForm.personPhone}
                      onChange={(e) => setEditTxForm({ ...editTxForm, personPhone: e.target.value.replace(/\D/g, '') })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}

              {editTx.entryType === 'Sale' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Liters</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editTxForm.liters}
                      onChange={(e) => setEditTxForm({ ...editTxForm, liters: e.target.value })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-600 uppercase">Rate (₹)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={editTxForm.rate}
                      onChange={(e) => setEditTxForm({ ...editTxForm, rate: e.target.value })}
                      className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-slate-900 outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Total Amount (₹)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={editTxForm.amount}
                    onChange={(e) => setEditTxForm({ ...editTxForm, amount: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-black text-xl text-slate-900 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Items / Note</label>
                <input
                  type="text"
                  value={editTxForm.note}
                  onChange={(e) => setEditTxForm({ ...editTxForm, note: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                />
              </div>

              <button type="submit" className="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-black uppercase shadow-lg">
                {editTxForm.paymentStatus === 'udhar' ? 'Save & Move to Udhar' : 'Update Bill'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* ======================================================== */}
      {/* MODAL 3F: ADD SHOP EXPENSE (KHARCHA)                     */}
      {/* ======================================================== */}
      {modal === 'add_expense' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-5 bg-red-600 text-white flex justify-between items-center">
              <div>
                <p className="text-[10px] font-black uppercase opacity-80">Daily Expense Entry</p>
                <h3 className="text-lg font-black uppercase">दुकान का खर्चा जोड़ें</h3>
              </div>
              <button onClick={() => setModal(null)} className="p-2 bg-white/20 rounded-full"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveExpense} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-black text-slate-600 uppercase">खर्चे का नाम *</label>
                <input
                  type="text"
                  required
                  placeholder="जैसे: बाइक पेट्रोल, बर्फ, पन्नी, चाय-नाश्ता"
                  value={expenseForm.title}
                  onChange={(e) => setExpenseForm({ ...expenseForm, title: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-red-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Category</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                  >
                    <option value="Petrol / Transport">Petrol / गाड़ी</option>
                    <option value="Ice / Packing">बर्फ / थैली</option>
                    <option value="Staff Salary">स्टाफ सैलरी</option>
                    <option value="Electricity / Rent">बिजली / किराया</option>
                    <option value="Other Expense">अन्य खर्चा</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-black text-slate-600 uppercase">Payment Mode</label>
                  <select
                    value={expenseForm.mode}
                    onChange={(e) => setExpenseForm({ ...expenseForm, mode: e.target.value })}
                    className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                  >
                    <option value="Cash">Cash (गल्ले से)</option>
                    <option value="UPI">UPI / Online</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Amount (₹) *</label>
                <input
                  type="number"
                  step="1"
                  required
                  placeholder="0.00"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  className="w-full mt-1 p-3.5 bg-red-50 border-2 border-red-200 rounded-xl font-black text-2xl text-red-700 outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="text-xs font-black text-slate-600 uppercase">Note (Optional)</label>
                <input
                  type="text"
                  placeholder="कोई विवरण..."
                  value={expenseForm.note}
                  onChange={(e) => setExpenseForm({ ...expenseForm, note: toTitleCase(e.target.value) })}
                  className="w-full mt-1 p-3 bg-slate-50 border-2 border-slate-200 rounded-xl font-bold text-slate-900 outline-none"
                />
              </div>
              <button type="submit" className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black uppercase shadow-lg">
                Save Kharcha
              </button>
            </form>
          </div>
        </div>
      )}
      {/* ======================================================== */}
      {/* MODAL 4: FULL FARMER / CUSTOMER PROFILE & PASSBOOK       */}
      {/* ======================================================== */}
      {modal === 'profile' && profilePerson && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-3xl md:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className={`p-6 text-white ${profilePerson.type === 'farmer' ? 'bg-slate-900' : 'bg-emerald-950'}`}>
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-white/10">
                    {profilePerson.type === 'farmer' ? 'Farmer Passbook' : `Customer Account | Route #${profilePerson.routeOrder || '-'}`} | #{profilePerson.code || '-'}
                  </span>
                  <h2 className="text-2xl md:text-3xl font-black uppercase mt-2">{profilePerson.name}</h2>
                  <div className="flex flex-wrap gap-3 text-xs font-bold text-slate-300 mt-1.5">
                    <span className="flex items-center gap-1"><Phone size={13} /> {profilePerson.phone || 'No Phone'}</span>
                    {profilePerson.address && <span className="flex items-center gap-1"><MapPin size={13} /> {profilePerson.address}</span>}
                    {profilePerson.type === 'customer' && (profilePerson.morningQty > 0 || profilePerson.eveningQty > 0) && (
                      <span className="text-blue-300">Daily: AM {profilePerson.morningQty || 0}L / PM {profilePerson.eveningQty || 0}L</span>
                    )}
                  </div>
                </div>
                <button onClick={() => setModal(null)} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                  <X size={20} />
                </button>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">
                    {profilePerson.type === 'farmer' ? 'Payable Balance' : 'Due Balance'}
                  </p>
                  <p className={`text-3xl font-black ${profilePerson.type === 'farmer' ? 'text-red-400' : 'text-orange-400'}`}>
                    ₹{(profilePerson.balance || 0).toFixed(2)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => openMilkModal(profilePerson.type === 'farmer' ? 'buy' : 'sell', profilePerson, true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                  >
                    <Plus size={14} /> {profilePerson.type === 'farmer' ? 'Buy Milk' : 'Sell Milk'}
                  </button>
                 {profilePerson.type === 'customer' && (
                    <button
                      onClick={() => { setSelectedPerson(profilePerson); setReturnToProfile(true); setUdharForm({ amount: '', note: '' }); setModal('udhar_add'); }}
                      className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                    >
                      <Plus size={14} /> Extra Udhar
                    </button>
                  )}
                  <button
                    onClick={() => { setReturnToProfile(true); setPaymentForm({ amount: '', mode: 'Cash', note: '' }); setModal('payment'); }}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                  >
                    <IndianRupee size={14} /> {profilePerson.type === 'farmer' ? 'Pay Cash' : 'Receive Cash'}
                  </button>
                  <button
                    onClick={() => shareOnWhatsApp(profilePerson, profileHistory)}
                    className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                    title="Send on WhatsApp"
                  >
                    <Share2 size={14} /> WhatsApp
                  </button>
                  <button
                    onClick={() => printFullStatement(profilePerson, profileHistory)}
                    className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1"
                    title="Print Statement"
                  >
                    <Printer size={14} />
                  </button>
                  <button
                    onClick={() => openEditPersonModal(profilePerson, profilePerson.type, true)}
                    className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-black"
                    title="Edit Profile"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => { setDeleteTarget({ kind: 'person', item: profilePerson }); setModal('confirm_delete'); }}
                    className="bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white px-3 py-2 rounded-xl text-xs font-black"
                    title="Delete Account"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 md:p-6 overflow-y-auto flex-1 bg-slate-50 space-y-2.5">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  Full Transaction History ({profileHistory.length})
                </h4>
                <span className="text-xs font-black text-slate-600">Total Milk: {(profilePerson.totalMilk || 0).toFixed(1)} L</span>
              </div>

              {profileHistory.length === 0 ? (
                <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-400 font-bold">
                  कोई पुरानी हिस्ट्री नहीं मिली।
                </div>
              ) : (
                profileHistory.map((r, i) => (
                  <div key={r.id || i} className="bg-white p-3.5 rounded-2xl border border-slate-200 flex justify-between items-center shadow-sm">
                    <div className="flex items-center gap-3">
                     <div className={`text-center p-2 rounded-xl min-w-[54px] ${r.entryType === 'Payment' ? 'bg-purple-50 text-purple-700' : r.entryType === 'Udhar' ? 'bg-orange-50 text-orange-700' : 'bg-slate-100 text-slate-800'}`}>
                        <p className="text-[9px] font-black uppercase">{r.entryType === 'Payment' ? r.mode : r.entryType === 'Udhar' ? 'UDHAR' : r.shift}</p>
                        <p className="font-black text-xs">{(r.date || '').slice(5)}</p>
                      </div>
                      <div>
                        {r.entryType === 'Payment' ? (
                          <p className="font-black text-purple-700 text-sm">
                            {profilePerson.type === 'farmer' ? 'Paid Cash' : 'Received Cash'}
                          </p>
                        ) : r.entryType === 'Udhar' ? (
                          <p className="font-black text-orange-700 text-sm">
                            Extra Udhar ({r.note || 'Cash/Item'})
                          </p>
                        ) : r.entryType === 'ProductSale' ? (
                          <p className="font-black text-purple-700 text-sm">
                            Items: {r.note || 'Dairy Products'}
                          </p>
                        ) : (
                          <p className="font-black text-slate-900 text-sm">
                            {r.liters} Ltr {r.fat ? `@ ${r.fat}% Fat` : ''}
                          </p>
                        )}
                        <p className="text-xs font-bold text-slate-500">
                          {r.entryType === 'Payment' ? (r.note || 'Cash Settlement') : r.entryType === 'Udhar' ? 'Udhar Khata Entry' : r.entryType === 'ProductSale' ? `Mode: ${r.paymentMode || 'Udhar'}` : `Rate: ₹${r.rate}/L ${r.note ? `| ${r.note}` : ''}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="text-right mr-1">
                        <p className={`font-black text-base ${r.entryType === 'Payment' ? 'text-purple-700' : 'text-slate-900'}`}>
                          {r.entryType === 'Payment' ? `- ₹${r.amount}` : `₹${r.amount}`}
                        </p>
                      </div>
                      <button
                        onClick={() => printReceipt(r, r.entryType)}
                        className="p-2 bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 rounded-xl"
                        title="Print Slip"
                      >
                        <Printer size={15} />
                      </button>
                      <button
                        onClick={() => { setDeleteTarget({ kind: 'record', item: r }); setModal('confirm_delete'); }}
                        className="p-2 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-xl"
                        title="Delete Entry"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: CONFIRM DELIVER ALL PENDING                     */}
      {/* ======================================================== */}
      {modal === 'confirm_deliver_all' && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl border border-slate-200">
            <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Truck size={28} />
            </div>
            <h3 className="text-lg font-black text-slate-900">सभी बाकी घरों की एंट्री करें?</h3>
            <p className="text-xs font-bold text-slate-500 mt-1 mb-6">
              {formatDate(routeDate)} ({shift} Shift) के बचे हुए {routeStats.pendingCount} नियमित ग्राहकों ({routeStats.remainingLiters.toFixed(1)} L) की डिलीवरी एक साथ सेव हो जाएगी।
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setModal(null)}
                className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-black text-xs uppercase"
              >
                Cancel
              </button>
              <button
                disabled={isProcessingRoute}
                onClick={handleDeliverAllPending}
                className="py-3 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl font-black text-xs uppercase shadow-lg"
              >
                {isProcessingRoute ? 'Saving...' : 'Yes, Deliver All'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 6: CUSTOM CONFIRM DELETE                           */}
      {/* ======================================================== */}
      {modal === 'confirm_delete' && deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl border border-slate-200">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 size={28} />
            </div>
            <h3 className="text-lg font-black text-slate-900">क्या आप डिलीट करना चाहते हैं?</h3>
            <p className="text-xs font-bold text-slate-500 mt-1 mb-6">
              {deleteTarget.kind === 'record'
                ? 'यह एंट्री हटेगी और बैलेंस अपने आप एडजस्ट हो जाएगा।'
                : 'यह खाता हमेशा के लिए डिलीट हो जाएगा।'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { setDeleteTarget(null); setModal('profile'); }}
                className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-black text-xs uppercase"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-xs uppercase shadow-lg"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- REUSABLE UI COMPONENTS ---

function ToastBanner({ toast }: { toast: { msg: string; type: 'success' | 'error' } }) {
  return (
    <div className={`fixed top-5 right-5 z-[100] px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-white font-black text-xs md:text-sm ${toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900 border border-slate-700'}`}>
      {toast.type === 'error' ? <AlertCircle size={18} className="text-red-200" /> : <CheckCircle2 size={18} className="text-green-400" />}
      <span>{toast.msg}</span>
    </div>
  );
}

function SideBtn({ icon, label, active, onClick, open }: any) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all font-bold text-sm ${
        active
          ? 'bg-blue-600 text-white shadow-lg'
          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
      }`}
    >
      <span className="shrink-0">{icon}</span>
      {open && <span className="truncate">{label}</span>}
    </button>
  );
}

function MobBtn({ icon, label, active, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center flex-1 py-1 rounded-xl transition-all ${active ? 'text-blue-600 font-black' : 'text-slate-500 font-bold'}`}
    >
      {icon}
      <span className="text-[9px] mt-0.5">{label}</span>
    </button>
  );
}

function StatCard({ label, value, sub, color }: any) {
  const styles: any = {
    blue: 'border-l-blue-600 text-blue-700',
    green: 'border-l-green-600 text-green-700',
    red: 'border-l-red-600 text-red-600',
    orange: 'border-l-orange-500 text-orange-600'
  };
  return (
    <div className={`bg-white p-4 rounded-2xl border border-slate-200 border-l-4 shadow-sm ${styles[color]}`}>
      <p className="text-[10px] font-black uppercase text-slate-500">{label}</p>
      <p className="text-xl md:text-2xl font-black mt-1">{value}</p>
      {sub && <p className="text-xs font-bold text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}
