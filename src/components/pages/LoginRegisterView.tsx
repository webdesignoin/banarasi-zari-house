/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, FormEvent } from "react";
import { ViewState, UserSession } from "../../types";
import {
  User, ShieldCheck, Mail, Lock, Unlock, EyeOff, ClipboardList,
  HelpCircle, PhoneCall, LayoutDashboard, Users, ShoppingBag, IndianRupee, RefreshCw
} from "lucide-react";
import { supabase, isMock } from "../../lib/supabase";
import { useLanguage } from "../../context/LanguageContext";

interface LoginRegisterViewProps {
  setView: (view: ViewState) => void;
  setUserSession: (session: UserSession | null) => void;
  userSession: UserSession | null;
  setAppLoading?: (loading: boolean) => void;
  postLoginRedirect?: ViewState | null;
  setPostLoginRedirect?: (v: ViewState | null) => void;
}

export default function LoginRegisterView({
  setView,
  setUserSession,
  userSession,
  setAppLoading,
  postLoginRedirect,
  setPostLoginRedirect,
}: LoginRegisterViewProps) {
  const { language } = useLanguage();
  const [isLogin, setIsLogin] = useState(true);
  const [inp, setInp] = useState({ name: "", email: "", password: "" });

  const tAuth = (key: string): string => {
    if (language === "hi") {
      const trans: Record<string, string> = {
        "Join The Guild": "गिल्ड में शामिल हों",
        "Registry Credentials": "पंजीकरण क्रेडेंशियल",
        "Welcome back. Log in to preview dispatches.": "वापसी पर स्वागत है। प्रेषण देखने के लिए लॉगिन करें।",
        "Create a secure account to track loom milestones.": "करघे के चरणों को ट्रैक करने के लिए एक सुरक्षित खाता बनाएं।",
        "Full Name": "पूरा नाम",
        "Your name": "आपका नाम",
        "Email Address": "ईमेल पता",
        "Password": "पासवर्ड",
        "Sign In": "साइन इन करें",
        "Create Account": "खाता बनाएं",
        "By registering you agree to our Heritage Craft Privacy Charter and Cooperative Terms of Service.": "पंजीकरण करके आप हमारे हेरिटेज क्राफ्ट प्राइवेसी चार्टर और सहकारी सेवा शर्तों से सहमत होते हैं।",
        "New to Banarasi Zari House? ": "बनारसी ज़री हाउस में नए हैं? ",
        "Already a member? ": "पहले से ही सदस्य हैं? ",
        "Create an Account": "खाता बनाएं",
        "Log In Credentials": "लॉग इन क्रेडेंशियल",
        "Or": "या",
        "Continue with Google": "गूगल के साथ जारी रखें",
        "Verified Sovereign Weaving Alliance Protocol": "सत्यापित संप्रभु बुनाई गठबंधन प्रोटोकॉल",
        "Artisan Guild Profile": "कारीगर गिल्ड प्रोफ़ाइल",
        "Historic client records": "ऐतिहासिक ग्राहक रिकॉर्ड",
        "No prior archival orders registered yet.": "अभी तक कोई पूर्व अभिलेखीय आदेश पंजीकृत नहीं है।",
        "Your Banarasi Zari House account grants you access to live dispatches, loom previews, and preferred bridal tailor consultations.": "आपका बनारसी ज़री हाउस खाता आपको लाइव प्रेषण, करघे के पूर्वावलोकन और पसंदीदा ब्राइडल दर्जी परामर्श तक पहुंच प्रदान करता है।",
        "Browse Heirloom Saree Catalogue": "विरासत साड़ी कैटलॉग ब्राउज़ करें",
        "Sign Out Of Heritage Account": "विरासत खाते से साइन आउट करें",
        "Signing in...": "साइन इन हो रहा है...",
        "Authenticating...": "प्रमाणित किया जा रहा है...",
        "Account created! Please check your email to verify your account before signing in.": "खाता बन गया! कृपया साइन इन करने से पहले अपने खाते को सत्यापित करने के लिए अपना ईमेल जांचें।",
        "Google Login is mocked in this environment. Please use email or phone.": "गूगल लॉगिन इस परिवेश में नकली (mocked) है। कृपया ईमेल या फोन का उपयोग करें।",
        "Logged out successfully.": "सफलतापूर्वक लॉग आउट हो गया।"
      };
      return trans[key] || key;
    }
    return key;
  };

  // Redirect logic upon successful login
  useEffect(() => {
    if (userSession) {
      if (postLoginRedirect) {
        setView(postLoginRedirect);
        if (setPostLoginRedirect) setPostLoginRedirect(null);
      } else if (userSession.is_admin) {
        setView("admin-console");
      } else {
        setView("home");
      }
    }
  }, [userSession, setView, postLoginRedirect, setPostLoginRedirect]);

  // Phone Auth States
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpToken, setOtpToken] = useState("");
  const [otpValue, setOtpValue] = useState("");

  // Auth States
  const [submitFeedback, setSubmitFeedback] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const showMsg = (msg: string) => {
    setSubmitFeedback(tAuth(msg));
    setTimeout(() => setSubmitFeedback(""), 4000);
  };

  // ── Email Auth ────────────────────────────────────────────────────────────
  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inp.email || !inp.password) return;
    setIsLoading(true);
    try {
      if (isMock) {
        const mockSession = { id: "mock-id", name: inp.name || "Mock User", email: inp.email, is_admin: false };
        setUserSession(mockSession);
        localStorage.setItem("bzh_user", JSON.stringify(mockSession));
        return;
      }

      if (isLogin) {
        // Clear any stale cached session before fresh login
        localStorage.removeItem("bzh_user");

        const { error } = await supabase.auth.signInWithPassword({ email: inp.email, password: inp.password });
        if (error) { showMsg(error.message); return; }

        // onAuthStateChange in App.tsx will handle profile fetch, setUserSession, and routing.
        // Show brief feedback while the auth listener processes.
        showMsg("Signing in...");
      } else {
        const { data, error } = await supabase.auth.signUp({ email: inp.email, password: inp.password });
        if (error) { showMsg(error.message); return; }
        if (data.user) {
          await supabase.from("profiles").upsert(
            { auth_user_id: data.user.id, name: inp.name || inp.email.split("@")[0], email: inp.email, source: "online" },
            { onConflict: "auth_user_id" }
          );
          showMsg("Account created! Please check your email to verify your account before signing in.");
        }
      }
    } catch (err: any) {
      showMsg(err.message || "An error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── Phone Auth ────────────────────────────────────────────────────────────
  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) { showMsg(error.message); return; }
      setOtpSent(true);
      showMsg("OTP sent to " + phone);
    } catch (err: any) {
      showMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!otpValue) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ phone, token: otpValue, type: "sms" });
      if (error) { showMsg(error.message); return; }
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("auth_user_id", data.user.id)
          .maybeSingle();
        const session: UserSession = {
          id: data.user.id,
          profile_id: profile?.id,
          name: profile?.name || phone,
          email: data.user.email || "",
          is_admin: profile?.is_admin || false,
          phone,
        };
        setUserSession(session);
        localStorage.setItem("bzh_user", JSON.stringify(session));
      }
    } catch (err: any) {
      showMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    supabase.auth.signOut();
    setUserSession(null);
    localStorage.removeItem("bzh_user");
    showMsg("Logged out successfully.");
  };

  return (
    <div
      className="relative min-h-[calc(100svh-60px)] sm:min-h-[calc(100svh-64px)] w-full font-sans overflow-hidden bg-[#14050B] flex items-center justify-center py-3 px-3 sm:py-6 sm:px-6 lg:py-12 lg:px-8"
      id="login-register-view"
    >
      {/* Subtle ambient background glow behind split card */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35 blur-3xl scale-110"
        style={{
          backgroundImage: "url('/COVERPHOTO.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 bg-[#120409]/70" aria-hidden="true" />

      {/* ── Split-Screen Luxury Card Using COVERPHOTO.png ─────────────────── */}
      <div className="relative z-10 w-full max-w-6xl rounded-2xl lg:rounded-3xl overflow-hidden border border-brand-gold/25 shadow-[0_32px_90px_rgba(0,0,0,0.75)] bg-[#1C050E] animate-fade-in">
        {/* Continuous desktop background image */}
        <img
          src="/COVERPHOTO.png"
          alt="Banarasi Zari House"
          className="hidden lg:block absolute inset-0 w-full h-full object-cover object-left select-none pointer-events-none"
          fetchPriority="high"
        />
        {/* Gentle dark gradient only over the right half so the saree glows behind the form and the left logo stays crystal clear */}
        <div
          className="hidden lg:block absolute inset-0 bg-gradient-to-r from-transparent via-[#1C050E]/20 to-[#14040A]/80 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative flex flex-col lg:flex-row lg:min-h-[560px]">
          {/* ── LEFT SECTION: Cover Image Banner (desktop always; mobile/tablet only when height >= 760px) ── */}
          <div className="hidden [@media(min-height:760px)]:flex lg:flex relative w-full lg:w-[44%] flex-col justify-end h-[185px] sm:h-[220px] lg:h-auto lg:min-h-full overflow-hidden shrink-0">
            {/* Mobile / Tablet banner crop showing the left logo & saree glow */}
            <img
              src="/COVERPHOTO.png"
              alt="Banarasi Zari House"
              className="lg:hidden absolute inset-0 w-full h-full object-cover object-left"
              fetchPriority="high"
            />
            <div
              className="lg:hidden absolute inset-0 bg-gradient-to-b from-transparent via-[#1C050E]/15 to-[#1C050E]"
              aria-hidden="true"
            />

            {/* Minimal bottom edge accent only on desktop (keeps logo completely clear) */}
            <div className="hidden lg:block relative z-10 p-8 bg-gradient-to-t from-[#120409]/75 via-[#120409]/25 to-transparent">
              <p className="text-[10px] uppercase tracking-[0.28em] text-[#E5C98B]/90 font-semibold">
                {language === "hi" ? "वाराणसी की विरासत बुनाई" : "Varanasi Heritage Weaves"}
              </p>
            </div>
          </div>

          {/* ── RIGHT SECTION: New Glassmorphic Auth Form ───────────────────── */}
          <div className="relative w-full lg:w-[56%] flex items-center justify-center p-0 sm:p-6 lg:p-10 xl:p-12">
            {/* Mobile subtle background texture */}
            <div
              className="lg:hidden absolute inset-0 opacity-35"
              style={{
                backgroundImage: "url('/COVERPHOTO.png')",
                backgroundSize: "cover",
                backgroundPosition: "85% center",
              }}
              aria-hidden="true"
            />
            <div className="lg:hidden absolute inset-0 bg-[#1C050E]/75" aria-hidden="true" />

            <div className="relative z-10 w-full sm:max-w-md rounded-2xl bg-[#1C050E]/78 backdrop-blur-xl sm:border border-brand-gold/30 shadow-[0_24px_70px_rgba(0,0,0,0.55)] p-5 sm:p-8 space-y-3.5 sm:space-y-5">
              {/* Thin top gold hairline highlight */}
              <div
                className="pointer-events-none absolute top-0 left-8 right-8 h-[1px] bg-gradient-to-r from-transparent via-[#E5C98B]/70 to-transparent"
                aria-hidden="true"
              />

              {/* Compact inline logo fallback on short mobile/tablet screens when cover banner is hidden */}
              <div className="flex [@media(min-height:760px)]:hidden lg:hidden items-center justify-center gap-2.5 pb-1">
                <img
                  src="/bzh_emblem_transparent.png"
                  alt="Banarasi Zari House"
                  className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(229,201,139,0.25)]"
                />
                <div className="text-left leading-tight">
                  <p className="serif-heading text-sm font-bold text-[#FDFBF7] tracking-wide">
                    Banarasi <span className="font-serif italic text-[#E5C98B]">Zari</span> House
                  </p>
                  <p className="text-[8px] uppercase tracking-[0.24em] text-[#E5C98B]/80 font-semibold">
                    {language === "hi" ? "वाराणसी की विरासत बुनाई" : "Varanasi Heritage Weaves"}
                  </p>
                </div>
              </div>

              {userSession ? (
                /* ── Profile card — regular (non-admin) users ── */
                <div className="space-y-6">
                  <div className="text-center space-y-3">
                    <div className="w-16 h-16 rounded-full bg-brand-gold/15 border border-brand-gold/35 mx-auto flex items-center justify-center text-[#E5C98B] shadow-inner">
                      <User className="w-8 h-8 stroke-[1.5]" />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] uppercase tracking-[0.24em] text-[#E5C98B] font-bold">
                        {tAuth("Artisan Guild Profile")}
                      </span>
                      <h2 className="serif-heading text-2xl sm:text-3xl text-[#FDFBF7] font-semibold">
                        {userSession.name}
                      </h2>
                      <p className="text-xs text-[#E5D5C0]/75 font-mono">{userSession.email}</p>
                    </div>
                  </div>

                  <div className="border-t border-b border-brand-gold/20 py-4 text-xs text-[#E5D5C0]/80 space-y-2 text-left">
                    <span className="text-[10px] uppercase font-bold text-[#E5C98B] tracking-wider font-sans mb-2 flex items-center gap-1.5">
                      <ClipboardList className="w-3.5 h-3.5 text-[#E5C98B]" />
                      {tAuth("Historic client records")}
                    </span>
                    <p className="italic text-[#E5D5C0]/60">{tAuth("No prior archival orders registered yet.")}</p>
                    <p className="leading-relaxed">
                      {tAuth("Your Banarasi Zari House account grants you access to live dispatches, loom previews, and preferred bridal tailor consultations.")}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <button
                      onClick={() => setView("shop")}
                      className="w-full bg-gradient-to-r from-[#D4B47C] via-[#C5A059] to-[#B08A44] hover:brightness-110 text-[#1C050E] text-xs uppercase tracking-[0.18em] font-bold py-3.5 rounded-xl cursor-pointer shadow-[0_10px_28px_rgba(197,160,89,0.28)] transition active:scale-[0.99]"
                      id="profile-browse-shop-btn"
                    >
                      {tAuth("Browse Heirloom Saree Catalogue")}
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-center text-[11px] text-[#F2A7A7] hover:text-[#FDFBF7] underline tracking-wider cursor-pointer font-sans transition"
                      id="profile-logout-btn"
                    >
                      {tAuth("Sign Out Of Heritage Account")}
                    </button>
                  </div>
                </div>
              ) : (
                /* ── Sign in / Register form ── */
                <>
                  {/* Mode Switcher Pill */}
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.06] border border-brand-gold/20">
                    <button
                      type="button"
                      onClick={() => { setIsLogin(true); setSubmitFeedback(""); }}
                      className={`py-1.5 sm:py-2 text-[11px] uppercase tracking-[0.16em] font-bold rounded-lg transition-all cursor-pointer ${
                        isLogin
                          ? "bg-gradient-to-r from-[#D4B47C] to-[#B8924C] text-[#1C050E] shadow-md"
                          : "text-[#E5D5C0]/75 hover:text-[#FDFBF7]"
                      }`}
                    >
                      {tAuth("Sign In")}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsLogin(false); setSubmitFeedback(""); }}
                      className={`py-1.5 sm:py-2 text-[11px] uppercase tracking-[0.16em] font-bold rounded-lg transition-all cursor-pointer ${
                        !isLogin
                          ? "bg-gradient-to-r from-[#D4B47C] to-[#B8924C] text-[#1C050E] shadow-md"
                          : "text-[#E5D5C0]/75 hover:text-[#FDFBF7]"
                      }`}
                    >
                      {tAuth("Create Account")}
                    </button>
                  </div>

                  {/* Header */}
                  <div className="text-center space-y-0.5 sm:space-y-1">
                    {!isLogin && (
                      <h2 className="serif-heading text-xl sm:text-3xl text-[#FDFBF7] font-semibold leading-tight">
                        {language === "hi" ? "अपना खाता बनाएं" : "Create Your Account"}
                      </h2>
                    )}
                    <p className="text-[11px] sm:text-xs text-[#E5D5C0]/75 font-light">
                      {isLogin
                        ? (language === "hi" ? "अपने ऑर्डर और पसंदीदा साड़ियाँ देखने के लिए साइन इन करें।" : "Sign in to access your orders, wishlist & boutique previews.")
                        : (language === "hi" ? "अपने ऑर्डर ट्रैक करने के लिए सुरक्षित खाता बनाएं।" : "Join Banarasi Zari House for seamless checkout & order tracking.")}
                    </p>
                  </div>

                  {/* ── Email / Password flow ── */}
                  <form onSubmit={handleEmailSubmit} className="space-y-3 sm:space-y-4">
                    {!isLogin && (
                      <div className="space-y-1 sm:space-y-1.5">
                        <label className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#E5C98B] block">
                          {tAuth("Full Name")}
                        </label>
                        <div className="relative">
                          <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#E5C98B]/65 pointer-events-none" />
                          <input
                            type="text"
                            value={inp.name}
                            onChange={(e) => setInp({ ...inp, name: e.target.value })}
                            placeholder={tAuth("Your name")}
                            className="w-full rounded-xl bg-white/[0.07] border border-brand-gold/25 pl-10 pr-4 py-2.5 sm:py-3 text-xs text-[#FDFBF7] placeholder-white/40 focus:outline-none focus:border-[#E5C98B] focus:bg-white/[0.11] focus:ring-2 focus:ring-[#E5C98B]/20 transition"
                            id="register-name-input"
                          />
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 sm:space-y-1.5">
                      <label className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#E5C98B] block">
                        {tAuth("Email Address")}
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#E5C98B]/65 pointer-events-none" />
                        <input
                          type="email"
                          value={inp.email}
                          onChange={(e) => setInp({ ...inp, email: e.target.value })}
                          placeholder="you@example.com"
                          required
                          className="w-full rounded-xl bg-white/[0.07] border border-brand-gold/25 pl-10 pr-4 py-2.5 sm:py-3 text-xs text-[#FDFBF7] placeholder-white/40 focus:outline-none focus:border-[#E5C98B] focus:bg-white/[0.11] focus:ring-2 focus:ring-[#E5C98B]/20 transition"
                          id="email-input"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 sm:space-y-1.5">
                      <label className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#E5C98B] block">
                        {tAuth("Password")}
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#E5C98B]/65 pointer-events-none" />
                        <input
                          type={showPass ? "text" : "password"}
                          value={inp.password}
                          onChange={(e) => setInp({ ...inp, password: e.target.value })}
                          placeholder="••••••••"
                          required
                          className="w-full rounded-xl bg-white/[0.07] border border-brand-gold/25 pl-10 pr-10 py-2.5 sm:py-3 text-xs text-[#FDFBF7] placeholder-white/40 focus:outline-none focus:border-[#E5C98B] focus:bg-white/[0.11] focus:ring-2 focus:ring-[#E5C98B]/20 transition"
                          id="password-input"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          aria-label={showPass ? "Hide password" : "Show password"}
                          className="password-toggle-btn absolute right-3.5 top-1/2 -translate-y-1/2 text-[#E5D5C0]/65 hover:text-[#E5C98B] transition cursor-pointer"
                        >
                          {showPass ? <Unlock className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {submitFeedback && (
                      <div className="animate-fade-in">
                        <p className="text-[11px] text-center font-sans text-[#F8E7C2] bg-[#E5C98B]/12 border border-[#E5C98B]/35 rounded-xl py-2.5 px-3">
                          {submitFeedback}
                        </p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4B47C] via-[#C5A059] to-[#B08A44] hover:brightness-110 active:scale-[0.99] text-[#1C050E] text-xs uppercase tracking-[0.18em] font-bold py-3 sm:py-3.5 disabled:opacity-60 transition shadow-[0_10px_28px_rgba(197,160,89,0.28)] cursor-pointer"
                      id="auth-submit-btn"
                    >
                      {isLoading && <RefreshCw className="w-4 h-4 animate-spin text-[#1C050E]" />}
                      {isLoading ? tAuth("Authenticating...") : isLogin ? tAuth("Sign In") : tAuth("Create Account")}
                    </button>

                    {!isLogin && (
                      <p className="text-[10px] text-[#E5D5C0]/55 text-center leading-relaxed">
                        {language === "hi" ? (
                          <>
                            पंजीकरण करके आप हमारी{" "}
                            <a
                              href="/privacy-policy"
                              onClick={(e) => {
                                e.preventDefault();
                                setView("privacy-policy");
                              }}
                              className="text-[#E5C98B] hover:text-[#FDFBF7] underline cursor-pointer transition"
                            >
                              गोपनीयता नीति
                            </a>{" "}
                            और{" "}
                            <a
                              href="/terms-of-service"
                              onClick={(e) => {
                                e.preventDefault();
                                setView("terms-of-service");
                              }}
                              className="text-[#E5C98B] hover:text-[#FDFBF7] underline cursor-pointer transition"
                            >
                              सेवा की शर्तों
                            </a>{" "}
                            से सहमत होते हैं।
                          </>
                        ) : (
                          <>
                            By registering you agree to our{" "}
                            <a
                              href="/privacy-policy"
                              onClick={(e) => {
                                e.preventDefault();
                                setView("privacy-policy");
                              }}
                              className="text-[#E5C98B] hover:text-[#FDFBF7] underline cursor-pointer transition"
                            >
                              Privacy Policy
                            </a>{" "}
                            and{" "}
                            <a
                              href="/terms-of-service"
                              onClick={(e) => {
                                e.preventDefault();
                                setView("terms-of-service");
                              }}
                              className="text-[#E5C98B] hover:text-[#FDFBF7] underline cursor-pointer transition"
                            >
                              Terms of Service
                            </a>
                            .
                          </>
                        )}
                      </p>
                    )}

                    <div className="text-center text-[11px] text-[#E5D5C0]/75 font-sans">
                      {isLogin ? tAuth("New to Banarasi Zari House? ") : tAuth("Already a member? ")}
                      <button
                        type="button"
                        onClick={() => { setIsLogin(!isLogin); setSubmitFeedback(""); }}
                        className="text-[#E5C98B] hover:text-[#FDFBF7] font-semibold underline cursor-pointer font-sans transition"
                        id="auth-toggle-btn"
                      >
                        {isLogin ? tAuth("Create an Account") : tAuth("Log In Credentials")}
                      </button>
                    </div>
                  </form>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-brand-gold/20"></div>
                    <span className="flex-shrink-0 mx-4 text-[#E5D5C0]/60 text-[9px] uppercase tracking-[0.22em] font-bold">
                      {tAuth("Or")}
                    </span>
                    <div className="flex-grow border-t border-brand-gold/20"></div>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      if (isMock) {
                        setSubmitFeedback(tAuth("Google Login is mocked in this environment. Please use email or phone."));
                        return;
                      }
                      setIsLoading(true);
                      localStorage.removeItem("bzh_user");
                      // Flag so onAuthStateChange knows this is a returning OAuth redirect
                      localStorage.setItem("bzh_oauth_pending", "1");
                      try {
                        const { error } = await supabase.auth.signInWithOAuth({
                          provider: 'google',
                          options: {
                            redirectTo: window.location.origin
                          }
                        });
                        if (error) throw error;
                      } catch (err: any) {
                        setSubmitFeedback(`Google Sign-In failed: ${err.message}`);
                        setIsLoading(false);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-3 rounded-xl bg-white/95 hover:bg-white text-[#1C050E] text-xs font-sans font-semibold py-2.5 sm:py-3 transition shadow-md active:scale-[0.99] cursor-pointer"
                    id="google-signin-btn"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    {tAuth("Continue with Google")}
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#E5C98B]/80 sm:pt-1 font-sans">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{language === "hi" ? "सुरक्षित और एन्क्रिप्टेड साइन-इन" : "Secure Encrypted Sign-In"}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
