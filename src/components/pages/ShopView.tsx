/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, FormEvent } from "react";
import { ViewState, Saree, FilterState, UserSession } from "../../types";
import { Filter, SlidersHorizontal, Heart, Grid, List, RefreshCw, Star, ArrowRight, Video, CheckCircle2, MessageSquare } from "lucide-react";
import { supabase, resolveProfileId } from "../../lib/supabase";
import { useLanguage } from "../../context/LanguageContext";
import LogoWatermark from "../LogoWatermark";
import { getSareeOfferDisplay } from "../../lib/discounts";

interface ShopViewProps {
  setView: (view: ViewState) => void;
  setSelectedSareeId: (id: string | null) => void;
  setQuickViewSaree: (saree: Saree) => void;
  toggleFavorite: (saree: Saree) => void;
  wishlist: Saree[];
  initialSearchQuery: string;
  setInitialSearchQuery: (q: string) => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  sarees: Saree[];
  userSession: UserSession | null;
  setUserSession: (session: UserSession | null) => void;
}

const CATEGORIES = ["All", "Katan Silk", "Shikargah", "Tanchoi", "Organza / Kora", "Tissue"];
const ZARI_TYPES = ["All", "Gold Zari", "Tested Zari", "Silver Zari", "Water Gold Zari"];
const WEAVING_TECHNIQUES = ["All", "Kadwa Weave", "Fekua Weave", "Tanchoi Weave", "Jamdani Weave"];
const COLORS = ["All", "Ivory & Gold", "Deep Maroon", "Cobalt Blue & Gold", "Emerald Green", "Magenta Pink", "Metallic Gold"];

export default function ShopView({
  setView,
  setSelectedSareeId,
  setQuickViewSaree,
  toggleFavorite,
  wishlist,
  initialSearchQuery,
  setInitialSearchQuery,
  selectedCategory,
  setSelectedCategory,
  sarees,
  userSession,
  setUserSession,
}: ShopViewProps) {
  const { language, t } = useLanguage();

  // Filters state
  const [activeCategory, setActiveCategory] = useState<string>(selectedCategory || "All");
  const [activeZari, setActiveZari] = useState<string>("All");
  const [activeWeave, setActiveWeave] = useState<string>("All");
  const [activeColor, setActiveColor] = useState<string>("All");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<string>("featured");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const priceBounds = useMemo(() => {
    const prices = sarees.map((s) => Number(s.price)).filter((p) => Number.isFinite(p) && p >= 0);
    if (prices.length === 0) return { min: 1500, max: 4000 };
    const min = Math.floor(Math.min(...prices) / 100) * 100;
    const max = Math.max(min + 100, Math.ceil(Math.max(...prices) / 100) * 100);
    return { min, max };
  }, [sarees]);

  const effectiveMaxPrice = maxPrice === null
    ? priceBounds.max
    : Math.min(priceBounds.max, Math.max(priceBounds.min, maxPrice));

  const formatInr = (val: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val);

  // Video consultation form state
  const [bookingName, setBookingName] = useState(userSession?.name || "");
  const [bookingPhone, setBookingPhone] = useState(userSession?.phone || "");
  const [bookingNote, setBookingNote] = useState("");
  const [bookingSubmitted, setBookingSubmitted] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");

  // Auto-fill form fields when userSession loads or updates
  useEffect(() => {
    if (userSession) {
      setBookingName((prev) => prev || userSession.name || "");
      setBookingPhone((prev) => prev || userSession.phone || "");
    }
  }, [userSession]);

  const handleBookVideoSitting = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookingName.trim() || !bookingPhone.trim()) {
      setBookingError("Please provide your name and WhatsApp number.");
      return;
    }
    setBookingLoading(true);
    setBookingError("");
    try {
      const profileId = await resolveProfileId(userSession);
      const { error } = await supabase.from("leads").insert({
        profile_id: profileId,
        name: bookingName.trim(),
        phone: bookingPhone.trim(),
        email: userSession?.email || null,
        interest: "WhatsApp Video Shopping",
        message: bookingNote.trim() || "Requested video shopping slot from Shop Page empty state.",
        source: "online",
        status: "new"
      });

      if (error) {
        setBookingError(`Failed to request sitting: ${error.message}`);
        return;
      }

      let currentName = bookingName.trim();
      let currentPhone = bookingPhone.trim();

      // Vice versa: Update database profile and local session state if logged in
      if (userSession && (userSession.id || profileId)) {
        try {
          const query = supabase.from("profiles").update({
            name: currentName,
            phone: currentPhone,
          });
          if (profileId) {
            await query.eq("id", profileId);
          } else if (userSession?.id) {
            await query.eq("auth_user_id", userSession.id);
          }

          const updatedSession = {
            ...userSession,
            profile_id: profileId ?? userSession?.profile_id,
            name: currentName,
            phone: currentPhone,
          };
          setUserSession(updatedSession);
          localStorage.setItem("bzh_user", JSON.stringify(updatedSession));
        } catch (profileErr) {
          console.error("Failed to update profile (non-fatal):", profileErr);
        }
      }

      setBookingSubmitted(true);
      setBookingName(userSession ? currentName : "");
      setBookingPhone(userSession ? currentPhone : "");
      setBookingNote("");
      // Clear success message after 8 seconds
      setTimeout(() => setBookingSubmitted(false), 8000);
    } catch (err: any) {
      setBookingError(err.message || "Failed to book consultation.");
    } finally {
      setBookingLoading(false);
    }
  };

  // Sync state if selectedCategory prop changes from external sources
  useEffect(() => {
    setActiveCategory(selectedCategory || "All");
  }, [selectedCategory]);

  const handleResetFilters = () => {
    setActiveCategory("All");
    setSelectedCategory(null);
    setActiveZari("All");
    setActiveWeave("All");
    setActiveColor("All");
    setMaxPrice(null);
    setInitialSearchQuery("");
  };

  // Perform dynamic filtering and sorting locally
  const filteredSarees = useMemo(() => {
    return sarees.filter((saree) => {
      // Category filter
      if (activeCategory !== "All" && saree.category !== activeCategory) return false;
      // Zari filter
      if (activeZari !== "All" && saree.zariType !== activeZari) return false;
      // Weave technique filter
      if (activeWeave !== "All" && saree.weavingTechnique !== activeWeave) return false;
      // Color filter
      if (activeColor !== "All" && saree.color !== activeColor) return false;
      // Price filter
      if (saree.price > effectiveMaxPrice) return false;

      // Text search query filter
      if (initialSearchQuery.trim()) {
        const query = initialSearchQuery.toLowerCase();
        const matchesName = saree.name.toLowerCase().includes(query);
        const matchesDesc = saree.description.toLowerCase().includes(query);
        const matchesWeaver = saree.weaverName?.toLowerCase().includes(query) || false;
        const matchesCategory = saree.category.toLowerCase().includes(query);
        if (!matchesName && !matchesDesc && !matchesWeaver && !matchesCategory) return false;
      }

      return true;
    }).sort((a, b) => {
      const aImgCount = Array.isArray(a.images) ? a.images.filter(Boolean).length : 0;
      const bImgCount = Array.isArray(b.images) ? b.images.filter(Boolean).length : 0;
      if (sortBy === "price-asc") return a.price - b.price || bImgCount - aImgCount;
      if (sortBy === "price-desc") return b.price - a.price || bImgCount - aImgCount;
      if (sortBy === "rating") return b.rating - a.rating || bImgCount - aImgCount;
      // Default ("featured"): products with more images first, then bestsellers, then new arrivals
      if (bImgCount !== aImgCount) return bImgCount - aImgCount;
      return (b.isBestseller ? 2 : 0) + (b.isNew ? 1 : 0) - (a.isBestseller ? 2 : 0) - (a.isNew ? 1 : 0);
    });
  }, [sarees, activeCategory, activeZari, activeWeave, activeColor, effectiveMaxPrice, initialSearchQuery, sortBy]);

  const handleSareeClick = (id: string) => {
    setSelectedSareeId(id);
    setView("product-detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="bg-[#FDFBF7] min-h-screen py-5 sm:py-12 px-3 sm:px-6 lg:px-8 font-sans" id="shop-view-wrapper">
      <div className="max-w-7xl mx-auto space-y-5 sm:space-y-12">
        
        {/* Editorial Page Header */}
        <div className="text-center space-y-2 sm:space-y-3 pb-4 sm:pb-8 border-b border-brand-gold/15">
          <span className="text-[10px] sm:text-[11px] font-sans tracking-[0.2em] uppercase text-brand-gold font-bold">{t("hero_title")}</span>
          <h1 className="serif-heading text-2xl sm:text-5xl text-brand-maroon font-serif font-light">{t("shop_title")}</h1>
          <p className="text-[11px] sm:text-xs text-brand-warm-gray max-w-lg mx-auto leading-relaxed line-clamp-2 sm:line-clamp-none">
            {t("shop_desc")}
          </p>
          <div className="pt-1 sm:pt-2">
            <a
              href={`https://wa.me/917525051124?text=${encodeURIComponent(
                "Hello Banarasi Zari House, I would love to join a live Video Call Showroom tour of your Banarasi sarees!"
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-brand-maroon hover:bg-brand-maroon/90 text-brand-ivory border border-brand-gold/40 text-[10px] sm:text-[11px] uppercase tracking-widest font-bold py-2 px-4 sm:py-2.5 sm:px-6 rounded-sm shadow-sm transition-all duration-300"
              id="shop-video-showroom-btn"
            >
              <Video className="w-3.5 h-3.5 text-brand-gold" />
              <span>{language === "hi" ? "वीडियो कॉल शोरूम" : "Video Call Showroom"}</span>
            </a>
          </div>
        </div>

        {/* Search status summary if searchable */}
        {initialSearchQuery && (
          <div className="bg-brand-sand/50 border border-brand-gold/20 p-4 flex items-center justify-between text-xs text-brand-maroon">
            <span>
              {language === "hi" ? (
                <>
                  &ldquo;<strong>{initialSearchQuery}</strong>&rdquo; के लिए परिणाम दिखाए जा रहे हैं
                </>
              ) : (
                <>
                  Showing results for &ldquo;<strong>{initialSearchQuery}</strong>&rdquo;
                </>
              )}
            </span>
            <button
              onClick={() => setInitialSearchQuery("")}
              className="text-brand-gold-dark hover:text-brand-maroon underline cursor-pointer"
              id="clear-search-btn"
            >
              {language === "hi" ? "खोज मिटाएं" : "Clear Search"}
            </button>
          </div>
        )}

        {/* Layout: Sidebar Filters + Saree Grid */}
        <div className="flex flex-col lg:flex-row gap-5 lg:gap-10">
          
          {/* Static Desktop Sidebar Filters */}
          <aside className="hidden lg:block w-64 flex-shrink-0 space-y-8 animate-fade-in" id="desktop-sidebar-filters">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-brand-maroon/10 mb-5">
                <h3 className="serif-heading text-lg font-serif text-brand-maroon tracking-wide">{t("shop_refine")}</h3>
                <button
                  onClick={handleResetFilters}
                  className="text-[10px] uppercase font-mono tracking-wider text-brand-gold hover:text-brand-maroon flex items-center space-x-1 cursor-pointer"
                  id="reset-filters-btn"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t("shop_reset")}</span>
                </button>
              </div>

              {/* Category Filter */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_category")}</h4>
                <div className="space-y-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => {
                        setActiveCategory(cat);
                        setSelectedCategory(cat === "All" ? null : cat);
                      }}
                      className={`block text-xs font-light w-full text-left transition ${
                        activeCategory === cat
                          ? "text-brand-maroon font-semibold translate-x-1"
                          : "text-brand-warm-gray hover:text-brand-maroon"
                      }`}
                      id={`filter-cat-${cat}`}
                    >
                      {t("cat_" + cat, cat)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Zari Grade Filter */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_zari")}</h4>
                <div className="space-y-2">
                  {ZARI_TYPES.map((zari) => (
                    <button
                      key={zari}
                      onClick={() => setActiveZari(zari)}
                      className={`block text-xs font-light w-full text-left transition ${
                        activeZari === zari
                          ? "text-brand-maroon font-semibold translate-x-1"
                          : "text-brand-warm-gray hover:text-brand-maroon"
                      }`}
                      id={`filter-zari-${zari}`}
                    >
                      {t("zari_" + zari, zari)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weaving Style Filter */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_weave")}</h4>
                <div className="space-y-2">
                  {WEAVING_TECHNIQUES.map((tech) => (
                    <button
                      key={tech}
                      onClick={() => setActiveWeave(tech)}
                      className={`block text-xs font-light w-full text-left transition ${
                        activeWeave === tech
                          ? "text-brand-maroon font-semibold translate-x-1"
                          : "text-brand-warm-gray hover:text-brand-maroon"
                      }`}
                      id={`filter-weave-${tech}`}
                    >
                      {t("weave_" + tech, tech)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Palette Filter */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_color")}</h4>
                <div className="space-y-2">
                  {COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => setActiveColor(col)}
                      className={`block text-xs font-light w-full text-left transition ${
                        activeColor === col
                          ? "text-brand-maroon font-semibold translate-x-1"
                          : "text-brand-warm-gray hover:text-brand-maroon"
                      }`}
                      id={`filter-color-${col}`}
                    >
                      {t("color_" + col, col)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range Slider Filter */}
              <div className="space-y-4">
                <div className="flex justify-between items-baseline">
                  <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_price")}</h4>
                  <span className="text-xs font-mono font-bold text-brand-maroon">
                    {formatInr(effectiveMaxPrice)}
                  </span>
                </div>
                <input
                  type="range"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={100}
                  value={effectiveMaxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-brand-maroon cursor-pointer"
                  id="price-range-slider"
                />
                <div className="flex justify-between text-[11px] text-brand-warm-gray">
                  <span>{formatInr(priceBounds.min)}</span>
                  <span>{formatInr(priceBounds.max)}</span>
                </div>
              </div>

            </div>
          </aside>

          {/* Right Section: Catalog Controls & Grid */}
          <main className="flex-1 space-y-4 sm:space-y-8">
            
            {/* Catalog Toolbar controls */}
            <div className="flex flex-wrap sm:flex-nowrap justify-between items-center bg-brand-sand/30 border border-brand-gold/15 p-2.5 sm:p-4 gap-2 sm:gap-4">
              <div className="flex items-center space-x-2.5 sm:space-x-4 text-[11px] sm:text-xs text-brand-warm-gray">
                <button
                  onClick={() => setShowMobileFilters(true)}
                  className="lg:hidden flex items-center space-x-1.5 border border-brand-gold/30 px-2.5 py-1.5 hover:text-brand-maroon cursor-pointer text-[11px]"
                  id="mobile-filters-trigger"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>{language === "hi" ? "फ़िल्टर" : "Filters"}</span>
                </button>
                <span><strong>{filteredSarees.length}</strong> {t("shop_sarees_count")}</span>
              </div>

              {/* Sorting */}
              <div className="flex items-center space-x-1.5 sm:space-x-2 text-[11px] sm:text-xs">
                <span className="text-brand-warm-gray hidden sm:inline">{t("shop_sort")}</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-brand-ivory border border-brand-gold/20 text-brand-maroon py-1 sm:py-1.5 px-2 sm:px-3 focus:outline-none focus:border-brand-maroon text-[11px] sm:text-xs cursor-pointer rounded-none"
                  id="sort-select-menu"
                >
                  <option value="featured">{t("shop_sort_featured")}</option>
                  <option value="price-asc">{t("shop_sort_asc")}</option>
                  <option value="price-desc">{t("shop_sort_desc")}</option>
                  <option value="rating">{t("shop_sort_rating")}</option>
                </select>
              </div>
            </div>

            {/* Zero results feedback */}
            {filteredSarees.length === 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Side: Standard Empty Warning */}
                <div className="lg:col-span-5 py-12 px-6 text-center border border-dashed border-brand-gold/30 space-y-4 bg-[#FAF7F2]/30">
                  <p className="font-serif text-lg text-brand-maroon font-light">{t("shop_no_results")}</p>
                  <p className="text-xs text-brand-warm-gray max-w-xs mx-auto leading-relaxed">
                    {t("shop_adjust_filters")}
                  </p>
                  <button
                    onClick={handleResetFilters}
                    className="bg-brand-maroon text-brand-ivory text-xs uppercase tracking-widest px-6 py-3 cursor-pointer hover:bg-brand-maroon/90 font-sans shadow-md transition duration-300"
                    id="reset-saree-grid-btn"
                  >
                    {t("shop_reset_refinements")}
                  </button>
                </div>

                {/* Right Side: Luxury Video Booking Card */}
                <div className="lg:col-span-7 bg-[#FAF7F2] border border-brand-gold/25 p-6 sm:p-8 space-y-6 text-left">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-brand-maroon text-brand-ivory rounded-none">
                      <Video className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-sans tracking-[0.2em] uppercase text-brand-gold font-bold">{t("shop_video_service")}</span>
                      <h2 className="serif-heading text-xl sm:text-2xl font-serif text-brand-maroon tracking-wide">
                        {t("shop_video_title")}
                      </h2>
                      <p className="text-xs text-brand-warm-gray mt-1 leading-relaxed">
                        {t("shop_video_desc")}
                      </p>
                    </div>
                  </div>

                  {bookingSubmitted ? (
                    <div className="bg-[#E7F3EC] border border-[#2E7D32]/20 p-5 text-center space-y-2 animate-fade-in">
                      <CheckCircle2 className="w-8 h-8 text-[#2E7D32] mx-auto animate-bounce" />
                      <span className="text-[#2E7D32] block font-semibold text-sm">{t("shop_video_success")}</span>
                      <p className="text-brand-warm-gray text-xs max-w-md mx-auto leading-relaxed">
                        {t("shop_video_success_desc")}
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleBookVideoSitting} className="space-y-4 text-xs">
                      {bookingError && (
                        <div className="bg-[#FBEBEB] border border-[#B64545]/20 p-3 text-[#B64545] font-semibold text-center">
                          {bookingError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label htmlFor="video-booking-name" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block">{t("shop_video_name")}</label>
                          <input
                            type="text"
                            required
                            placeholder={language === "hi" ? "जैसे: प्रियदर्शिनी सेन" : "e.g. Priyadarshini Sen"}
                            value={bookingName}
                            onChange={(e) => setBookingName(e.target.value)}
                            className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-4 py-3 text-brand-maroon focus:outline-none focus:border-brand-maroon text-xs"
                            id="video-booking-name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="video-booking-phone" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block">{t("shop_video_phone")}</label>
                          <input
                            type="tel"
                            required
                            placeholder={language === "hi" ? "जैसे: +91 98765 43210" : "e.g. +91 98765 43210"}
                            value={bookingPhone}
                            onChange={(e) => setBookingPhone(e.target.value)}
                            className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-4 py-3 text-brand-maroon focus:outline-none focus:border-brand-maroon text-xs"
                            id="video-booking-phone"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="video-booking-note" className="text-[10px] text-brand-maroon font-bold uppercase tracking-wider block">{t("shop_video_note")}</label>
                        <textarea
                          rows={2}
                          placeholder={language === "hi" ? "जैसे: शादी के लिए मैरून कतान सिल्क साड़ी चाहिए; इस शनिवार शाम को समय है।" : "e.g. Looking for a Maroon Katan Silk saree for wedding; free this Saturday evening."}
                          value={bookingNote}
                          onChange={(e) => setBookingNote(e.target.value)}
                          className="w-full bg-brand-ivory border border-brand-gold/30 rounded-none px-4 py-3 text-brand-maroon focus:outline-none focus:border-brand-maroon resize-none text-xs"
                          id="video-booking-note"
                        ></textarea>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        <button
                          type="submit"
                          disabled={bookingLoading}
                          className="flex-grow bg-brand-maroon hover:bg-brand-maroon/95 disabled:bg-brand-maroon/50 text-brand-ivory text-xs uppercase tracking-widest font-sans font-bold py-3.5 px-6 transition duration-300 shadow-md cursor-pointer text-center"
                          id="video-booking-submit-btn"
                        >
                          {bookingLoading ? (language === "hi" ? "अनुरोध सबमिट हो रहा है..." : "Submitting Request...") : t("shop_video_btn")}
                        </button>
                        
                        <a
                          href={`https://wa.me/917525051124?text=${encodeURIComponent("Hello Banarasi Zari House, I'm browsing your online collection but couldn't find exactly what I was looking for. I'd love to request a live WhatsApp video shopping call to see your latest heritage Banarasi sarees.")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-grow border border-brand-gold/50 hover:bg-brand-sand/10 text-brand-maroon text-xs uppercase tracking-widest font-sans font-bold py-3.5 px-6 transition duration-300 cursor-pointer text-center flex items-center justify-center gap-2"
                          id="video-booking-whatsapp-direct-btn"
                        >
                          <MessageSquare className="w-4 h-4 text-brand-gold" />
                          <span>{t("shop_video_direct")}</span>
                        </a>
                      </div>
                    </form>
                  )}
                </div>

              </div>
            ) : (
              /* Core Saree grid */
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 lg:gap-8">
                {filteredSarees.map((saree) => {
                  const pricing = new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  }).format(saree.price);

                  const offerInfo = getSareeOfferDisplay(saree);
                  const originalPricing = offerInfo && saree.originalPrice
                    ? new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 0,
                      }).format(saree.originalPrice)
                    : null;
                  
                  const isFaved = wishlist.some((item) => item.id === saree.id);

                  return (
                    <div
                      key={saree.id}
                      className="group relative bg-[#FDFBF7] border border-brand-gold/15 flex flex-col justify-between hover:shadow-lg transition-transform"
                    >
                      {/* Interactive Visual cover wrap */}
                      <div className="relative aspect-[4/5] sm:aspect-[3/4] overflow-hidden bg-brand-sand">
                        <img
                          src={saree.images[0]}
                          alt={`${saree.name} - Master-Crafted Pure Silk ${saree.category} Banarasi Saree`}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-500 cursor-pointer"
                          onClick={() => handleSareeClick(saree.id)}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                        <LogoWatermark />

                        {/* Bottom-left badges (keeps model face & bottom-right logo clear) */}
                        {(offerInfo || saree.isNew) && (
                          <div className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-2.5 flex flex-col items-start gap-1 z-[6] max-w-[74%] pointer-events-none">
                            {saree.isNew && (
                              <span className="bg-brand-gold text-brand-ivory text-[7px] sm:text-[8px] font-bold tracking-wider uppercase px-1.5 sm:px-2 py-0.5">
                                {t("shop_new_motif")}
                              </span>
                            )}
                            {offerInfo && (
                              <span className="bg-brand-maroon/95 text-brand-ivory text-[7px] sm:text-[8px] font-bold tracking-wider uppercase px-1.5 sm:px-2 py-0.5 shadow-sm truncate max-w-full">
                                {offerInfo.badgeText}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Love Interaction Icon */}
                        <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 flex flex-col gap-2 z-10">
                          <button
                            onClick={() => toggleFavorite(saree)}
                            className="p-1.5 sm:p-2 bg-brand-ivory/90 border border-brand-gold/20 hover:border-brand-maroon hover:bg-brand-maroon hover:text-brand-ivory text-brand-maroon rounded-full transition duration-300 cursor-pointer shadow-xs"
                            title={isFaved ? "Remove from wishlist" : "Add to wishlist"}
                            id={`shop-wishlist-action-${saree.id}`}
                          >
                            <Heart className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-colors ${isFaved ? "fill-brand-maroon stroke-brand-maroon" : ""}`} />
                          </button>
                        </div>

                        {/* Slide-Up Quick View trigger */}
                        <button
                          onClick={() => setQuickViewSaree(saree)}
                          className="hidden sm:block absolute bottom-0 w-full bg-brand-maroon/90 text-brand-ivory text-[10px] tracking-widest uppercase py-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300 font-sans hover:bg-brand-maroon cursor-pointer z-10"
                          id={`shop-quickview-btn-${saree.id}`}
                        >
                          {t("shop_quickview")}
                        </button>
                      </div>

                      {/* Name tags */}
                      <div className="p-2.5 sm:p-4 bg-[#FDFBF7]">
                        <div className="text-[8px] sm:text-[9px] text-brand-gold tracking-[0.08em] sm:tracking-[0.1em] uppercase font-sans mb-0.5 sm:mb-1 flex items-center justify-between gap-1">
                          <span className="truncate">{t("cat_" + saree.category, saree.category)}</span>
                          <span className="text-[9px] sm:text-[10px] font-medium flex items-center gap-0.5 sm:gap-1 text-brand-maroon/80 font-serif flex-shrink-0">
                            <Star className="w-2.5 h-2.5 fill-brand-gold text-brand-gold" /> {saree.rating}
                          </span>
                        </div>

                        <h3
                          onClick={() => handleSareeClick(saree.id)}
                          className="font-serif text-xs sm:text-sm font-medium text-brand-maroon hover:text-brand-gold cursor-pointer line-clamp-1 transition duration-200"
                        >
                          {saree.name}
                        </h3>

                        <p className="text-[9px] sm:text-[10px] text-brand-warm-gray mt-0.5 font-sans mb-1.5 sm:mb-3 select-none line-clamp-1">
                          {t("weave_" + saree.weavingTechnique, saree.weavingTechnique)} • {t("zari_" + saree.zariType, saree.zariType)}
                        </p>

                        <div className="flex items-baseline space-x-1.5 sm:space-x-2 border-t border-brand-gold/10 pt-1.5 sm:pt-2.5">
                          <span className="text-[11px] sm:text-xs font-mono font-bold text-brand-maroon">{pricing}</span>
                          {originalPricing && (
                            <span className="text-[9px] sm:text-[10px] font-mono text-brand-warm-gray line-through">
                              {originalPricing}
                            </span>
                          )}
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </main>

        </div>
      </div>

      {/* Mobile Drawer filter sheet */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 flex lg:hidden" id="mobile-filter-drawer">
          <div className="fixed inset-0 bg-[#1C050E]/40 backdrop-blur-xs" onClick={() => setShowMobileFilters(false)}></div>
          <div className="relative w-full max-w-xs bg-brand-ivory h-full shadow-2xl flex flex-col justify-between py-6 px-6 z-10 animate-[slide-in-right_0.3s_ease-out]">
            <div className="overflow-y-auto pr-2 pb-6">
              <div className="flex items-center justify-between mb-6 pb-2 border-b border-brand-gold/15">
                <h3 className="serif-heading text-lg font-serif text-brand-maroon">{t("shop_refine")}</h3>
                <button
                  onClick={handleResetFilters}
                  className="text-[9px] uppercase tracking-widest font-mono text-brand-warm-gray hover:text-brand-maroon"
                >
                  {language === "hi" ? "रीसेट" : "Reset"}
                </button>
              </div>

              {/* Saree Categories */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_category")}</h4>
                <div className="space-y-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => {
                        setActiveCategory(cat);
                        setSelectedCategory(cat === "All" ? null : cat);
                      }}
                      className={`block text-xs font-light w-full text-left py-1 ${activeCategory === cat ? "text-brand-maroon font-bold" : "text-brand-warm-gray"}`}
                    >
                      {t("cat_" + cat, cat)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Saree Zaris */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_zari")}</h4>
                <div className="space-y-2">
                  {ZARI_TYPES.map((zari) => (
                    <button
                      key={zari}
                      onClick={() => setActiveZari(zari)}
                      className={`block text-xs font-light w-full text-left py-1 ${activeZari === zari ? "text-brand-maroon font-bold" : "text-brand-warm-gray"}`}
                    >
                      {t("zari_" + zari, zari)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Saree Weaves */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_weave")}</h4>
                <div className="space-y-2">
                  {WEAVING_TECHNIQUES.map((tech) => (
                    <button
                      key={tech}
                      onClick={() => setActiveWeave(tech)}
                      className={`block text-xs font-light w-full text-left py-1 ${activeWeave === tech ? "text-brand-maroon font-bold" : "text-brand-warm-gray"}`}
                    >
                      {t("weave_" + tech, tech)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Palette */}
              <div className="space-y-4 mb-8">
                <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_color")}</h4>
                <div className="space-y-2">
                  {COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => setActiveColor(col)}
                      className={`block text-xs font-light w-full text-left py-1 ${activeColor === col ? "text-brand-maroon font-bold" : "text-brand-warm-gray"}`}
                    >
                      {t("color_" + col, col)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Price Boundary */}
              <div className="space-y-3">
                <div className="flex justify-between items-baseline">
                  <h4 className="text-xs font-semibold tracking-wider text-brand-maroon uppercase">{t("shop_price")}</h4>
                  <span className="text-xs font-mono font-bold text-brand-maroon">
                    {formatInr(effectiveMaxPrice)}
                  </span>
                </div>
                <input
                  type="range"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={100}
                  value={effectiveMaxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-brand-maroon cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-brand-warm-gray">
                  <span>{formatInr(priceBounds.min)}</span>
                  <span>{formatInr(priceBounds.max)}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowMobileFilters(false)}
              className="w-full bg-[#5B0E2D] text-brand-ivory text-xs uppercase tracking-widest py-3.5"
            >
              {language === "hi" ? "फ़िल्टर लागू करें" : "Apply Refinements"}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
