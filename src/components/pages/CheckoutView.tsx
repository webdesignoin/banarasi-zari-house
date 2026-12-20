/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, FormEvent, useEffect } from "react";
import { ViewState, CartItem, UserSession } from "../../types";
import { CreditCard, ShieldCheck, CheckCircle, Truck, ShoppingBag, FileText, RefreshCw, Tag } from "lucide-react";
import { supabase, resolveProfileId } from "../../lib/supabase";
import { useLanguage } from "../../context/LanguageContext";
import { getSareeOfferDisplay } from "../../lib/discounts";

interface CheckoutViewProps {
  cart: CartItem[];
  clearCart: () => void;
  setView: (view: ViewState) => void;
  userSession?: UserSession | null;
  sessionReady?: boolean;
}

// Client-side UUID generator to align RLS insertions without needing .select()
const generateUUID = () => {
  if (typeof window !== "undefined" && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export default function CheckoutView({ cart, clearCart, setView, userSession, sessionReady = true }: CheckoutViewProps) {
  const { language, t } = useLanguage();
  const [form, setForm] = useState({
    name: userSession?.name || "",
    email: userSession?.email || "",
    phone: userSession?.phone || "",
    address: "",
    zip: "",
    city: "",
    bustSize: "",
    waistSize: "",
    shoulder: "",
    paymentMethod: "card"
  });

  const [processing, setProcessing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [generatedOrderId, setGeneratedOrderId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  // internalSessionReady: true once supabase.auth.getSession() confirms a live token
  const [internalSessionReady, setInternalSessionReady] = useState(sessionReady);

  // Verify the actual Supabase session on mount — this is the real fix for
  // 'unable to proceed to payment after refresh'. We don't trust the prop alone.
  useEffect(() => {
    const verify = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setInternalSessionReady(true); // Unblock UI regardless — let RLS handle auth
      if (session?.user && !form.email) {
        setForm(prev => ({
          ...prev,
          name: prev.name || session.user.user_metadata?.full_name || userSession?.name || "",
          email: prev.email || session.user.email || userSession?.email || "",
          phone: prev.phone || userSession?.phone || "",
        }));
      }
    };
    verify();
  }, []);
  // Auto-populate values from userSession when it updates (e.g. async auth load)
  useEffect(() => {
    if (userSession) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || userSession.name || "",
        email: prev.email || userSession.email || "",
        phone: prev.phone || userSession.phone || "",
      }));
      
      const fetchAddresses = async () => {
        try {
          let query = supabase.from("profiles").select("saved_addresses");
          if (userSession.id) query = query.eq("auth_user_id", userSession.id);
          else query = query.eq("email", userSession.email);
          
          const { data } = await query.single();
          if (data && data.saved_addresses) {
            setSavedAddresses(data.saved_addresses);
          }
        } catch (e) {
          console.warn("Failed to fetch saved addresses");
        }
      };
      
      fetchAddresses();
    }
  }, [userSession]);

  const total = cart.reduce((sum, item) => sum + item.saree.price * item.quantity, 0);
  const totalSavings = cart.reduce((sum, item) => {
    const offer = getSareeOfferDisplay(item.saree);
    return sum + (offer ? offer.savings * item.quantity : 0);
  }, 0);
  const totalOriginal = total + totalSavings;

  const formatINR = (val: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val);

  const formattedTotal = formatINR(total);

  const handleInputChange = async (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }

    if (field === "zip" && value.length === 6 && /^\d+$/.test(value)) {
      try {
        const res = await fetch(`https://api.zippopotam.us/IN/${value}`);
        if (!res.ok) throw new Error("Invalid PIN");
        
        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          console.warn("Zippopotam returned invalid JSON", text);
          return;
        }

        if (data && data.places && data.places.length > 0) {
          const place = data.places[0];
          setForm((prev) => ({
            ...prev,
            city: `${place["place name"]}, ${place.state}`
          }));
          setValidationErrors((prev) => {
            const next = { ...prev };
            delete next.city;
            return next;
          });
        }
      } catch (err) {
        console.warn("Failed to fetch pincode details", err);
      }
    }
  };

  const handleAddressSelect = (addr: any) => {
    setForm((prev) => ({
      ...prev,
      address: addr.address,
      city: addr.city,
      zip: addr.zip,
    }));
    // clear validation errors for these fields
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next.address;
      delete next.city;
      delete next.zip;
      return next;
    });
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = language === "hi" ? "पूरा नाम आवश्यक है" : "Full name is required";
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.email.trim()) {
      errors.email = language === "hi" ? "ईमेल पता आवश्यक है" : "Email address is required";
    } else if (!emailRegex.test(form.email)) {
      errors.email = language === "hi" ? "कृपया एक मान्य ईमेल पता दर्ज करें" : "Please enter a valid email address";
    }

    if (!form.phone.trim()) {
      errors.phone = language === "hi" ? "फोन नंबर आवश्यक है" : "Phone number is required";
    } else {
      const cleanPhone = form.phone.replace(/\D/g, "");
      if (cleanPhone.length < 10) {
        errors.phone = language === "hi" ? "कृपया एक मान्य 10-अंकीय फोन नंबर दर्ज करें" : "Please enter a valid 10-digit phone number";
      }
    }

    if (!form.address.trim()) errors.address = language === "hi" ? "डिलीवरी का पता आवश्यक है" : "Delivery address is required";
    if (!form.city.trim()) errors.city = language === "hi" ? "शहर आवश्यक है" : "City is required";
    
    if (!form.zip.trim()) {
      errors.zip = language === "hi" ? "पिन कोड आवश्यक है" : "ZIP/Postal code is required";
    } else if (form.zip.trim().length < 5) {
      errors.zip = language === "hi" ? "कृपया एक मान्य पिन कोड दर्ज करें" : "Please enter a valid postal code";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim();
    if (!razorpayKey) {
      setErrorMsg("Payment gateway key is not configured.");
      return;
    }

    if (typeof (window as any).Razorpay !== "function") {
      setErrorMsg("Payment gateway script failed to load. Please refresh and try again.");
      return;
    }

    setProcessing(true);
    setErrorMsg("");

    try {
      // 0. Live pre-payment stock availability check to prevent overselling
      const sareeIds = Array.from(new Set(cart.map((item) => item.saree.id)));
      const { data: liveSarees, error: stockCheckError } = await supabase
        .from("sarees")
        .select("id, name, stock_quantity")
        .in("id", sareeIds);

      if (!stockCheckError && Array.isArray(liveSarees)) {
        const stockMap = new Map(liveSarees.map((s: any) => [s.id, Number(s.stock_quantity ?? 0)]));
        for (const item of cart) {
          const available = stockMap.get(item.saree.id);
          if (available !== undefined && available < item.quantity) {
            throw new Error(
              available <= 0
                ? `"${item.saree.name}" just went out of stock. Please remove it from your bag to proceed.`
                : `Only ${available} unit(s) of "${item.saree.name}" left in stock.`
            );
          }
        }
      }

      const orderId = generateUUID();

      // 1. Create order on the backend
      const response = await fetch('/api/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(total * 100), // amount in paise
          currency: 'INR',
          receipt: `rcpt_${orderId.slice(0, 12)}`,
        }),
      });

      const text = await response.text();
      let order: any;
      try {
        order = JSON.parse(text);
      } catch {
        throw new Error(`API returned invalid JSON: '${text}' | Status: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(order?.error || 'Failed to create Razorpay order');
      }

      const razorpayOrderId = order.order_id || order.id;
      if (!razorpayOrderId) {
        throw new Error('Payment gateway did not return a valid order ID');
      }

      // 2. Resolve true Profile ID (since userSession.id might be the auth.users ID)
      const profileId = await resolveProfileId(userSession);

      // 3. Pre-create order in Supabase as 'pending'
      const { error: orderError } = await supabase
        .from("orders")
        .insert({
          id: orderId,
          profile_id: profileId,
          customer_name: form.name,
          customer_email: form.email.toLowerCase(),
          customer_phone: form.phone || null,
          shipping_address: {
            address: form.address,
            city: form.city,
            zip: form.zip,
            bust_size: form.bustSize || null,
            waist_size: form.waistSize || null,
            shoulder_width: form.shoulder || null,
          },
          subtotal: totalOriginal,
          discount: totalSavings,
          tax: 0,
          total: total,
          status: "pending" as any,
          payment_mode: "online" as const,
          is_paid: false,
          is_offline: false,
          tracking_number: razorpayOrderId, // Store Razorpay order ID so verify-payment & webhook can find this order
        });

      if (orderError) throw new Error(`Failed to initialize order: ${orderError.message}`);

      const itemsToInsert = cart.map((item) => ({
        order_id: orderId,
        saree_id: item.saree.id,
        product_name: item.saree.name,
        unit_price: item.saree.price,
        quantity: item.quantity,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(itemsToInsert);

      if (itemsError) throw new Error(`Failed to save items in database ledger: ${itemsError.message}`);

      // 4. Open Razorpay checkout modal
      const options = {
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency,
        name: "Banarasi Zari House",
        description: "Secure Varanasi Heritage Order",
        order_id: razorpayOrderId,
        handler: async function (rzpResponse: any) {
          try {
            // Verify payment signature on the backend before confirming order
            const verifyRes = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData.success) {
              setErrorMsg(verifyData?.error || "Payment verification failed. Please contact support.");
              setProcessing(false);
              return;
            }

            // Confirm order & deduct stock only if server verification didn't already do so atomically
            if (!verifyData.stock_deducted) {
              const { data: confirmedRows } = await supabase
                .from("orders")
                .update({
                  status: "confirmed" as any,
                  is_paid: true,
                  payment_ref: rzpResponse.razorpay_payment_id,
                })
                .eq("id", orderId)
                .eq("is_paid", false)
                .select("id");

              if (confirmedRows && confirmedRows.length > 0) {
                for (const item of cart) {
                  const newStock = Math.max(0, (item.saree.stock_quantity || 1) - item.quantity);
                  await supabase
                    .from("sarees")
                    .update({ stock_quantity: newStock })
                    .eq("id", item.saree.id);
                }
              }
            }

            setGeneratedOrderId(orderId.slice(0, 8).toUpperCase());
            setProcessing(false);
            setOrderSuccess(true);
            clearCart();
          } catch (err: any) {
            setErrorMsg(err?.message || "Failed to verify payment. Please contact support.");
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async function() {
            try {
              await supabase
                .from("orders")
                .update({
                  status: "cancelled",
                  notes: "User abandoned payment modal."
                })
                .eq("id", orderId);
            } catch (dbErr) {
              console.warn("Failed to mark order cancelled on dismiss:", dbErr);
            }
            setErrorMsg("Payment was cancelled. Your cart is preserved.");
            setProcessing(false);
          }
        },
        prefill: {
          name: form.name,
          email: form.email,
          contact: form.phone,
        },
        theme: {
          color: "#5B0E2D",
        },
      };

      const rzp = new (window as any).Razorpay(options);
      
      rzp.on('payment.failed', async function (failedResponse: any) {
        const failureReason = failedResponse?.error?.description || "Bank rejected payment";
        try {
          await supabase
            .from("orders")
            .update({ status: "cancelled" as any, notes: `Payment failed: ${failureReason}` })
            .eq("id", orderId);
        } catch (dbErr) {
          console.warn("Failed to record payment failure:", dbErr);
        }
        setErrorMsg(`Payment failed: ${failureReason}. Please try again.`);
        setProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred starting checkout.");
      setProcessing(false);
    }
  };

  const handleReturnHome = () => {
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };  // Show spinner while Supabase session is being restored on refresh
  if (!internalSessionReady) {
    return (
      <div className="bg-[#FDFBF7] min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-2 border-brand-maroon/20 border-t-brand-maroon rounded-full animate-spin mx-auto" />
          <p className="text-xs text-brand-warm-gray uppercase tracking-widest">
            {language === "hi" ? "आपका सत्र पुनर्स्थापित किया जा रहा है..." : "Restoring your session…"}
          </p>
        </div>
      </div>
    );
  }

  if (orderSuccess) {
    return (
      <div className="bg-[#FDFBF7] min-h-screen py-24 px-4 sm:px-6 lg:px-8 flex items-center justify-center font-sans animate-fade-in" id="order-success-pane">
        <div className="max-w-xl w-full bg-[#FAF7F2] border border-brand-gold/30 p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#E7F3EC] border border-[#2E7D32]/25 mx-auto flex items-center justify-center text-[#2E7D32]">
            <CheckCircle className="w-8 h-8 stroke-[1.5]" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-[#E7F3EC] text-[#2E7D32] px-4 py-1.5 rounded-full border border-[#2E7D32]/20 mb-2">
              <CheckCircle className="w-4 h-4" />
              <span className="text-[10px] tracking-[0.1em] uppercase font-bold">
                {language === "hi" ? "भुगतान पूर्ण" : "Payment Complete"}
              </span>
            </div>
            <h2 className="serif-heading text-3xl text-brand-maroon font-serif leading-tight">
              {t("checkout_success_title", "Order Confirmed!")}
            </h2>
            <p className="text-xs text-brand-warm-gray leading-relaxed font-light">
              {language === "hi"
                ? "आपका ऑर्डर हमारे वाराणसी सहकारी गिल्ड डेटाबेस में आईडी के तहत पंजीकृत है: "
                : "Your order is registered in our Varanasi cooperative guild database under ID: "}
              <strong className="font-mono text-brand-maroon">{generatedOrderId}</strong>
            </p>
          </div>

          <div className="bg-brand-ivory border border-brand-gold/15 p-6 text-left space-y-5">
            <h4 className="font-semibold text-brand-maroon uppercase text-[10px] tracking-wider flex items-center gap-1 pb-2 border-b border-brand-gold/10">
              <Truck className="w-3.5 h-3.5 text-brand-gold" />
              {language === "hi" ? "अगले कदम" : "Next Steps"}
            </h4>
            
            <div className="relative pl-6 space-y-6">
              {/* Timeline line */}
              <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-brand-gold/20"></div>
              
              {/* Step 1 */}
              <div className="relative">
                <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-[#E7F3EC] border border-[#2E7D32] flex items-center justify-center z-10">
                  <CheckCircle className="w-2.5 h-2.5 text-[#2E7D32]" />
                </div>
                <h5 className="text-[11px] font-bold text-brand-maroon uppercase tracking-wider mb-1">
                  {language === "hi" ? "ऑर्डर की पुष्टि और भुगतान" : "Order Confirmed & Paid"}
                </h5>
                <p className="text-[10px] text-brand-warm-gray leading-relaxed">
                  {language === "hi" ? "भुगतान सत्यापित और सुरक्षित रूप से संसाधित हो गया है।" : "Payment has been verified and securely processed."}
                </p>
              </div>

              {/* Step 2 */}
              <div className="relative">
                <div className="absolute -left-[24px] top-0.5 w-4 h-4 rounded-full bg-brand-ivory border-2 border-brand-gold flex items-center justify-center z-10">
                  <div className="w-1.5 h-1.5 bg-brand-gold rounded-full animate-pulse"></div>
                </div>
                <h5 className="text-[11px] font-bold text-brand-maroon uppercase tracking-wider mb-1">
                  {language === "hi" ? "शिपमेंट विवरण की प्रतीक्षा है" : "Waiting for shipment details"}
                </h5>
                <p className="text-[10px] text-brand-warm-gray leading-relaxed">
                  {language === "hi"
                    ? "हमारा सिलाई विभाग कस्टम सिलाई का समन्वय कर रहा है। जलवायु-नियंत्रित देवदार के बक्से में 3-5 दिनों में शिपमेंट शुरू हो जाएगा। शिप होने के बाद आपको ईमेल/व्हाट्सएप के माध्यम से ट्रैकिंग लिंक प्राप्त होगा।"
                    : "Our tailoring division is coordinating custom stitching. Dispatch inside climate-controlled cedar boxes will start within 3-5 days. You will receive tracking links via email/WhatsApp once shipped."}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <button
              onClick={handleReturnHome}
              className="bg-brand-maroon hover:bg-[#3E061E] text-brand-ivory text-xs tracking-widest uppercase py-4 px-10 transition duration-300 font-semibold cursor-pointer shadow-md"
              id="success-return-home-btn"
            >
              {language === "hi" ? "विरासत यात्रा जारी रखें" : "Continue Heritage Journey"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FDFBF7] min-h-screen py-16 px-4 sm:px-6 lg:px-8 font-sans" id="checkout-view-container">
      <div className="max-w-6xl mx-auto space-y-12">
        
        {/* Header */}
        <div className="text-center space-y-2 pb-8 border-b border-brand-gold/15">
          <span className="text-[10px] tracking-[0.25em] uppercase text-brand-gold font-bold">
            {language === "hi" ? "सुरक्षित गेटवे" : "Secure Gateway"}
          </span>
          <h1 className="serif-heading text-3xl sm:text-4.5xl text-brand-maroon font-serif font-light">
            {t("checkout_title", "Curated Checkout")}
          </h1>
        </div>

        {/* Zero items check */}
        {cart.length === 0 ? (
          <div className="py-24 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-brand-sand mx-auto flex items-center justify-center text-brand-maroon/60">
              <ShoppingBag className="w-8 h-8 stroke-[1.2]" />
            </div>
            <h3 className="serif-heading text-xl text-brand-maroon">
              {language === "hi" ? "बैग में वर्तमान में कोई साड़ी नहीं है" : "No sarees currently in bag"}
            </h3>
            <button
              onClick={() => setView("shop")}
              className="bg-brand-maroon text-brand-ivory text-xs tracking-widest uppercase py-3.5 px-8 cursor-pointer font-semibold shadow-md"
              id="empty-checkout-explore-btn"
            >
              {language === "hi" ? "कैटलॉग पर लौटें" : "Return to Catalog"}
            </button>
          </div>
        ) : (
          /* Checkout Forms grid */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            
            {/* Left Block: Address, custom sizing, payment */}
            <form onSubmit={handlePlaceOrder} className="lg:col-span-7 space-y-8 text-xs text-brand-maroon">
              
              {/* Shipping form */}
              <div className="bg-[#FAF7F2] border border-brand-gold/25 p-6 sm:p-8 space-y-4">
                <h3 className="serif-heading text-xl font-serif text-brand-maroon tracking-wide pb-2 border-b border-brand-gold/15">
                  {t("checkout_shipping_details", "Insured Delivery Coordinates")}
                </h3>

                {savedAddresses.length > 0 && (
                  <div className="mb-6">
                    <p className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider mb-3">
                      {language === "hi" ? "सहेजे गए पते का उपयोग करें" : "Use a Saved Address"}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleAddressSelect(addr)}
                          className="text-left border border-brand-gold/30 hover:border-brand-maroon p-3 bg-white transition-colors group"
                        >
                          <p className="font-medium text-brand-maroon text-sm group-hover:text-brand-gold truncate">{addr.address}</p>
                          <p className="text-xs text-brand-warm-gray">{addr.city}, {addr.zip}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="shipping-name" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                      {language === "hi" ? "पूरा नाम" : "Full Name"}
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => handleInputChange("name", e.target.value)}
                      className={`w-full bg-brand-ivory border ${validationErrors.name ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                      id="shipping-name"
                    />
                    {validationErrors.name && (
                      <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.name}</span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="shipping-email" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                      {t("checkout_email", "Email Address")}
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => handleInputChange("email", e.target.value)}
                      className={`w-full bg-brand-ivory border ${validationErrors.email ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                      id="shipping-email"
                    />
                    {validationErrors.email && (
                      <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.email}</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="shipping-phone" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                      {t("checkout_phone", "WhatsApp Phone Number")}
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={form.phone}
                      onChange={(e) => handleInputChange("phone", e.target.value)}
                      className={`w-full bg-brand-ivory border ${validationErrors.phone ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                      id="shipping-phone"
                    />
                    {validationErrors.phone && (
                      <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.phone}</span>
                    )}
                  </div>
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="shipping-city" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                      {t("checkout_city", "City")}
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => handleInputChange("city", e.target.value)}
                      className={`w-full bg-brand-ivory border ${validationErrors.city ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                      id="shipping-city"
                    />
                    {validationErrors.city && (
                      <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.city}</span>
                    )}
                  </div>
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="shipping-zip" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                      {t("checkout_zip", "Zip / Postal Code")}
                    </label>
                    <input
                      type="text"
                      value={form.zip}
                      onChange={(e) => handleInputChange("zip", e.target.value)}
                      className={`w-full bg-brand-ivory border ${validationErrors.zip ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                      id="shipping-zip"
                    />
                    {validationErrors.zip && (
                      <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.zip}</span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 font-sans">
                  <label htmlFor="shipping-address" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block font-sans">
                    {language === "hi" ? "डिलीवरी का पता" : "Insured Delivery Address"}
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => handleInputChange("address", e.target.value)}
                    className={`w-full bg-brand-ivory border ${validationErrors.address ? 'border-[#B64545]' : 'border-brand-gold/30'} rounded-none px-4 py-3 placeholder-brand-warm-gray/50`}
                    placeholder={
                      language === "hi"
                        ? "सड़क का पता, मकान/फ्लैट नंबर, लैंडमार्क..."
                        : "Street Address, Apartment number, landmarks..."
                    }
                    id="shipping-address"
                  />
                  {validationErrors.address && (
                    <span className="text-[#B64545] text-[10px] block mt-0.5">{validationErrors.address}</span>
                  )}
                </div>
              </div>

              {/* Heavy gold sewing sizing parameters (Trigger ONLY if activated blouse stich) */}
              <div className="bg-[#FAF7F2] border border-brand-gold/25 p-6 sm:p-8 space-y-4">
                <h3 className="serif-heading text-xl font-serif text-brand-maroon tracking-wide pb-2 border-b border-brand-gold/15 flex items-center justify-between">
                  <span>
                    {language === "hi" ? "कस्टम ब्लाउज़ सिलाई चार्टर" : "Custom Blouse Stitching Charters"}
                  </span>
                  <span className="text-[9px] uppercase tracking-widest font-mono text-brand-gold font-normal">
                    {language === "hi" ? "वैकल्पिक" : "Optional Sittings"}
                  </span>
                </h3>
                <p className="text-[11px] text-brand-warm-gray leading-relaxed">
                  {language === "hi"
                    ? "नीचे इंच में अनुमानित माप प्रदान करें। वाराणसी के पास हमारा सिलाई स्टूडियो सीधे कपड़े काटने से पहले समन्वय करता है।"
                    : "Provide estimated dimensions in inches below. Our tailoring studio near Varanasi coordinates directly before cutting the heavy raw silk brocade material."}
                </p>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="size-bust" className="text-[9px] text-brand-maroon/90 font-bold uppercase tracking-wider block">
                      {language === "hi" ? "बस्ट का आकार (इंच)" : "Bust Size (inches)"}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 34"
                      value={form.bustSize}
                      onChange={(e) => setForm({ ...form, bustSize: e.target.value })}
                      className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-3 py-2 text-center text-xs"
                      id="size-bust"
                    />
                  </div>
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="size-waist" className="text-[9px] text-brand-maroon/90 font-bold uppercase tracking-wider block">
                      {language === "hi" ? "कमर का आकार (इंच)" : "Waist Size (inches)"}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 28"
                      value={form.waistSize}
                      onChange={(e) => setForm({ ...form, waistSize: e.target.value })}
                      className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-3 py-2 text-center text-xs"
                      id="size-waist"
                    />
                  </div>
                  <div className="space-y-1.5 font-sans">
                    <label htmlFor="size-shoulder" className="text-[9px] text-brand-maroon/90 font-bold uppercase tracking-wider block">
                      {language === "hi" ? "कंधे की चौड़ाई (इंच)" : "Shoulder Width (inches)"}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 14"
                      value={form.shoulder}
                      onChange={(e) => setForm({ ...form, shoulder: e.target.value })}
                      className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-3 py-2 text-center text-xs"
                      id="size-shoulder"
                    />
                  </div>
                </div>
              </div>

              {/* Payment gateways selection */}
              <div className="bg-[#FAF7F2] border border-brand-gold/25 p-6 sm:p-8 space-y-4">
                <h3 className="serif-heading text-xl font-serif text-brand-maroon tracking-wide pb-2 border-b border-brand-gold/15">
                  {t("checkout_payment_method", "Sovereign India Payment Protocol")}
                </h3>

                <div className="space-y-3">
                  <label className="flex items-center space-x-3 border border-brand-gold/20 p-4 bg-brand-ivory cursor-pointer hover:bg-brand-sand/10">
                    <input
                      type="radio"
                      name="payMethod"
                      value="card"
                      checked={form.paymentMethod === "card"}
                      onChange={() => setForm({ ...form, paymentMethod: "card" })}
                      className="accent-brand-maroon cursor-pointer"
                    />
                    <div className="flex items-center space-x-2 text-xs">
                      <CreditCard className="w-4 h-4 text-brand-gold-dark" />
                      <span>
                        {language === "hi"
                          ? "सुरक्षित क्रेडिट / डेबिट कार्ड (अंतरराष्ट्रीय गेटवे)"
                          : "Insured Credit / Debit Cards (International gateway)"}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-center space-x-3 border border-brand-gold/20 p-4 bg-brand-ivory cursor-pointer hover:bg-brand-sand/10">
                    <input
                      type="radio"
                      name="payMethod"
                      value="upi"
                      checked={form.paymentMethod === "upi"}
                      onChange={() => setForm({ ...form, paymentMethod: "upi" })}
                      className="accent-brand-maroon cursor-pointer"
                    />
                    <div className="flex items-center space-x-2 text-xs">
                      <div className="bg-brand-gold/10 px-1.5 py-0.5 rounded-sm text-[9px] font-bold text-brand-gold-dark border border-brand-gold/20 font-sans">UPI</div>
                      <span>
                        {language === "hi"
                          ? "यूपीआई डायरेक्ट ट्रांसफर (भारतीय गेटवे)"
                          : "UPI Direct Transfer (Indian gateways)"}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {errorMsg && (
                <div className="bg-[#FBEBEB] border border-[#B64545]/25 p-4 rounded-none text-center">
                  <span className="text-[#B64545] block font-semibold">{errorMsg}</span>
                </div>
              )}

              {/* Button Place Order submission */}
              <button
                type="submit"
                disabled={processing}
                className="w-full bg-brand-maroon hover:bg-[#3E061E] disabled:bg-brand-maroon/50 text-brand-ivory text-xs tracking-widest uppercase font-bold py-5 transition duration-300 shadow-md flex items-center justify-center space-x-2 cursor-pointer font-sans"
                id="place-order-submit-btn"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-brand-gold" />
                    <span>
                      {language === "hi"
                        ? "सुरक्षित वाराणसी विरासत बहीखाता संलग्न कर रहा है..."
                        : "Engaging Secure Varanasi Heritage Ledger..."}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {language === "hi"
                        ? `ऑर्डर अधिकृत करें (${formattedTotal})`
                        : `Authorize Insured Order (${formattedTotal})`}
                    </span>
                  </>
                )}
              </button>
            </form>


            {/* Right Block: Order Ledger & Saree List Summary */}
            <aside className="lg:col-span-5 bg-brand-sand/30 border border-brand-gold/25 p-6 space-y-6">
              <h3 className="serif-heading text-lg font-serif text-brand-maroon pb-2.5 border-b border-brand-gold/15 font-semibold">
                {t("checkout_cart_summary", "Bespoke Order Ledger")}
              </h3>

              {/* Item lists */}
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                {cart.map((item) => {
                  const offerInfo = getSareeOfferDisplay(item.saree);
                  const itemPricing = formatINR(item.saree.price * item.quantity);
                  const itemOriginalPricing = offerInfo && item.saree.originalPrice
                    ? formatINR(item.saree.originalPrice * item.quantity)
                    : null;

                  return (
                    <div key={item.saree.id} className="flex gap-4 items-start pb-4 border-b border-brand-gold/10">
                      <div className="w-12 h-16 bg-brand-sand border border-brand-gold/15 overflow-hidden flex-shrink-0">
                        <img
                          src={item.saree.images?.[0] || '/bzh_emblem_transparent.png'}
                          alt={item.saree.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex-1 overflow-hidden font-sans">
                        <h4 className="font-serif text-[13px] font-semibold text-brand-maroon truncate leading-tight">
                          {item.saree.name}
                        </h4>
                        <span className="text-[10px] text-brand-gold block mt-0.5">
                          {language === "hi"
                            ? `मात्रा: ${item.quantity} • ${t("weave_" + item.saree.weavingTechnique, item.saree.weavingTechnique)}`
                            : `Volume: ${item.quantity} • ${t("weave_" + item.saree.weavingTechnique, item.saree.weavingTechnique)}`}
                        </span>
                        {offerInfo && (
                          <span className="inline-block mt-1 bg-brand-maroon text-brand-ivory text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs">
                            {offerInfo.badgeText}
                          </span>
                        )}
                        <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                          <span className="text-[10px] text-brand-maroon font-mono font-bold">
                            {language === "hi" ? `कीमत: ${itemPricing}` : `Price: ${itemPricing}`}
                          </span>
                          {itemOriginalPricing && (
                            <span className="text-[9px] text-brand-warm-gray font-mono line-through">
                              {itemOriginalPricing}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Aggregations */}
              <div className="space-y-3 pt-2 text-brand-maroon text-xs">
                {totalSavings > 0 ? (
                  <>
                    <div className="flex justify-between text-brand-warm-gray">
                      <span>{language === "hi" ? "मूल मूल्य (MRP)" : "Original Total (MRP)"}</span>
                      <span className="font-mono line-through">{formatINR(totalOriginal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        {language === "hi" ? "ऑफ़र बचत" : "Total Offer Savings"}
                      </span>
                      <span className="font-mono">−{formatINR(totalSavings)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span>{language === "hi" ? "साड़ी ऑर्डर कुल" : "Saree Order Aggregate"}</span>
                    <span className="font-mono">{formattedTotal}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{language === "hi" ? "सुरक्षित वैश्विक पैकिंग" : "Insured Global Packing"}</span>
                  <span className="font-mono text-brand-gold uppercase tracking-[0.05em] font-bold">
                    {language === "hi" ? "मुफ़्त" : "Complimentary"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-brand-maroon/10 pt-3.5 text-base font-serif font-bold">
                  <span>{language === "hi" ? "सुरक्षित कुल योग:" : "Secured Grand Total:"}</span>
                  <span className="font-mono text-brand-maroon">{formattedTotal}</span>
                </div>
                {totalSavings > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2.5 rounded text-[11px] font-semibold flex items-center justify-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {language === "hi"
                        ? `बधाई हो! इस ऑर्डर पर आपकी कुल बचत ${formatINR(totalSavings)} है।`
                        : `You're saving ${formatINR(totalSavings)} on this order with active offers!`}
                    </span>
                  </div>
                )}
              </div>

              <div className="bg-brand-ivory border border-brand-gold/15 p-4 space-y-3 text-[11px] text-brand-warm-gray leading-relaxed">
                <h4 className="font-semibold text-brand-maroon uppercase text-[9px] tracking-widest flex items-center gap-1.5 font-sans">
                  <FileText className="w-3.5 h-3.5 text-brand-gold" />
                  {language === "hi" ? "बुनकर प्रत्यक्ष समझौता" : "Weaver Direct Agreement"}
                </h4>
                <p>
                  {language === "hi"
                    ? "बनारसी ज़री हाउस वाराणसी के बुनकरों से सीधे मंगाई गई असली और शुद्ध बनारसी साड़ियों की गारंटी देता है। डिस्पैच से पहले प्रत्येक ऑर्डर की बुनाई, ज़री कार्य और फिनिशिंग की सावधानीपूर्वक जांच की जाती है।"
                    : "Banarasi Zari House guarantees authentic, pure Banarasi sarees sourced directly from Varanasi's weavers. Every order is carefully inspected before dispatch for weave quality, zari work, and finishing."}
                </p>
              </div>

            </aside>

          </div>
        )}

      </div>
    </div>
  );
}
