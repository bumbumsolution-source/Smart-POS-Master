'use client';
import React, { useState, useEffect, useRef } from 'react';
import { ShoppingBag, Printer, Search, Trash2, User, Phone, Tag, Shirt, ScanBarcode, Menu, Users, Truck, PackagePlus, Settings, X, QrCode, Bluetooth, BarChart3, Calendar, ArrowLeft, Edit3, Image as ImageIcon, Download, Upload, LogIn, ShieldAlert, Copy } from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { auth, db } from '@/lib/firebase'; 
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, setDoc, writeBatch } from 'firebase/firestore';

export default function RetailPos() {
  // --- AUTHENTICATION STATES ---
  const [user, setUser] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // --- SYSTEM STATES ---
  const [activeTab, setActiveTab] = useState('billing');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showMobileCart, setShowMobileCart] = useState(false);
  
  const [storeSettings, setStoreSettings] = useState<any>({ 
    name: 'MY CLOTHING & SPORTS', 
    phone: '9876543210', 
    address: 'Main Market, Your City',
    upiId: 'yourname@upi',
    enableScanner: true,
    paperSize: '80mm',
    printerMode: 'browser',
    validUpto: null 
  });

  // --- DYNAMIC SIZES & COLORS ---
  const [sizes, setSizes] = useState(['S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', 'UK 7', 'UK 8', 'UK 9']);
  const [colors, setColors] = useState(['Black', 'White', 'Blue', 'Red', 'Grey', 'Green', 'Yellow', 'Pink', 'Mixed']);

  // --- DATABASE STATES (REAL-TIME CLOUD) ---
  const [inventory, setInventory] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]); 
  
  // --- BILLING STATES ---
  const [cart, setCart] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // CUSTOMER DROPDOWN STATES
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showCustDropdown, setShowCustDropdown] = useState(false);

  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState<number | ''>('');

  // --- INVENTORY FORM STATES (NEW/EDIT) ---
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [formItem, setFormItem] = useState({
    name: '', barcode: '', size: '', color: '', purchasePrice: '', price: '', stock: '', vendor: '', purchaseDate: new Date().toISOString().split('T')[0], image: ''
  });

  // --- REPORT STATES ---
  const [reportFilter, setReportFilter] = useState<'today' | 'yesterday' | 'month' | 'custom'>('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // ==========================================
  // 1. FIREBASE AUTH & REAL-TIME DATA FETCHING
  // ==========================================
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      
      if (currentUser) {
        const shopId = currentUser.uid;

        const unsubSettings = onSnapshot(doc(db, 'settings', shopId), (docSnap) => {
          if (docSnap.exists()) setStoreSettings(docSnap.data() as any);
        });

        const qInv = query(collection(db, 'inventory'), where('shopId', '==', shopId));
        const unsubInv = onSnapshot(qInv, (snapshot) => setInventory(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));

        const qOrders = query(collection(db, 'orders'), where('shopId', '==', shopId));
        const unsubOrders = onSnapshot(qOrders, (snapshot) => setOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));

        const qCust = query(collection(db, 'customers'), where('shopId', '==', shopId));
        const unsubCust = onSnapshot(qCust, (snapshot) => setCustomers(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));

        const qVendors = query(collection(db, 'vendors'), where('shopId', '==', shopId));
        const unsubVendors = onSnapshot(qVendors, (snapshot) => setVendors(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))));

        return () => { unsubSettings(); unsubInv(); unsubOrders(); unsubCust(); unsubVendors(); };
      } else {
        setInventory([]); setOrders([]); setCustomers([]); setVendors([]); setCart([]);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // ==========================================
  // 2. AUTHENTICATION (LOGIN/SIGNUP/FORGOT)
  // ==========================================
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      } 
      else if (authMode === 'signup') {
        const userCred = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        const twoMonthsFromNow = new Date();
        twoMonthsFromNow.setMonth(twoMonthsFromNow.getMonth() + 2);
        
        await setDoc(doc(db, 'settings', userCred.user.uid), {
          shopId: userCred.user.uid,
          name: 'My New Shop',
          phone: '',
          address: '',
          upiId: '',
          enableScanner: true,
          paperSize: '80mm',
          printerMode: 'browser',
          validUpto: twoMonthsFromNow.toISOString(),
          lastBillNumber: 0 // 🚀 सीरियल बिल नंबर के लिए
        });

        alert("🎉 बधाई हो! आपकी दुकान रजिस्टर हो गयी। आपको 2 महीने का FREE TRIAL मिला है।");
      } 
      else if (authMode === 'forgot') {
        await sendPasswordResetEmail(auth, authEmail);
        alert("Password reset link sent to your email!");
        setAuthMode('login');
      }
    } catch (error: any) { alert("Error: " + error.message); }
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) { alert("Google Sign-In Error: " + error.message); }
  };

  // --- REAL BLUETOOTH BARCODE SCANNER LOGIC ---
  const barcodeBuffer = useRef('');
  const lastKeyTime = useRef(Date.now());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!user || activeTab !== 'billing' || !storeSettings.enableScanner) return; 
      
      if (document.activeElement?.tagName === 'INPUT') {
        const inputType = (document.activeElement as HTMLInputElement).type;
        if (inputType !== 'text') return; 
        if ((document.activeElement as HTMLInputElement).placeholder.includes('Customer')) return; 
        if ((document.activeElement as HTMLInputElement).placeholder.includes('Mobile')) return; 
      }
      if (document.activeElement?.tagName === 'TEXTAREA') return;

      const currentTime = Date.now();
      if (currentTime - lastKeyTime.current > 250) { barcodeBuffer.current = ''; } 
      lastKeyTime.current = currentTime;

      if (e.key === 'Enter') {
        if (barcodeBuffer.current.length >= 3) {
          processBarcode(barcodeBuffer.current);
          barcodeBuffer.current = ''; 
          e.preventDefault();
        }
      } else if (e.key.length === 1) { 
        barcodeBuffer.current += e.key;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, inventory, storeSettings.enableScanner, user]);

  const processBarcode = (scannedCode: string) => {
    const product = inventory.find(item => item.barcode === scannedCode);
    if (product) {
      addToCart(product);
      setSearchQuery(''); 
    } else {
      alert(`❌ Item not found for Barcode: ${scannedCode}`);
    }
  };

  const handleSearchEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (barcodeBuffer.current.length >= 3) return;
    if (e.key === 'Enter' && searchQuery.trim() !== '') {
      const query = searchQuery.trim().toLowerCase();
      const product = inventory.find(item => item.barcode === query || item.name.toLowerCase() === query);
      if (product) {
        addToCart(product);
        setSearchQuery('');
      } else {
        alert('Item not found in inventory!');
      }
    }
  };

  const addToCart = (product: any) => {
    if (product.stock <= 0) return alert('Stock Khatam (Out of Stock)!');
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const removeFromCart = (id: string) => setCart(prev => prev.filter(item => item.id !== id));

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const dVal = Number(discountValue) || 0;
  const discountAmount = discountType === 'flat' ? Math.min(dVal, subtotal) : (subtotal * dVal) / 100;
  const grandTotal = Math.max(0, subtotal - discountAmount);

  // ==========================================
  // 3. FIREBASE CHECKOUT & PRINT LOGIC (Batch)
  // ==========================================
  const handleCheckout = async () => {
    if (cart.length === 0) return alert('Cart khali hai!');
    if (!user) return;

    try {
      const batch = writeBatch(db);

      cart.forEach(cItem => {
        const itemRef = doc(db, 'inventory', cItem.id);
        const product = inventory.find(i => i.id === cItem.id);
        if (product) batch.update(itemRef, { stock: product.stock - cItem.qty });
      });

     // 🚀 Generate Serial Bill Number & Date
      const newBillSeq = (storeSettings.lastBillNumber || 0) + 1;
      const billNumber = `INV-${String(newBillSeq).padStart(4, '0')}`; // इससे INV-0001, INV-0002 बनेगा
      const orderDate = new Date();

      const newOrderRef = doc(collection(db, 'orders'));
      batch.set(newOrderRef, {
        shopId: user.uid,
        billNumber: billNumber, // नया बिल नंबर सेव कर रहे हैं
        timestamp: orderDate.toISOString(),
        customerName: customerName || 'Walk-in Guest',
        customerPhone: customerPhone || 'N/A',
        items: [...cart],
        subtotal,
        discountAmount,
        grandTotal
      });
      if (customerPhone && customerPhone.length === 10) {
        const existingCust = customers.find(c => c.phone === customerPhone);
        if (existingCust) {
          batch.update(doc(db, 'customers', existingCust.id), { 
            totalSpent: existingCust.totalSpent + grandTotal, 
            lastVisit: new Date().toLocaleDateString(), 
            name: customerName || existingCust.name 
          });
        } else {
          const newCustRef = doc(collection(db, 'customers'));
          batch.set(newCustRef, { 
            shopId: user.uid, 
            name: customerName || 'Guest', 
            phone: customerPhone, 
            totalSpent: grandTotal, 
            lastVisit: new Date().toLocaleDateString() 
          });
        }
      }

      // 🚀 अपडेटेड सीरियल नंबर को Firebase सेटिंग्स में सेव करें
      batch.update(doc(db, 'settings', user.uid), { lastBillNumber: newBillSeq });

      await batch.commit(); 

      if (storeSettings.printerMode === 'rawbt') {
        let textToPrint = `
--------------------------------
    ${storeSettings.name.toUpperCase()}
--------------------------------
${storeSettings.address}
Mob: ${storeSettings.phone}
--------------------------------
Bill No : ${billNumber}
Date    : ${orderDate.toLocaleDateString()}
Time    : ${orderDate.toLocaleTimeString()}
Cust    : ${customerName || 'Guest'} (${customerPhone || 'N/A'})
--------------------------------
Item         Qty      Total
--------------------------------\n`;

        cart.forEach(item => {
          const itemName = `${item.name} ${item.size ? item.size : ''}`.substring(0, 15).padEnd(15, ' ');
          const qty = String(item.qty).padEnd(5, ' ');
          const tPrice = String(item.price * item.qty).padStart(8, ' ');
          textToPrint += `${itemName} ${qty} ${tPrice}\n`;
        });

        textToPrint += `--------------------------------\nSubtotal:           Rs. ${subtotal}\n`;
        if (discountAmount > 0) textToPrint += `Discount:          -Rs. ${discountAmount.toFixed(2)}\n`;
        textToPrint += `GRAND TOTAL:        Rs. ${grandTotal.toFixed(2)}\n--------------------------------\n`;
        if (storeSettings.upiId) textToPrint += `UPI ID: ${storeSettings.upiId}\n`;
        textToPrint += `\nThank You For Shopping!\n\n\n\n`;

        const encodedText = encodeURI(textToPrint);
        window.location.href = `intent:${encodedText}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
        
      } else {
        const qrSize = storeSettings.paperSize === '58mm' ? 80 : storeSettings.paperSize === 'A4' ? 150 : 120;
        const upiUri = `upi://pay?pa=${storeSettings.upiId}&pn=${encodeURIComponent(storeSettings.name)}&am=${grandTotal.toFixed(2)}&cu=INR`;
        const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${qrSize}x${qrSize}&data=${encodeURIComponent(upiUri)}`;

        let printCSS = '';
        if (storeSettings.paperSize === '58mm') printCSS = `@page { margin: 0; size: 58mm auto; } body { font-family: monospace; padding: 2mm; width: 48mm; margin: 0 auto; font-size: 10px; }`;
        else if (storeSettings.paperSize === 'A4') printCSS = `@page { margin: 10mm; size: A4 portrait; } body { font-family: sans-serif; padding: 10mm; max-width: 150mm; margin: 0 auto; font-size: 14px; border: 1px solid #ccc; border-radius: 8px; }`;
        else printCSS = `@page { margin: 0; size: 80mm auto; } body { font-family: monospace; padding: 5mm; width: 70mm; margin: 0 auto; font-size: 12px; }`;

        const htmlContent = `
          <html><head><style>${printCSS}
            h2 { font-weight: bold; margin: 0; text-align: center; } p { margin: 2px 0; text-align: center; }
            .left-text { text-align: left; margin: 10px 0; } table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { text-align: left; border-bottom: 1px dashed black; padding: 4px 0; } th:last-child, td:last-child { text-align: right; }
            .totals { font-weight: bold; margin-top:15px; } .totals div { display: flex; justify-content: space-between; margin-bottom: 3px; }
            .grand-total { border-top: 2px solid black; border-bottom: 2px solid black; font-weight: bold; padding: 5px 0; margin-top:10px; }
            .qr-section { text-align: center; margin-top: 15px; border-top: 1px dashed black; padding-top: 10px; }
          </style></head>
          <body>
            <h2>${storeSettings.name}</h2><p>${storeSettings.address}</p><p>Mob: ${storeSettings.phone}</p>
            <p style="border-bottom: 1px dashed black; padding-bottom: 5px;"></p>
            <div class="left-text">
              <b>Bill No:</b> ${billNumber}<br>
              <b>Date:</b> ${orderDate.toLocaleDateString()} &nbsp; <b>Time:</b> ${orderDate.toLocaleTimeString()}<br>
              <b>Customer:</b> ${customerName || 'Guest'}<br>
              <b>Phone:</b> ${customerPhone || 'N/A'}
            </div>
            <table><tr><th>Item</th><th>Qty</th><th>Total</th></tr>
            ${cart.map(item => `<tr><td>${item.name} <br><small>${item.size || ''} ${item.color || ''}</small></td><td>${item.qty}</td><td>Rs.${item.price * item.qty}</td></tr>`).join('')}
            </table>
            <div class="totals"><div><span>Subtotal:</span> <span>Rs. ${subtotal}</span></div>
            ${discountAmount > 0 ? `<div><span>Discount:</span> <span>- Rs. ${discountAmount.toFixed(2)}</span></div>` : ''}
            <div class="grand-total"><span>TOTAL:</span> <span>Rs. ${grandTotal.toFixed(2)}</span></div></div>
            ${storeSettings.upiId ? `<div class="qr-section"><p>Scan to Pay: Rs. ${grandTotal.toFixed(2)}</p><img src="${qrImageUrl}" alt="UPI QR" style="width:120px;height:120px;margin:5px 0;" /><p style="font-size:10px;">${storeSettings.upiId}</p></div>` : ''}
            <p style="margin-top: 20px; text-align:center;">Thank You for Shopping!</p>
          </body></html>
        `;
          const itemName = `${item.name} ${item.size ? item.size : ''}`.substring(0, 15).padEnd(15, ' ');
          const qty = String(item.qty).padEnd(5, ' ');
          const tPrice = String(item.price * item.qty).padStart(8, ' ');
          textToPrint += `${itemName} ${qty} ${tPrice}\n`;
        });

        textToPrint += `--------------------------------\nSubtotal:           Rs. ${subtotal}\n`;
        if (discountAmount > 0) textToPrint += `Discount:          -Rs. ${discountAmount.toFixed(2)}\n`;
        textToPrint += `GRAND TOTAL:        Rs. ${grandTotal.toFixed(2)}\n--------------------------------\n`;
        if (storeSettings.upiId) textToPrint += `UPI ID: ${storeSettings.upiId}\n`;
        textToPrint += `\nThank You For Shopping!\n\n\n\n`;

        const encodedText = encodeURI(textToPrint);
        window.location.href = `intent:${encodedText}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
        
      } else {
        const qrSize = storeSettings.paperSize === '58mm' ? 80 : storeSettings.paperSize === 'A4' ? 150 : 120;
        const upiUri = `upi://pay?pa=${storeSettings.upiId}&pn=${encodeURIComponent(storeSettings.name)}&am=${grandTotal.toFixed(2)}&cu=INR`;
        const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${qrSize}x${qrSize}&data=${encodeURIComponent(upiUri)}`;

        let printCSS = '';
        if (storeSettings.paperSize === '58mm') printCSS = `@page { margin: 0; size: 58mm auto; } body { font-family: monospace; padding: 2mm; width: 48mm; margin: 0 auto; font-size: 10px; }`;
        else if (storeSettings.paperSize === 'A4') printCSS = `@page { margin: 10mm; size: A4 portrait; } body { font-family: sans-serif; padding: 10mm; max-width: 150mm; margin: 0 auto; font-size: 14px; border: 1px solid #ccc; border-radius: 8px; }`;
        else printCSS = `@page { margin: 0; size: 80mm auto; } body { font-family: monospace; padding: 5mm; width: 70mm; margin: 0 auto; font-size: 12px; }`;

        const htmlContent = `
          <html><head><style>${printCSS}
            h2 { font-weight: bold; margin: 0; text-align: center; } p { margin: 2px 0; text-align: center; }
            .left-text { text-align: left; margin: 10px 0; } table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { text-align: left; border-bottom: 1px dashed black; padding: 4px 0; } th:last-child, td:last-child { text-align: right; }
            .totals { font-weight: bold; margin-top:15px; } .totals div { display: flex; justify-content: space-between; margin-bottom: 3px; }
            .grand-total { border-top: 2px solid black; border-bottom: 2px solid black; font-weight: bold; padding: 5px 0; margin-top:10px; }
            .qr-section { text-align: center; margin-top: 15px; border-top: 1px dashed black; padding-top: 10px; }
          </style></head>
          <body>
            <h2>${storeSettings.name}</h2><p>${storeSettings.address}</p><p>Mob: ${storeSettings.phone}</p><p>---------------------------------</p>
            <div class="left-text">Customer: ${customerName || 'Guest'}<br>Phone: ${customerPhone || 'N/A'}<br>Date: ${new Date().toLocaleString()}</div>
            <table><tr><th>Item</th><th>Qty</th><th>Total</th></tr>
            ${cart.map(item => `<tr><td>${item.name} <br><small>${item.size || ''} ${item.color || ''}</small></td><td>${item.qty}</td><td>Rs.${item.price * item.qty}</td></tr>`).join('')}
            </table>
            <div class="totals"><div><span>Subtotal:</span> <span>Rs. ${subtotal}</span></div>
            ${discountAmount > 0 ? `<div><span>Discount:</span> <span>- Rs. ${discountAmount.toFixed(2)}</span></div>` : ''}
            <div class="grand-total"><span>TOTAL:</span> <span>Rs. ${grandTotal.toFixed(2)}</span></div></div>
            ${storeSettings.upiId ? `<div class="qr-section"><p>Scan to Pay: Rs. ${grandTotal.toFixed(2)}</p><img src="${qrImageUrl}" alt="UPI QR" style="width:120px;height:120px;margin:5px 0;" /><p style="font-size:10px;">${storeSettings.upiId}</p></div>` : ''}
            <p style="margin-top: 20px; text-align:center;">Thank You for Shopping!</p>
          </body></html>
        `;

        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(htmlContent); printWindow.document.close();
          setTimeout(() => { printWindow.focus(); printWindow.print(); printWindow.close(); }, 1000); 
        }
      }
      setCart([]); setCustomerName(''); setCustomerPhone(''); setDiscountValue(''); setShowMobileCart(false);

    } catch (error) {
      alert("Checkout failed: " + error);
    }
  };

 // ==========================================
  // 🚀 BULK BARCODE LABEL PRINT (New Feature)
  // ==========================================
  const printBarcodeLabel = (item: any) => {
    if (!item.barcode) return alert('No barcode found for this item!');
    
    // 1. दुकानदार से पूछें कितने स्टीकर चाहिए
    const qtyStr = prompt(`"${item.name}" के कितने स्टीकर प्रिंट करने हैं?`, "1");
    if (!qtyStr) return;
    const qty = parseInt(qtyStr, 10);
    if (isNaN(qty) || qty <= 0) return alert('गलत नंबर!');

    const labelWindow = window.open('', '_blank', 'width=400,height=400');
    if (!labelWindow) return;

    const barcodeUrl = `https://bwipjs-api.metafloor.com/?bcid=code128&text=${item.barcode}&scale=3&textxalign=center&includetext=true`;

    // 2. जितने स्टीकर मांगे हैं, उतनी बार प्रिंट करें
    let labelsHtml = '';
    for(let i=0; i<qty; i++) {
       labelsHtml += `
        <div class="label">
          <div class="store-name">${storeSettings.name}</div>
          <div class="item-name">${item.name} ${item.size ? '| '+item.size : ''}</div>
          <div class="price">MRP: Rs. ${item.price}</div>
          <img class="barcode" src="${barcodeUrl}" />
        </div>
       `;
    }

    const html = `
      <html>
        <head>
          <style>
            @page { margin: 0; size: 50mm 25mm; }
            body { margin: 0; padding: 0; font-family: sans-serif; }
            .label {
              width: 50mm; height: 25mm; 
              display: flex; flex-direction: column; 
              align-items: center; justify-content: center; 
              text-align: center; box-sizing: border-box; padding: 2mm;
              page-break-after: always; /* हर स्टीकर को अलग पेज पर काटेगा */
            }
            .store-name { font-size: 8px; font-weight: bold; text-transform: uppercase; margin-bottom: 2px; }
            .item-name { font-size: 9px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; margin-bottom: 2px;}
            .price { font-size: 11px; font-weight: 900; margin-bottom: 2px; }
            img.barcode { max-width: 100%; height: 10mm; object-fit: contain; }
          </style>
        </head>
        <body onload="setTimeout(() => { window.print(); window.close(); }, 500);">
          ${labelsHtml}
        </body>
      </html>
    `;
    labelWindow.document.write(html);
    labelWindow.document.close();
  };

  // --- REPORT FILTERING LOGIC ---
  const getFilteredOrders = () => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return orders.filter(order => {
      const orderDate = new Date(order.timestamp); orderDate.setHours(0,0,0,0);
      if (reportFilter === 'today') return orderDate.getTime() === today.getTime();
      if (reportFilter === 'yesterday') { const y = new Date(today); y.setDate(y.getDate() - 1); return orderDate.getTime() === y.getTime(); }
      if (reportFilter === 'month') return orderDate.getMonth() === today.getMonth() && orderDate.getFullYear() === today.getFullYear();
      if (reportFilter === 'custom') {
        if (!customStartDate || !customEndDate) return true;
        const start = new Date(customStartDate); start.setHours(0,0,0,0);
        const end = new Date(customEndDate); end.setHours(23,59,59,999);
        const oTime = new Date(order.timestamp).getTime();
        return oTime >= start.getTime() && oTime <= end.getTime();
      }
      return true;
    });
  };

  const filteredOrders = getFilteredOrders();
  const totalReportSales = filteredOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const totalReportItems = filteredOrders.reduce((sum, o) => sum + o.items.reduce((iSum:number, i:any) => iSum + i.qty, 0), 0);

  // ==========================================
  // 4. IMPORT / EXPORT (CSV)
  // ==========================================
  const exportToCSV = () => {
    const headers = ['barcode', 'name', 'category', 'size', 'color', 'purchasePrice', 'price', 'stock', 'vendor'];
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + inventory.map(e => headers.map(key => `"${e[key] || ''}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `inventory_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').filter(row => row.trim() !== '');
      const headers = rows[0].split(',').map(h => h.trim());
      const batch = writeBatch(db);
      let count = 0;

      for (let i = 1; i < rows.length; i++) {
        const values = rows[i].split(',').map(v => v.replace(/(^"|"$)/g, '').trim());
        const item: any = { shopId: user.uid, purchaseDate: new Date().toISOString().split('T')[0] };
        headers.forEach((header, index) => { item[header] = values[index]; });
        
        item.price = Number(item.price) || 0;
        item.purchasePrice = Number(item.purchasePrice) || 0;
        item.stock = Number(item.stock) || 0;
        item.barcode = item.barcode || Math.floor(Math.random()*1000000000).toString();

        if (item.name) {
          const newDocRef = doc(collection(db, 'inventory'));
          batch.set(newDocRef, item);
          count++;
        }
      }
      try {
        await batch.commit();
        alert(`✅ ${count} Items Imported Successfully!`);
      } catch (err) { alert('Import Failed.'); }
    };
    reader.readAsText(file);
  };

  // 🔴 AUTH UI
  if (isAuthLoading) return <div className="h-screen flex items-center justify-center font-bold text-xl bg-gray-900 text-white">Loading POS System...</div>;

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-900 px-4">
        <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md flex flex-col gap-4">
          <div className="text-center mb-2">
            <h1 className="text-3xl font-black text-blue-600">RETAIL POS</h1>
            <p className="text-gray-500 font-bold">
              {authMode === 'login' ? 'Login to your shop' : authMode === 'signup' ? 'Register New Shop' : 'Reset Password'}
            </p>
          </div>
          
          <form onSubmit={handleEmailAuth} className="flex flex-col gap-4">
            <input type="email" placeholder="Email Address" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} className="border p-3 rounded-lg outline-none focus:border-blue-500 bg-gray-50" required />
            {authMode !== 'forgot' && <input type="password" placeholder="Password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} className="border p-3 rounded-lg outline-none focus:border-blue-500 bg-gray-50" required />}
            
            <button type="submit" className="bg-blue-600 text-white font-black text-lg py-3 rounded-lg hover:bg-blue-700 transition-all shadow-md">
              {authMode === 'login' ? 'Login Securely' : authMode === 'signup' ? 'Create My Shop' : 'Send Reset Link'}
            </button>
          </form>

          {authMode !== 'forgot' && (
            <>
              <div className="flex items-center gap-2 my-2"><div className="h-px bg-gray-300 flex-1"></div><span className="text-xs font-bold text-gray-400">OR</span><div className="h-px bg-gray-300 flex-1"></div></div>
              <button onClick={handleGoogleLogin} className="border border-gray-300 text-gray-700 font-bold py-3 rounded-lg flex justify-center items-center gap-2 hover:bg-gray-50 transition-colors">
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5"/> Sign in with Google
              </button>
            </>
          )}

          <div className="mt-4 flex flex-col items-center gap-2 text-sm font-bold text-gray-500">
            {authMode === 'login' && (
              <>
                <span onClick={() => setAuthMode('forgot')} className="cursor-pointer hover:text-blue-600">Forgot Password?</span>
                <span onClick={() => setAuthMode('signup')} className="cursor-pointer hover:text-blue-600 text-blue-500">New Shop? Register Here</span>
              </>
            )}
            {authMode !== 'login' && <span onClick={() => setAuthMode('login')} className="cursor-pointer hover:text-blue-600 flex items-center gap-1"><ArrowLeft size={16}/> Back to Login</span>}
          </div>
        </div>
      </div>
    );
  }

  // 🛑 LOCK SCREEN LOGIC (Subscription Check) 🛑
  const todayTime = new Date().getTime();
  const validUptoTime = storeSettings.validUpto ? new Date(storeSettings.validUpto).getTime() : todayTime + (1000 * 60 * 60 * 24); 
  const isExpired = todayTime > validUptoTime;

  if (isExpired) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-gray-900 px-4 text-white text-center">
        <ShieldAlert size={80} className="text-red-500 mb-4 animate-pulse" />
        <h1 className="text-4xl md:text-5xl font-black text-red-500 mb-2">SUBSCRIPTION EXPIRED</h1>
        <p className="text-gray-300 font-bold mb-8 max-w-md">
          आपके सॉफ्टवेयर का फ्री ट्रायल या रिचार्ज ख़त्म हो गया है। कृपया बिलिंग चालू रखने के लिए पेमेंट करें।
        </p>
        
        <div className="bg-white p-6 rounded-2xl mb-8 shadow-[0_0_30px_rgba(255,255,255,0.1)]">
           <img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=your_upi_id_here@upi&pn=RetailSaaS&am=500&cu=INR" alt="Pay UPI" className="mx-auto border-4 border-gray-100 rounded-xl" />
           <p className="text-gray-900 font-black text-xl mt-4">Scan & Pay ₹500</p>
           <p className="text-gray-500 font-bold text-sm">Monthly Subscription</p>
        </div>

        <p className="text-sm font-bold text-gray-400 bg-gray-800 p-3 rounded-lg border border-gray-700">
          पेमेंट करने के बाद Admin को WhatsApp करें: <span className="text-white">+91-9876543210</span> (Screenshot भेजें)
        </p>
        <button onClick={() => signOut(auth)} className="mt-8 bg-red-600 hover:bg-red-700 transition-colors px-10 py-3 rounded-full font-black text-lg">Logout</button>
      </div>
    );
  }

  // 🟢 MAIN POS UI
  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-100 font-sans text-gray-900 overflow-hidden pb-16 md:pb-0">
      
      {/* --- DESKTOP SIDEBAR --- */}
      <div className={`hidden md:flex bg-gray-900 text-white flex-col transition-all duration-300 ${isSidebarOpen ? 'w-64' : 'w-16'} z-20`}>
        <div className="p-4 flex items-center justify-between border-b border-gray-800 h-16">
          {isSidebarOpen && <span className="font-black text-lg tracking-widest text-blue-400">RETAIL POS</span>}
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-1 hover:bg-gray-800 rounded"><Menu size={24} /></button>
        </div>
        <div className="flex-1 py-4 space-y-2 overflow-y-auto scrollbar-hide">
          <SidebarBtn icon={<ShoppingBag/>} label="Billing (POS)" isActive={activeTab==='billing'} onClick={()=>{setActiveTab('billing'); setShowMobileCart(false);}} open={isSidebarOpen} />
          <SidebarBtn icon={<BarChart3/>} label="Sales Report" isActive={activeTab==='reports'} onClick={()=>setActiveTab('reports')} open={isSidebarOpen} />
          <SidebarBtn icon={<PackagePlus/>} label="Inventory & Stock" isActive={activeTab==='inventory'} onClick={()=>{setActiveTab('inventory'); setEditItemId(null); setFormItem({name: '', barcode: '', size: '', color: '', purchasePrice: '', price: '', stock: '', vendor: '', purchaseDate: new Date().toISOString().split('T')[0], image: ''});}} open={isSidebarOpen} />
          <SidebarBtn icon={<Users/>} label="Customers" isActive={activeTab==='customers'} onClick={()=>setActiveTab('customers')} open={isSidebarOpen} />
          <SidebarBtn icon={<Truck/>} label="Vendors" isActive={activeTab==='vendors'} onClick={()=>setActiveTab('vendors')} open={isSidebarOpen} />
        </div>
        <div className="p-4 border-t border-gray-800 space-y-3">
          <SidebarBtn icon={<Settings/>} label="Settings" isActive={activeTab==='settings'} onClick={()=>setActiveTab('settings')} open={isSidebarOpen} />
          {isSidebarOpen && <div className="text-[10px] text-gray-400 font-mono truncate px-4">{user.email}</div>}
          <button onClick={() => signOut(auth)} className="w-full flex items-center gap-3 px-4 py-2 text-red-400 hover:bg-gray-800 rounded font-bold transition-colors">
            <LogIn size={20} className="rotate-180"/> {isSidebarOpen && "Logout"}
          </button>
        </div>
      </div>

      {/* --- MOBILE TOP HEADER --- */}
      <div className="md:hidden flex justify-between items-center bg-gray-900 text-white p-3 shadow-md z-20">
        <span className="font-black text-lg tracking-widest text-blue-400 uppercase">{activeTab}</span>
        <div className="flex items-center gap-3">
          {storeSettings.enableScanner && <Bluetooth size={18} className="text-green-400" />}
          <button onClick={() => signOut(auth)} className="bg-red-600 px-2 py-1 rounded text-[10px] font-bold">Logout</button>
        </div>
      </div>

      {/* --- MAIN CONTENT AREA --- */}
      <div className="flex-1 flex h-full relative overflow-hidden">
        
        {/* TAB 1: BILLING (POS) */}
        {activeTab === 'billing' && (
          <>
            <div className={`w-full md:w-[60%] p-4 md:p-6 flex-col h-full bg-gray-50 md:border-r ${showMobileCart ? 'hidden md:flex' : 'flex'}`}>
              <h1 className="hidden md:flex text-xl font-black text-gray-800 mb-4 items-center gap-2"><Shirt className="text-blue-600"/> Checkout Counter</h1>
              <div className="relative mb-4 md:mb-6 shrink-0">
                <Search className="absolute left-3 top-3.5 text-gray-400" size={18} />
                <input type="text" placeholder="Scan Barcode or Search Item..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={handleSearchEnter} className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 shadow-sm outline-none focus:border-blue-500 font-bold" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4 overflow-y-auto pr-1 pb-4">
                {inventory.filter(item => item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.barcode.includes(searchQuery)).map(item => (
                  <button key={item.id} onClick={() => addToCart(item)} className="bg-white p-3 md:p-4 rounded-2xl shadow-sm hover:shadow-md border border-gray-200 hover:border-blue-500 text-left flex flex-col justify-between h-36 md:h-40 transition-all active:scale-95 relative overflow-hidden">
                    {item.image && <img src={item.image} alt={item.name} className="absolute inset-0 w-full h-full object-cover opacity-10" />}
                    <div className="relative z-10">
                      <p className="font-bold text-gray-800 text-xs md:text-sm leading-tight line-clamp-2">{item.name}</p>
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {item.size && <span className="bg-blue-50 text-blue-600 text-[9px] md:text-[10px] px-1.5 py-0.5 rounded border border-blue-200 font-bold">{item.size}</span>}
                        {item.color && <span className="bg-gray-100 text-gray-600 text-[9px] md:text-[10px] px-1.5 py-0.5 rounded font-bold">{item.color}</span>}
                      </div>
                    </div>
                    <div className="flex justify-between items-end mt-2 relative z-10">
                      <span className="text-blue-600 font-black text-sm md:text-lg">₹{item.price}</span>
                      <span className="text-[9px] md:text-[10px] text-gray-500 font-mono font-bold bg-white/80 px-1 rounded">Stk: {item.stock}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* CART SIDE */}
            <div className={`w-full md:w-[40%] bg-white flex-col h-full shadow-xl z-30 absolute inset-0 md:relative md:inset-auto ${showMobileCart ? 'flex' : 'hidden md:flex'}`}>
              <div className="md:hidden bg-gray-900 text-white p-3 flex items-center gap-2 shrink-0">
                <button onClick={() => setShowMobileCart(false)} className="p-1 bg-gray-800 rounded-full"><ArrowLeft size={20}/></button>
                <span className="font-bold">Back to Products</span>
              </div>
              <div className="p-4 bg-gray-50 border-b flex justify-between items-center shrink-0">
                <h2 className="font-black text-base md:text-lg flex items-center gap-2 text-gray-800"><ShoppingBag className="text-orange-500"/> Cart ({cart.length})</h2>
                {storeSettings.printerMode === 'rawbt' && <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-[10px] font-bold">RawBT Mode</span>}
              </div>
              
              {/* CUSTOMER DROPDOWN LOGIC */}
              <div className="p-3 md:p-4 bg-white border-b shrink-0 relative">
                <div className="flex flex-col gap-2">
                  <div className="relative w-full">
                    <Phone className="absolute left-3 top-2.5 text-gray-400" size={14} />
                    <input type="tel" maxLength={10} placeholder="Search or Enter Mobile No..." value={customerPhone} 
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '');
                        setCustomerPhone(val);
                        if (val.length > 2) {
                          const found = customers.filter(c => c.phone.includes(val));
                          if (found.length > 0) setShowCustDropdown(true); else setShowCustDropdown(false);
                        } else { setShowCustDropdown(false); }
                        if(val.length < 10) setCustomerName(''); 
                      }} 
                      className="w-full pl-9 pr-3 py-2 rounded-lg border outline-none focus:border-blue-500 text-xs md:text-sm font-bold bg-gray-50" 
                    />
                    {showCustDropdown && (
                      <div className="absolute z-40 w-full bg-white border shadow-xl rounded-lg mt-1 max-h-40 overflow-y-auto">
                        {customers.filter(c => c.phone.includes(customerPhone)).map(c => (
                          <div key={c.phone} onClick={() => { setCustomerPhone(c.phone); setCustomerName(c.name); setShowCustDropdown(false); }} className="p-3 border-b hover:bg-blue-50 cursor-pointer flex flex-col">
                            <span className="font-bold text-sm">{c.name}</span><span className="text-xs text-gray-500 font-mono">{c.phone}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="relative w-full">
                    <User className="absolute left-3 top-2.5 text-gray-400" size={14} />
                    <input type="text" placeholder="Customer Name..." value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-lg border outline-none focus:border-blue-500 text-xs md:text-sm font-bold bg-gray-50" />
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2 md:space-y-3 bg-gray-50">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full opacity-50"><ShoppingBag size={40} className="mb-2" /><p className="text-center font-bold">Cart is empty.</p></div>
                ) : (
                  cart.map(item => (
                    <div key={item.id} className="flex justify-between items-center border bg-white p-2.5 md:p-3 rounded-xl shadow-sm">
                      <div className="flex-1 pr-2">
                        <p className="font-bold text-xs md:text-sm text-gray-800 line-clamp-1">{item.name}</p>
                        <p className="text-[10px] md:text-xs text-gray-500 font-mono mt-0.5">{item.size && `${item.size}`} {item.color && `| ${item.color}`} | ₹{item.price} <span className="text-orange-500 font-bold">x {item.qty}</span></p>
                      </div>
                      <div className="flex items-center gap-2 md:gap-3 shrink-0">
                        <span className="font-black text-green-600 text-sm md:text-base">₹{item.price * item.qty}</span>
                        <button onClick={() => removeFromCart(item.id)} className="text-red-500 bg-red-50 p-1.5 rounded hover:bg-red-500 hover:text-white"><Trash2 size={16}/></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              <div className="bg-white border-t p-3 md:p-5 shrink-0">
                <div className="flex justify-between items-center mb-3 md:mb-4 bg-gray-50 p-2 md:p-3 rounded-xl border">
                  <span className="text-xs md:text-sm font-bold flex items-center gap-1.5 text-gray-700"><Tag size={16} className="text-orange-500"/> Discount:</span>
                  <div className="flex items-center gap-1.5 md:gap-2">
                    <div className="flex bg-gray-200 p-1 rounded-lg">
                      <button onClick={() => setDiscountType('flat')} className={`px-2 py-1 rounded text-[9px] md:text-[10px] font-black uppercase ${discountType === 'flat' ? 'bg-orange-500 text-white shadow' : 'text-gray-500'}`}>₹ Flat</button>
                      <button onClick={() => setDiscountType('percent')} className={`px-2 py-1 rounded text-[9px] md:text-[10px] font-black uppercase ${discountType === 'percent' ? 'bg-orange-500 text-white shadow' : 'text-gray-500'}`}>% Off</button>
                    </div>
                    <input type="number" min="0" placeholder={discountType === 'flat' ? "Amount" : "%"} value={discountValue} onChange={e => setDiscountValue(e.target.value === '' ? '' : Number(e.target.value))} className="w-16 md:w-20 bg-white border rounded-lg px-2 py-1.5 outline-none font-bold text-xs md:text-sm focus:border-blue-500" />
                  </div>
                </div>
                <div className="space-y-1 mb-3 md:mb-4 text-xs md:text-sm font-bold text-gray-600">
                  <div className="flex justify-between"><span>Subtotal:</span> <span>₹{subtotal}</span></div>
                  {discountAmount > 0 && <div className="flex justify-between text-orange-500"><span>Discount:</span> <span>- ₹{discountAmount.toFixed(2)}</span></div>}
                  <div className="flex justify-between text-xl md:text-2xl font-black text-green-600 mt-2 pt-2 border-t border-dashed">
                    <span>Total:</span> <span>₹{grandTotal.toFixed(2)}</span>
                  </div>
                </div>
                <button onClick={handleCheckout} disabled={cart.length === 0} className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-3 md:py-4 rounded-xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg transition-all text-xs md:text-sm">
                  <Printer size={18} /> {storeSettings.printerMode === 'rawbt' ? 'Checkout & RawBT Print' : 'Checkout & Print'}
                </button>
              </div>
            </div>

            {!showMobileCart && (
              <button onClick={() => setShowMobileCart(true)} className="md:hidden fixed bottom-20 right-4 w-14 h-14 bg-orange-600 text-white rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(234,88,12,0.5)] z-40 animate-bounce">
                <ShoppingBag size={24} />
                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full border-2 border-white">{cart.length}</span>
              </button>
            )}
          </>
        )}

        {/* TAB 2: SALES REPORT */}
        {activeTab === 'reports' && (
          <div className="p-4 md:p-8 w-full h-full overflow-y-auto bg-gray-50">
            <h2 className="text-xl md:text-2xl font-black text-gray-800 mb-4 md:mb-6 flex items-center gap-2"><BarChart3 className="text-blue-600"/> Sales Report</h2>
            <div className="bg-white p-3 md:p-5 rounded-xl border mb-4 md:mb-6 shadow-sm flex flex-col sm:flex-row flex-wrap gap-3 items-start sm:items-center justify-between">
              <div className="flex gap-1 md:gap-2 bg-gray-100 p-1 rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-hide">
                <button onClick={() => setReportFilter('today')} className={`flex-1 sm:flex-none px-3 py-1.5 md:py-2 rounded font-bold text-xs md:text-sm whitespace-nowrap ${reportFilter === 'today' ? 'bg-blue-600 text-white shadow' : 'text-gray-600'}`}>Today</button>
                <button onClick={() => setReportFilter('yesterday')} className={`flex-1 sm:flex-none px-3 py-1.5 md:py-2 rounded font-bold text-xs md:text-sm whitespace-nowrap ${reportFilter === 'yesterday' ? 'bg-blue-600 text-white shadow' : 'text-gray-600'}`}>Yesterday</button>
                <button onClick={() => setReportFilter('month')} className={`flex-1 sm:flex-none px-3 py-1.5 md:py-2 rounded font-bold text-xs md:text-sm whitespace-nowrap ${reportFilter === 'month' ? 'bg-blue-600 text-white shadow' : 'text-gray-600'}`}>Month</button>
                <button onClick={() => setReportFilter('custom')} className={`flex-1 sm:flex-none px-3 py-1.5 md:py-2 rounded font-bold text-xs md:text-sm whitespace-nowrap ${reportFilter === 'custom' ? 'bg-blue-600 text-white shadow' : 'text-gray-600'}`}>Custom</button>
              </div>
              {reportFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-blue-50 p-2 rounded-lg border border-blue-100 w-full sm:w-auto">
                  <Calendar size={16} className="text-blue-500 shrink-0" />
                  <input type="date" value={customStartDate} onChange={e=>setCustomStartDate(e.target.value)} className="p-1 md:p-1.5 rounded border outline-none text-xs w-full" />
                  <span className="font-bold text-gray-500 text-xs">To</span>
                  <input type="date" value={customEndDate} onChange={e=>setCustomEndDate(e.target.value)} className="p-1 md:p-1.5 rounded border outline-none text-xs w-full" />
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 mb-6">
              <div className="bg-white border rounded-xl p-4 md:p-6 shadow-sm border-l-4 border-l-green-500">
                <p className="text-xs md:text-sm font-bold text-gray-500 uppercase">Total Sales</p>
                <p className="text-2xl md:text-3xl font-black text-green-600 mt-1 md:mt-2">₹{totalReportSales.toFixed(2)}</p>
              </div>
              <div className="bg-white border rounded-xl p-4 md:p-6 shadow-sm border-l-4 border-l-blue-500">
                <p className="text-xs md:text-sm font-bold text-gray-500 uppercase">Total Orders</p>
                <p className="text-2xl md:text-3xl font-black text-blue-600 mt-1 md:mt-2">{filteredOrders.length}</p>
              </div>
              <div className="bg-white border rounded-xl p-4 md:p-6 shadow-sm border-l-4 border-l-orange-500">
                <p className="text-xs md:text-sm font-bold text-gray-500 uppercase">Items Sold</p>
                <p className="text-2xl md:text-3xl font-black text-orange-600 mt-1 md:mt-2">{totalReportItems}</p>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="bg-gray-800 text-white">
                    <th className="p-3 md:p-4 font-bold text-xs md:text-sm">Bill No. & Date</th>
                    <th className="p-3 md:p-4 font-bold text-xs md:text-sm">Customer</th>
                    <th className="p-3 md:p-4 font-bold text-xs md:text-sm">Items Bought</th>
                    <th className="p-3 md:p-4 font-bold text-xs md:text-sm">Discount</th>
                    <th className="p-3 md:p-4 font-bold text-xs md:text-sm text-right">Bill Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredOrders.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 md:p-8 text-center text-gray-500 font-bold">No sales data found.</td></tr>
                  ) : (
                    filteredOrders.map(order => (
                      <tr key={order.id} className="hover:bg-gray-50">
                        <td className="p-3 md:p-4 text-xs">
                          <p className="font-bold text-blue-600 text-sm">{order.billNumber || 'N/A'}</p>
                          <p className="font-mono text-gray-500 mt-0.5">{new Date(order.timestamp).toLocaleString()}</p>
                        </td>
                        <td className="p-3 md:p-4 font-bold text-xs md:text-sm">{order.customerName} <br/><span className="text-[10px] text-gray-400">{order.customerPhone}</span></td>
                        <td className="p-3 md:p-4 text-xs text-gray-600">{order.items.map((i:any) => `${i.name} (x${i.qty})`).join(', ')}</td>
                        <td className="p-3 md:p-4 text-orange-500 text-xs md:text-sm font-bold">{order.discountAmount > 0 ? `- ₹${order.discountAmount.toFixed(2)}` : '-'}</td>
                        <td className="p-3 md:p-4 text-right font-black text-green-600 text-sm md:text-lg">₹{order.grandTotal.toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: INVENTORY (WITH NEW FIELDS & EDIT OPTION) */}
        {activeTab === 'inventory' && (
          <div className="p-4 md:p-8 w-full h-full overflow-y-auto bg-white">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 gap-4">
              <h2 className="text-xl md:text-2xl font-black text-gray-800 flex items-center gap-2"><PackagePlus/> Manage Inventory & Stock</h2>
              <div className="flex gap-2">
                <button onClick={exportToCSV} className="bg-green-100 text-green-700 px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 border border-green-300 hover:bg-green-200 transition-colors"><Download size={16}/> Export</button>
                <label className="bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 border border-blue-300 hover:bg-blue-200 transition-colors cursor-pointer">
                  <Upload size={16}/> Import
                  <input type="file" accept=".csv" className="hidden" onChange={handleImportCSV} />
                </label>
              </div>
            </div>
            
            <div className="bg-gray-50 p-4 md:p-5 rounded-xl border mb-4 md:mb-6 shadow-sm relative">
              {editItemId && (
                <button onClick={() => { setEditItemId(null); setFormItem({name: '', barcode: '', size: '', color: '', purchasePrice: '', price: '', stock: '', vendor: '', purchaseDate: new Date().toISOString().split('T')[0], image: ''}); }} className="absolute top-4 right-4 bg-red-100 text-red-600 px-3 py-1 rounded text-xs font-bold flex items-center gap-1"><X size={14}/> Cancel</button>
              )}
              <h3 className="font-bold text-gray-600 mb-4 uppercase text-xs md:text-sm">{editItemId ? '✏️ Edit Item' : '📦 Add New Item'}</h3>
              
              <form 
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4" 
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!user) return;
                  const itemData = {
                    ...formItem, shopId: user.uid, price: Number(formItem.price), purchasePrice: Number(formItem.purchasePrice), stock: Number(formItem.stock),
                    barcode: formItem.barcode || Math.floor(Math.random()*1000000000).toString()
                  };
                  if (editItemId) {
                    await updateDoc(doc(db, 'inventory', editItemId), itemData);
                    setEditItemId(null);
                  } else {
                    await addDoc(collection(db, 'inventory'), itemData);
                  }
                  setFormItem({ name: '', barcode: '', size: '', color: '', purchasePrice: '', price: '', stock: '', vendor: '', purchaseDate: new Date().toISOString().split('T')[0], image: '' });
                }}
              >
                <div className="lg:col-span-4 flex items-center gap-2 bg-blue-50 border border-blue-200 p-2 rounded-lg">
                  <ScanBarcode className="text-blue-500" size={16} />
                  <input name="barcode" type="text" value={formItem.barcode} onChange={e => setFormItem({...formItem, barcode: e.target.value})} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('item-name-input')?.focus(); } }} placeholder="Scan Barcode here... (Leave blank for auto)" className="w-full bg-transparent outline-none text-sm font-mono font-bold text-blue-700 placeholder-blue-400" />
                </div>

                <input id="item-name-input" required name="name" type="text" placeholder="Item Name (e.g. Shirt) *" value={formItem.name} onChange={e=>setFormItem({...formItem, name:e.target.value})} className="border p-2 rounded outline-none focus:border-blue-500 font-bold text-sm" />
                
                <select name="size" value={formItem.size} onChange={e => {
                  if (e.target.value === 'ADD_NEW') {
                    const newSz = prompt("Naya Size likhein:");
                    if (newSz) { setSizes([...sizes, newSz]); setFormItem({...formItem, size: newSz}); }
                  } else { setFormItem({...formItem, size: e.target.value}); }
                }} className="border p-2 rounded outline-none bg-white focus:border-blue-500 cursor-pointer text-sm">
                  <option value="">Select Size...</option>{sizes.map(s => <option key={s} value={s}>{s}</option>)}<option value="ADD_NEW" className="text-blue-600 font-bold">+ Add New...</option>
                </select>

                <select name="color" value={formItem.color} onChange={e => {
                  if (e.target.value === 'ADD_NEW') {
                    const newCol = prompt("Naya Color likhein:");
                    if (newCol) { setColors([...colors, newCol]); setFormItem({...formItem, color: newCol}); }
                  } else { setFormItem({...formItem, color: e.target.value}); }
                }} className="border p-2 rounded outline-none bg-white focus:border-blue-500 cursor-pointer text-sm">
                  <option value="">Select Color...</option>{colors.map(c => <option key={c} value={c}>{c}</option>)}<option value="ADD_NEW" className="text-blue-600 font-bold">+ Add New...</option>
                </select>

                <select name="vendor" value={formItem.vendor} onChange={e=>setFormItem({...formItem, vendor: e.target.value})} className="border p-2 rounded outline-none bg-white cursor-pointer text-sm">
                  <option value="">Select Vendor...</option>{vendors.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                </select>

                <div className="flex gap-2">
                  <input required name="purchasePrice" type="number" placeholder="Cost (₹) *" value={formItem.purchasePrice} onChange={e=>setFormItem({...formItem, purchasePrice: e.target.value})} className="w-1/2 border border-red-300 bg-red-50 p-2 rounded outline-none focus:border-red-500 font-bold text-sm" />
                  <input required name="price" type="number" placeholder="MRP (₹) *" value={formItem.price} onChange={e=>setFormItem({...formItem, price: e.target.value})} className="w-1/2 border border-green-300 bg-green-50 p-2 rounded outline-none focus:border-green-500 font-bold text-sm" />
                </div>

                <div className="flex gap-2">
                  <input required name="stock" type="number" placeholder="Stock Qty *" value={formItem.stock} onChange={e=>setFormItem({...formItem, stock: e.target.value})} className="w-1/3 border p-2 rounded outline-none focus:border-blue-500 font-bold text-sm" />
                  <input required name="purchaseDate" type="date" value={formItem.purchaseDate} onChange={e=>setFormItem({...formItem, purchaseDate: e.target.value})} className="w-2/3 border p-2 rounded outline-none focus:border-blue-500 text-xs text-gray-500" />
                </div>

                <div className="relative col-span-1 lg:col-span-2">
                  <ImageIcon className="absolute left-2.5 top-2.5 text-gray-400" size={16} />
                  <input name="image" type="text" placeholder="Image URL (Link copy karke dalein)" value={formItem.image} onChange={e=>setFormItem({...formItem, image: e.target.value})} className="w-full border p-2 pl-8 rounded outline-none focus:border-blue-500 text-sm" />
                </div>
                
                <button type="submit" className={`col-span-1 lg:col-span-4 text-white font-black rounded shadow py-3 ${editItemId ? 'bg-amber-500 hover:bg-amber-600' : 'bg-green-600 hover:bg-green-500'}`}>
                  {editItemId ? 'Update Item' : '+ Add Item to Inventory'}
                </button>
              </form>
            </div>
            
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-gray-800 text-white">
                    <th className="p-3">Image & Code</th>
                    <th className="p-3">Name / Size / Color</th>
                    <th className="p-3">Vendor & Date</th>
                    <th className="p-3 text-right">Cost (₹)</th>
                    <th className="p-3 text-right">MRP (₹)</th>
                    <th className="p-3 text-center">Stock</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.length === 0 ? <tr><td colSpan={7} className="p-6 text-center text-gray-500 font-bold">No inventory found. Add or Import items.</td></tr> : inventory.map(item => (
                    <tr key={item.id} className="border-b hover:bg-gray-50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-200 rounded overflow-hidden flex items-center justify-center shrink-0">
                            {item.image ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" /> : <Shirt size={20} className="text-gray-400"/>}
                          </div>
                          <span className="font-mono text-xs text-gray-500">{item.barcode}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <p className="font-bold text-sm text-gray-800">{item.name}</p>
                        <p className="text-xs text-gray-500">{item.size || '-'} {item.color ? `| ${item.color}` : ''}</p>
                      </td>
                      <td className="p-3 text-xs">
                        <p className="font-bold text-gray-600">{item.vendor || '-'}</p>
                        <p className="text-gray-400 mt-0.5">{item.purchaseDate || '-'}</p>
                      </td>
                      <td className="p-3 font-bold text-red-500 text-right">₹{item.purchasePrice || 0}</td>
                      <td className="p-3 font-bold text-green-600 text-right text-base">₹{item.price}</td>
                      <td className={`p-3 font-black text-center text-lg ${item.stock < 5 ? 'text-red-500' : 'text-gray-800'}`}>{item.stock}</td>
                      
                      {/* 🔥 NEW BARCODE PRINT BUTTON ADDED HERE 🔥 */}
                      <td className="p-3 text-center flex items-center justify-center gap-2">
                        {/* 🚀 PRINT BARCODE */}
                        <button onClick={() => printBarcodeLabel(item)} title="Print Barcode Label" className="p-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-800 hover:text-white transition-colors">
                          <ScanBarcode size={16}/>
                        </button>
                        
                        {/* 🚀 DUPLICATE (COPY) ITEM */}
                        <button onClick={() => {
                          setEditItemId(null); // Null मतलब हम नई एंट्री कर रहे हैं
                          setFormItem({
                            name: item.name, barcode: '', size: item.size || '', color: item.color || '',
                            purchasePrice: item.purchasePrice || '', price: item.price, stock: item.stock,
                            vendor: item.vendor || '', purchaseDate: item.purchaseDate || new Date().toISOString().split('T')[0], image: item.image || ''
                          });
                          window.scrollTo(0,0); 
                          alert('Item Copied! Please change details (like Color/Size) and click "+ Add Item to Inventory"');
                        }} title="Duplicate Item" className="p-2 bg-green-50 text-green-600 rounded hover:bg-green-600 hover:text-white transition-colors">
                          <Copy size={16}/>
                        </button>

                        {/* 🚀 EDIT */}
                        <button onClick={() => {
                          setEditItemId(item.id);
                          setFormItem({
                            name: item.name, barcode: item.barcode, size: item.size || '', color: item.color || '',
                            purchasePrice: item.purchasePrice || '', price: item.price, stock: item.stock,
                            vendor: item.vendor || '', purchaseDate: item.purchaseDate || new Date().toISOString().split('T')[0], image: item.image || ''
                          });
                          window.scrollTo(0,0);
                        }} title="Edit Item" className="p-2 bg-blue-50 text-blue-600 rounded hover:bg-blue-600 hover:text-white transition-colors">
                          <Edit3 size={16}/>
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: CUSTOMERS */}
        {activeTab === 'customers' && (
          <div className="p-4 md:p-8 w-full h-full overflow-y-auto bg-white">
            <h2 className="text-xl md:text-2xl font-black text-gray-800 mb-4 md:mb-6 flex items-center gap-2"><Users/> Customer Profiles</h2>
            {customers.length === 0 ? <p className="text-gray-500 font-bold p-4 bg-gray-50 rounded border text-center">No customers found. Data will auto-save on checkout.</p> : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse border min-w-[500px]">
                  <thead><tr className="bg-gray-100"><th className="p-3">Name</th><th className="p-3">Phone</th><th className="p-3">Total Spent (₹)</th><th className="p-3">Last Visit</th></tr></thead>
                  <tbody>
                    {customers.map((c, i) => (<tr key={i} className="border-b hover:bg-gray-50"><td className="p-3 font-bold">{c.name}</td><td className="p-3 font-mono">{c.phone}</td><td className="p-3 font-black text-green-600">₹{c.totalSpent.toFixed(2)}</td><td className="p-3 text-gray-500">{c.lastVisit}</td></tr>))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        
        {/* TAB 5: VENDORS */}
        {activeTab === 'vendors' && (
          <div className="p-4 md:p-8 w-full h-full overflow-y-auto bg-white">
            <h2 className="text-xl md:text-2xl font-black text-gray-800 mb-4 md:mb-6 flex items-center gap-2"><Truck/> Vendors</h2>
            <div className="bg-blue-50 p-4 md:p-5 rounded-xl border border-blue-100 mb-6 flex flex-col sm:flex-row gap-3 md:gap-4">
              <input type="text" id="vName" placeholder="Vendor Name" className="flex-1 p-2 border rounded outline-none focus:border-blue-500" />
              <input type="text" id="vPhone" placeholder="Phone No." className="flex-1 p-2 border rounded outline-none focus:border-blue-500" />
              <button onClick={async ()=>{
                if(!user) return;
                const n = (document.getElementById('vName') as HTMLInputElement).value;
                const p = (document.getElementById('vPhone') as HTMLInputElement).value;
                if(n) { 
                  await addDoc(collection(db, 'vendors'), { shopId: user.uid, name:n, phone:p, supplied:'Miscellaneous' }); 
                  alert('Vendor Added Successfully!'); 
                  (document.getElementById('vName') as HTMLInputElement).value = '';
                  (document.getElementById('vPhone') as HTMLInputElement).value = '';
                }
              }} className="bg-blue-600 text-white px-6 py-2 font-bold rounded hover:bg-blue-700 shadow">Add Vendor</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {vendors.length === 0 ? <p className="text-gray-400 font-bold col-span-3">No vendors added yet.</p> : vendors.map(v => (
                <div key={v.id} className="border p-4 rounded-xl shadow-sm bg-white hover:border-blue-300 transition-colors"><p className="font-black text-lg uppercase text-gray-800">{v.name}</p><p className="font-mono text-gray-500 mt-1">📞 {v.phone}</p></div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: SETTINGS */}
        {activeTab === 'settings' && (
          <div className="p-4 md:p-8 w-full h-full overflow-y-auto bg-white">
            <h2 className="text-xl md:text-2xl font-black text-gray-800 mb-4 md:mb-6 flex items-center gap-2"><Settings/> System Settings</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-4 md:p-6 rounded-xl border space-y-4 shadow-sm">
                <h3 className="font-black text-gray-700 flex items-center gap-2"><User size={18}/> Store Details</h3>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase">Store Name</label>
                  <input type="text" value={storeSettings.name} onChange={e=>setStoreSettings({...storeSettings, name: e.target.value})} className="w-full p-2 border rounded mt-1 font-bold outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase">Store Phone</label>
                  <input type="text" value={storeSettings.phone} onChange={e=>setStoreSettings({...storeSettings, phone: e.target.value})} className="w-full p-2 border rounded mt-1 outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase">Store Address</label>
                  <textarea value={storeSettings.address} onChange={e=>setStoreSettings({...storeSettings, address: e.target.value})} className="w-full p-2 border rounded mt-1 outline-none focus:border-blue-500" />
                </div>
                <div className="border-t pt-4 border-gray-200">
                  <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2"><QrCode size={14}/> UPI ID (For Bill QR Code)</label>
                  <input type="text" placeholder="e.g. 9876543210@paytm" value={storeSettings.upiId} onChange={e=>setStoreSettings({...storeSettings, upiId: e.target.value})} className="w-full p-2 border border-blue-300 bg-blue-50 rounded mt-1 font-mono font-bold outline-none focus:border-blue-600" />
                </div>
              </div>

              <div className="bg-gray-50 p-4 md:p-6 rounded-xl border space-y-6 shadow-sm">
                <h3 className="font-black text-gray-700 flex items-center gap-2"><Bluetooth size={18}/> Hardware & Print Settings</h3>
                
                <div className="bg-white p-4 border rounded-lg shadow-sm">
                  <div className="flex justify-between items-center mb-2">
                    <label className="font-bold text-gray-700 flex items-center gap-2"><ScanBarcode size={16}/> Barcode Scanner (USB/BT)</label>
                    <input type="checkbox" checked={storeSettings.enableScanner} onChange={e => setStoreSettings({...storeSettings, enableScanner: e.target.checked})} className="w-5 h-5 cursor-pointer accent-blue-600" />
                  </div>
                </div>

                <div className="bg-white p-4 border rounded-lg space-y-3 shadow-sm">
                  <div>
                    <label className="font-bold text-gray-700 flex items-center gap-2 mb-2"><Printer size={16}/> Printer Paper Size</label>
                    <select value={storeSettings.paperSize} onChange={e => setStoreSettings({...storeSettings, paperSize: e.target.value})} className="w-full p-2 border rounded text-sm font-bold cursor-pointer outline-none bg-gray-50 focus:border-blue-500">
                      <option value="80mm">80mm Thermal Printer (Standard)</option>
                      <option value="58mm">58mm Thermal Printer (Mini)</option>
                      <option value="A4">A4 Size Printer (Normal/Laser)</option>
                    </select>
                  </div>
                  <div className="border-t pt-3">
                    <label className="font-bold text-gray-700 flex items-center gap-2 mb-2">📱 Mobile Print Method (Android)</label>
                    <select value={storeSettings.printerMode} onChange={e => setStoreSettings({...storeSettings, printerMode: e.target.value})} className="w-full p-2 border rounded text-sm font-bold cursor-pointer outline-none bg-blue-50 border-blue-300 text-blue-800">
                      <option value="browser">Standard Browser Print (PC / iOS / AirPrint)</option>
                      <option value="rawbt">RawBT App (Android Direct Bluetooth)</option>
                    </select>
                    <p className="text-[10px] text-gray-500 mt-1 leading-tight">Mobile se direct BT printer par print nikalne ke liye 'RawBT' select karein aur RawBT app download karein.</p>
                  </div>
                </div>

                <button onClick={async ()=>{
                  if(!user) return;
                  try {
                    await setDoc(doc(db, 'settings', user.uid), { ...storeSettings, shopId: user.uid });
                    alert('Hardware & Store Settings Saved to Cloud Successfully!');
                  } catch(e) { alert("Failed to save settings: " + e); }
                }} className="w-full bg-green-600 text-white font-black py-3 rounded-lg shadow-md hover:bg-green-500 transition-all">Save All Settings to Cloud</button>
              </div>
            </div>
          </div>
        )}

      </div>
      
      {/* MOBILE BOTTOM NAVIGATION */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-gray-900 text-gray-400 flex justify-between px-2 py-2 border-t border-gray-800 z-50">
        <button onClick={() => {setActiveTab('billing'); setShowMobileCart(false);}} className={`flex flex-col items-center p-2 rounded-lg flex-1 ${activeTab==='billing'?'text-blue-400 bg-gray-800':''}`}>
          <ShoppingBag size={20}/><span className="text-[10px] mt-1 font-bold">POS</span>
        </button>
        <button onClick={() => setActiveTab('reports')} className={`flex flex-col items-center p-2 rounded-lg flex-1 ${activeTab==='reports'?'text-blue-400 bg-gray-800':''}`}>
          <BarChart3 size={20}/><span className="text-[10px] mt-1 font-bold">Sales</span>
        </button>
        <button onClick={() => setActiveTab('inventory')} className={`flex flex-col items-center p-2 rounded-lg flex-1 ${activeTab==='inventory'?'text-blue-400 bg-gray-800':''}`}>
          <PackagePlus size={20}/><span className="text-[10px] mt-1 font-bold">Stock</span>
        </button>
        <button onClick={() => setActiveTab('customers')} className={`flex flex-col items-center p-2 rounded-lg flex-1 ${activeTab==='customers'?'text-blue-400 bg-gray-800':''}`}>
          <Users size={20}/><span className="text-[10px] mt-1 font-bold">CRM</span>
        </button>
        <button onClick={() => setActiveTab('settings')} className={`flex flex-col items-center p-2 rounded-lg flex-1 ${activeTab==='settings'?'text-blue-400 bg-gray-800':''}`}>
          <Settings size={20}/><span className="text-[10px] mt-1 font-bold">Settings</span>
        </button>
      </div>

    </div>
  );
}

function SidebarBtn({ icon, label, isActive, onClick, open }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-4 py-3 transition-colors ${isActive ? 'bg-blue-600 text-white border-l-4 border-blue-300' : 'text-gray-400 hover:bg-gray-800 hover:text-white border-l-4 border-transparent'}`}>
      {icon} {open && <span className="font-bold text-sm tracking-wide">{label}</span>}
    </button>
  );
}
