/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, MouseEvent, CSSProperties, useEffect, useRef } from "react";
import { ViewState, Saree } from "../../types";
import {
  Heart, ShoppingBag, Award, ZoomIn, ArrowLeft,
  ChevronLeft, ChevronRight, CheckCircle2, Star,
  Package, Truck, RotateCcw, X, Share2, Compass,
  Sparkles, Check, ChevronDown, BookOpen, Video
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import LogoWatermark from "../LogoWatermark";
import { getSareeOfferDisplay } from "../../lib/discounts";

interface ProductDetailViewProps {
  sareeId: string | null;
  setView: (view: ViewState) => void;
  addToCart: (saree: Saree, quantity: number) => void;
  toggleFavorite: (saree: Saree) => void;
  wishlist: Saree[];
  setSelectedSareeId: (id: string | null) => void;
  setQuickViewSaree: (saree: Saree) => void;
  setSelectedCategory: (category: string | null) => void;
  sarees: Saree[];
}

const IMAGE_LABELS = ["Main Details", "Artisan Weave", "Graceful Drape"];

const STITCHING_OPTIONS = [
  { id: "unstitched", label: "Unstitched Fabric Only", price: 0, desc: "Standard 80cm matching blouse piece included" },
  { id: "classic", label: "Classic Round Neck", price: 1500, desc: "Stitched with cotton lining, classic half-sleeves" },
  { id: "sleeveless", label: "Modern Sleeveless", price: 1800, desc: "Contemporary sleeveless design, V-neck style" },
  { id: "elbow", label: "Signature Elbow Sleeves", price: 2200, desc: "Elegant elbow-length sleeves, designer back neck" }
];

export default function ProductDetailView({
  sareeId,
  setView,
  addToCart,
  toggleFavorite,
  wishlist,
  setSelectedSareeId,
  setQuickViewSaree,
  sarees,
}: ProductDetailViewProps) {
  const { language, t } = useLanguage();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [stitchingChoice, setStitchingChoice] = useState("unstitched");
  const [customMeasurements, setCustomMeasurements] = useState("");
  const [zoomStyle, setZoomStyle] = useState<CSSProperties>({ display: "none" });
  const [addedPulse, setAddedPulse] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);

  // Accordion state
  const [openAccordion, setOpenAccordion] = useState<"specs" | "heritage" | "care" | null>("specs");

  const ctaRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const lightboxTouchStartXRef = useRef<number | null>(null);

  // Monitor sticky bar state (show only when CTA is scrolled off-screen; on desktop only after scrolling past it)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        const isMobile = window.innerWidth < 640;
        const scrolledPast = entry.boundingClientRect.top < 0;
        setShowStickyBar(!entry.isIntersecting && (isMobile || scrolledPast));
      },
      { threshold: 0 }
    );
    if (ctaRef.current) observer.observe(ctaRef.current);
    return () => observer.disconnect();
  }, []);

  const rawSaree = useMemo(() => sarees.find((s) => s.id === sareeId) || sarees[0], [sareeId, sarees]);

  const saree = useMemo(() => {
    const r = rawSaree as any;
    return {
      ...r,
      images: (r.images || (r.image_url ? [r.image_url] : [])).filter(Boolean),
      price: r.price ?? 0,
      originalPrice: r.originalPrice ?? r.original_price ?? null,
      name: r.name ?? "",
      category: r.category ?? "",
      description: r.description ?? "",
      weavingTechnique: r.weavingTechnique ?? r.weaving_technique ?? "",
      zariType: r.zariType ?? r.zari_type ?? "",
      drapeRecommendation: r.drapeRecommendation ?? r.drape_recommendation ?? "",
      material: r.material ?? "",
      rating: r.rating ?? 5,
      reviewsCount: r.reviewsCount ?? r.review_count ?? 0,
      weaverName: r.weaverName ?? r.weaver_name ?? null,
      weaverVillage: r.weaverVillage ?? r.weaver_village ?? null,
      weaverStorySnippet: r.weaverStorySnippet ?? r.weaver_story_snippet ?? "",
      specifications: r.specifications ?? {
        length: r.spec_length ?? "5.5 Meters",
        width: r.spec_width ?? "45 Inches",
        blousePiece: r.spec_blouse ?? "80 cm unstitched",
        washCare: r.spec_wash_care ?? "Dry clean only",
        origin: r.spec_origin ?? "Varanasi, Uttar Pradesh, India",
      },
    };
  }, [rawSaree]);

  const images: string[] = saree.images;
  const isFaved = wishlist.some((item) => item.id === saree.id);
  const offerInfo = getSareeOfferDisplay(saree);

  // Calculate final price based on stitching selection
  const selectedStitchingPrice = STITCHING_OPTIONS.find(o => o.id === stitchingChoice)?.price ?? 0;
  const finalPrice = saree.price + selectedStitchingPrice;

  const priceFormatted = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(finalPrice);

  const basePriceFormatted = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(saree.price);

  const originalPriceFormatted = offerInfo && saree.originalPrice
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(saree.originalPrice + selectedStitchingPrice)
    : null;

  const relatedProducts = useMemo(() =>
    sarees.filter((item) => item.category === saree.category && item.id !== saree.id).slice(0, 3),
    [saree, sarees]
  );

  const handleRelatedClick = (id: string) => {
    setSelectedSareeId(id);
    setActiveImageIdx(0);
    setQuantity(1);
    setStitchingChoice("unstitched");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleZoomMove = (e: MouseEvent<HTMLDivElement>) => {
    if (dragStartXRef.current !== null) return;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomStyle({
      display: "block",
      backgroundImage: `url(${images[activeImageIdx] || images[0]})`,
      backgroundPosition: `${x}% ${y}%`,
      backgroundSize: "220%",
    });
  };

  const handleZoomLeave = () => setZoomStyle({ display: "none" });
  const goPrev = () => setActiveImageIdx(i => (images.length > 0 ? (i - 1 + images.length) % images.length : 0));
  const goNext = () => setActiveImageIdx(i => (images.length > 0 ? (i + 1) % images.length : 0));

  useEffect(() => {
    setActiveImageIdx(0);
    setDragOffsetX(0);
  }, [saree.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (images.length > 1) {
        if (e.key === "ArrowLeft") goPrev();
        if (e.key === "ArrowRight") goNext();
      }
      if (e.key === "Escape" && showLightbox) setShowLightbox(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [images.length, showLightbox]);

  const handleGalleryPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (images.length <= 1) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    didDragRef.current = false;
  };

  const handleGalleryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || images.length <= 1) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      didDragRef.current = true;
      setZoomStyle({ display: "none" });
      setDragOffsetX(dx);
    }
  };

  const handleGalleryPointerEnd = () => {
    if (dragStartXRef.current === null) return;
    if (Math.abs(dragOffsetX) >= 40 && images.length > 1) {
      if (dragOffsetX < 0) goNext();
      else goPrev();
    }
    dragStartXRef.current = null;
    setDragOffsetX(0);
  };

  const handleAddToBag = () => {
    const customizedSaree = {
      ...saree,
      price: finalPrice,
      originalPrice: saree.originalPrice ? saree.originalPrice + selectedStitchingPrice : undefined,
      customStitching: STITCHING_OPTIONS.find(o => o.id === stitchingChoice)?.label,
      measurements: customMeasurements || "Standard Size"
    };
    addToCart(customizedSaree, quantity);
    setAddedPulse(true);
    setTimeout(() => setAddedPulse(false), 1200);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: saree.name,
        text: saree.description,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("Link copied to clipboard!");
    }
  };

  const translatedStitchingOptions = useMemo(() => [
    { id: "unstitched", label: language === "hi" ? "केवल बिना सिला कपड़ा" : "Unstitched Fabric Only", price: 0, desc: language === "hi" ? "मानक 80 सेमी मिलान ब्लाउज टुकड़ा शामिल" : "Standard 80cm matching blouse piece included" },
    { id: "classic", label: language === "hi" ? "क्लासिक गोल गला" : "Classic Round Neck", price: 1500, desc: language === "hi" ? "सूती अस्तर के साथ सिला हुआ, क्लासिक आधी आस्तीन" : "Stitched with cotton lining, classic half-sleeves" },
    { id: "sleeveless", label: language === "hi" ? "आधुनिक बिना आस्तीन" : "Modern Sleeveless", price: 1800, desc: language === "hi" ? "समकालीन बिना आस्तीन का डिज़ाइन, वी-नेक शैली" : "Contemporary sleeveless design, V-neck style" },
    { id: "elbow", label: language === "hi" ? "सिग्नेचर कोहनी तक आस्तीन" : "Signature Elbow Sleeves", price: 2200, desc: language === "hi" ? "शानदार कोहनी-लंबाई आस्तीन, डिजाइनर बैक नेक" : "Elegant elbow-length sleeves, designer back neck" }
  ], [language]);

  const translatedImageLabels = useMemo(() => language === "hi" ? ["मुख्य विवरण", "कारीगर बुनाई", "सुंदर ड्रेप"] : IMAGE_LABELS, [language]);

  return (
    <div className="bg-[#FAF8F5] min-h-screen font-sans antialiased text-[#2E2E2E]" id="product-detail-view-container">

      {/* ── Sticky Purchase Bar (bottom thumb-bar on mobile, top bar on sm+) ─ */}
      <div
        className={`fixed bottom-0 sm:bottom-auto sm:top-0 left-0 right-0 z-40 sm:z-50 transition-all duration-300 ease-in-out ${
          showStickyBar
            ? "translate-y-0 opacity-100 shadow-[0_-4px_20px_rgba(28,5,14,0.12)] sm:shadow-lg"
            : "translate-y-full sm:-translate-y-full opacity-0 pointer-events-none"
        } bg-[#FAF8F5]/95 backdrop-blur-lg border-t sm:border-t-0 sm:border-b border-[#C5A880]/25`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {images[0] && (
              <img src={images[0]} alt="" className="w-9 h-11 sm:h-12 object-cover rounded border border-[#C5A880]/15 flex-shrink-0" />
            )}
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#5B0E2D] block uppercase font-serif tracking-wider truncate">{saree.name}</span>
              <span className="text-xs font-mono text-[#A4865E] font-bold">{priceFormatted}</span>
            </div>
          </div>
          <button
            onClick={handleAddToBag}
            className="bg-[#5B0E2D] hover:bg-[#3E061E] active:scale-95 text-[#FDFBF7] text-[10px] tracking-wider sm:tracking-widest uppercase font-bold py-2.5 px-4 sm:py-2 sm:px-6 rounded sm:rounded-none transition-all duration-300 flex-shrink-0 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer"
          >
            {addedPulse ? (
              <><CheckCircle2 className="w-3.5 h-3.5" /> {language === "hi" ? "जोड़ा गया" : "Added"}</>
            ) : (
              <><ShoppingBag className="w-3.5 h-3.5" /> {language === "hi" ? "बैग में जोड़ें" : "Add to Bag"}</>
            )}
          </button>
        </div>
      </div>

      {/* ── Top Navigation Row ────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2 flex items-center justify-between">
        <button
          onClick={() => setView("shop")}
          className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] font-semibold text-[#7E726B] hover:text-[#5B0E2D] transition group"
          id="detail-back-to-shop-btn"
        >
          <ArrowLeft className="w-4 h-4 text-[#C5A880] transition group-hover:-translate-x-1" />
          {language === "hi" ? "दुकान पर वापस जाएं" : "Back to Atelier"}
        </button>

        <button
          onClick={handleShare}
          className="p-2 text-[#7E726B] hover:text-[#5B0E2D] transition rounded-full hover:bg-[#F5EFEB]"
          title={language === "hi" ? "साड़ी साझा करें" : "Share Saree"}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* ── Main Editorial Structure ──────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">

          {/* LEFT: Asymmetric Editorial Gallery (Span 4) ────────────────── */}
          <div className="lg:col-span-4 max-w-sm mx-auto lg:max-w-none w-full space-y-6">
            
            {/* Main Interactive Canvas */}
            <div
              onClick={() => {
                if (didDragRef.current) {
                  didDragRef.current = false;
                  return;
                }
                setShowLightbox(true);
              }}
              onPointerDown={handleGalleryPointerDown}
              onPointerMove={handleGalleryPointerMove}
              onPointerUp={handleGalleryPointerEnd}
              onPointerCancel={handleGalleryPointerEnd}
              className="relative w-full aspect-[3/4] overflow-hidden bg-[#F5EFEB] cursor-zoom-in group rounded-md shadow-xs border border-[#C5A880]/10 touch-pan-y select-none"
              onMouseMove={handleZoomMove}
              onMouseLeave={() => { handleZoomLeave(); handleGalleryPointerEnd(); }}
            >
              <div
                className={`flex w-full h-full ${dragOffsetX === 0 ? "transition-transform duration-300 ease-out" : ""}`}
                style={{ transform: `translateX(calc(-${activeImageIdx * 100}% + ${dragOffsetX}px))` }}
              >
                {(images.length > 0 ? images : [""]).map((imgUrl, index) => (
                  <img
                    key={`${saree.id}-img-${index}`}
                    src={imgUrl}
                    alt={`${saree.name} - ${translatedImageLabels[index] || `Angle ${index + 1}`}`}
                    draggable={false}
                    className="w-full h-full flex-shrink-0 object-cover transition-transform duration-[1.2s] cubic-bezier(0.16, 1, 0.3, 1) md:group-hover:scale-[1.03]"
                    referrerPolicy="no-referrer"
                  />
                ))}
              </div>

              {/* High-fidelity zoom lens (desktop only) */}
              <div className="absolute inset-0 pointer-events-none transition-opacity duration-300 hidden md:block z-[6]" style={zoomStyle} />

              {/* Non-transparent brand emblem watermark (proportional ratio) */}
              <LogoWatermark />

              {/* Sophisticated bottom overlay gradient */}
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/25 via-black/5 to-transparent pointer-events-none" />

              {/* Cinematic Prev/Next slide controls */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={language === "hi" ? "पिछली छवि" : "Previous image"}
                    onPointerDown={e => e.stopPropagation()}
                    onClick={e => { e.stopPropagation(); goPrev(); }}
                    className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-[#FAF8F5]/90 hover:bg-[#FAF8F5] active:scale-95 backdrop-blur-sm rounded-full flex items-center justify-center opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300 shadow-sm z-10 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5 text-[#5B0E2D]" />
                  </button>
                  <button
                    type="button"
                    aria-label={language === "hi" ? "अगली छवि" : "Next image"}
                    onPointerDown={e => e.stopPropagation()}
                    onClick={e => { e.stopPropagation(); goNext(); }}
                    className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-[#FAF8F5]/90 hover:bg-[#FAF8F5] active:scale-95 backdrop-blur-sm rounded-full flex items-center justify-center opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300 shadow-sm z-10 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5 text-[#5B0E2D]" />
                  </button>
                </>
              )}

              {/* Bottom-left tags & counter (keeps model face & bottom-right logo clear) */}
              <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 flex flex-col items-start gap-1.5 z-10 pointer-events-none max-w-[74%]">
                <span className="bg-[#5B0E2D] text-[#FDFBF7] text-[8px] uppercase tracking-[0.22em] font-extrabold px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm rounded-xs">
                  {t("cat_" + saree.category, saree.category)} {language === "hi" ? "विरासत बुनाई" : "Banarasi Weave"}
                </span>
                {offerInfo && (
                  <span className="bg-emerald-700 text-white text-[8px] uppercase tracking-[0.18em] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm rounded-xs truncate max-w-full">
                    {offerInfo.badgeText}
                  </span>
                )}
                {images.length > 1 && (
                  <div className="bg-black/50 backdrop-blur-xs px-2.5 py-1 text-[10px] tracking-[0.12em] font-semibold text-white rounded-xs">
                    <span>{activeImageIdx + 1}/{images.length}</span>
                  </div>
                )}
              </div>

              {/* Visual click prompt */}
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-1.5 bg-black/45 backdrop-blur-xs px-3 py-1.5 text-[8px] uppercase tracking-[0.2em] font-bold text-white rounded-xs opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
                <Compass className="w-3.5 h-3.5 text-[#C5A880] animate-spin-slow" />
                <span>{language === "hi" ? "सिनेमैटिक दृश्य" : "Cinematic View"}</span>
              </div>
            </div>

            {/* Asymmetrical Masonry Grid of Alternates (Desktop only) */}
            {images.length > 1 && (
              <div className="hidden md:grid grid-cols-3 gap-4 pt-2">
                {images.map((imgUrl, index) => (
                  <div
                    key={index}
                    onClick={() => setActiveImageIdx(index)}
                    className={`group/mosaic cursor-pointer relative aspect-[3/4] overflow-hidden rounded border transition-all duration-500 ${
                      activeImageIdx === index 
                        ? "border-[#5B0E2D] ring-1 ring-[#5B0E2D]/40" 
                        : "border-[#C5A880]/15 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={imgUrl} className="w-full h-full object-cover transition-transform duration-700 group-hover/mosaic:scale-105" alt="" />
                    <div className="absolute inset-0 bg-black/5 opacity-40 group-hover/mosaic:opacity-0 transition-opacity" />
                    <span className="absolute bottom-2 left-2 text-[8px] uppercase font-bold tracking-widest text-[#FAF8F5] bg-[#5B0E2D]/70 px-1.5 py-0.5 backdrop-blur-xs">
                      {translatedImageLabels[index] ? translatedImageLabels[index].split(" ")[0] : index + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Swiper Indicators for mobile view */}
            {images.length > 1 && (
              <div className="flex md:hidden justify-center items-center gap-2 pt-2">
                {images.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImageIdx(i)}
                    className={`transition-all duration-300 rounded-full ${
                      i === activeImageIdx ? "w-5 h-1 bg-[#5B0E2D]" : "w-1 h-1 bg-[#C5A880]/30"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Floating Narrative Content (Span 8) ────────────────── */}
          <div className="lg:col-span-8 lg:sticky lg:top-20 space-y-8">
            
            {/* Header info */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[0.2em] font-extrabold">
                <span className="text-[#5B0E2D]">{t("weave_" + saree.weavingTechnique, saree.weavingTechnique || "Heritage Banarasi Weave")}</span>
                <span className="text-[#C5A880]/50">•</span>
                <span className="text-[#A4865E]">{t("zari_" + saree.zariType, saree.zariType || "Fine Zari Work")}</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#5B0E2D] font-light leading-tight tracking-tight">
                {saree.name}
              </h1>

              {/* Minimal Ratings */}
              <div className="flex items-center gap-2 pt-1">
                <div className="flex text-[#C5A880]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`w-3 h-3 ${i < Math.floor(saree.rating) ? "fill-current" : "opacity-20"}`} />
                  ))}
                </div>
                <span className="text-[10px] text-[#7E726B] font-semibold tracking-wider uppercase">
                  {saree.rating?.toFixed(1)} ({saree.reviewsCount} {language === "hi" ? "सत्यापित समीक्षाएं" : "verified reviews"})
                </span>
              </div>
            </div>

            {/* Premium Pricing presentation */}
            <div className="py-5 border-y border-[#C5A880]/20 flex flex-wrap items-baseline justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[9px] uppercase tracking-widest font-extrabold text-[#7E726B] block">{language === "hi" ? "दुकान का मूल्य" : "Atelier Value"}</span>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-serif text-[#5B0E2D] font-medium tracking-tight">{priceFormatted}</span>
                  {originalPriceFormatted && (
                    <span className="text-sm font-mono text-[#7E726B]/50 line-through">{originalPriceFormatted}</span>
                  )}
                </div>
              </div>

              <div className="space-y-1 text-right">
                <span className="text-[8px] uppercase tracking-widest font-bold text-[#A4865E] block">{language === "hi" ? "कारीगर गारंटी" : "Artisan Guarantee"}</span>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-emerald-100 inline-block">
                  {language === "hi" ? "सीधे वाराणसी से" : "Direct from Varanasi"}
                </span>
              </div>
            </div>

            {/* Saree Biography */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase tracking-widest font-extrabold text-[#A4865E] block">{language === "hi" ? "साड़ी का विवरण" : "Saree Biography"}</span>
              <p className="text-sm text-[#7E726B] leading-relaxed font-light font-serif text-lg italic">
                "{saree.description}"
              </p>
            </div>

            {/* Premium Stitching Customization Studio */}
            <div className="space-y-4 pt-2">
              <div className="flex justify-between items-baseline">
                <span className="text-[9px] uppercase tracking-widest font-extrabold text-[#A4865E] block">{language === "hi" ? "सिलाई कार्यशाला" : "Tailoring Atelier"}</span>
                <span className="text-[9px] text-[#5B0E2D] font-bold uppercase underline cursor-pointer hover:text-[#C5A880] transition">{language === "hi" ? "माप गाइड" : "Size Guide"}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {translatedStitchingOptions.map((opt) => (
                  <div
                    key={opt.id}
                    onClick={() => setStitchingChoice(opt.id)}
                    className={`p-3.5 rounded border-2 cursor-pointer transition-all duration-300 relative flex flex-col justify-between min-h-[90px] ${
                      stitchingChoice === opt.id
                        ? "border-[#5B0E2D] bg-[#5B0E2D]/5 shadow-xs"
                        : "border-[#C5A880]/15 hover:border-[#C5A880]/40 bg-[#FAF8F5]/40"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-[#2E2E2E] block">{opt.label}</span>
                      <span className="text-[9px] text-[#7E726B] block leading-tight">{opt.desc}</span>
                    </div>
                    
                    <div className="flex justify-between items-center pt-2 mt-auto">
                      <span className="text-[10px] font-mono font-bold text-[#5B0E2D]">
                        {opt.price === 0 ? (language === "hi" ? "निःशुल्क" : "Complimentary") : `+ ₹${opt.price}`}
                      </span>
                      {stitchingChoice === opt.id && (
                        <span className="w-3.5 h-3.5 rounded-full bg-[#5B0E2D] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-white" />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom Measurements Input Box */}
              {stitchingChoice !== "unstitched" && (
                <div className="space-y-2 animate-fade-in">
                  <label className="text-[10px] font-bold text-[#5B0E2D] uppercase tracking-wider block">{language === "hi" ? "माप का विवरण" : "Atelier Sizing Specs"}</label>
                  <input
                    type="text"
                    value={customMeasurements}
                    onChange={(e) => setCustomMeasurements(e.target.value)}
                    placeholder={language === "hi" ? "बस्ट साइज, कमर और ब्लाउज की लंबाई दर्ज करें (जैसे: 36, 30, 14 इंच) या मानक मध्यम के लिए खाली छोड़ दें" : "Enter Bust size, Waist & Blouse length (e.g. 36, 30, 14 inches) or leave blank for Standard Medium"}
                    className="w-full bg-[#FAF8F5] border border-[#C5A880]/30 rounded p-3 text-xs focus:border-[#5B0E2D] outline-none transition font-mono placeholder-[#7E726B]/50"
                  />
                </div>
              )}
            </div>

            {/* Stepper and Add to Bag Row */}
            <div ref={ctaRef} className="pt-4 space-y-3">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4">
                
                {/* Custom Stepper */}
                <div className="order-1 flex items-center border border-[#C5A880]/35 rounded overflow-hidden bg-white shadow-xs">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-10 h-11 sm:h-12 flex items-center justify-center text-[#5B0E2D] hover:bg-[#FAF8F5] transition font-bold cursor-pointer"
                    aria-label="Decrease quantity"
                  >−</button>
                  <span className="w-10 h-11 sm:h-12 flex items-center justify-center text-xs font-mono font-bold text-[#5B0E2D] border-x border-[#C5A880]/15">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(quantity + 1)}
                    className="w-10 h-11 sm:h-12 flex items-center justify-center text-[#5B0E2D] hover:bg-[#FAF8F5] transition font-bold cursor-pointer"
                    aria-label="Increase quantity"
                  >+</button>
                </div>

                {/* Wishlist button */}
                <button
                  type="button"
                  onClick={() => toggleFavorite(saree)}
                  className={`order-2 sm:order-3 h-11 sm:h-12 px-4 sm:px-0 sm:w-12 ml-auto sm:ml-0 flex items-center justify-center gap-2 border rounded transition-all duration-300 active:scale-95 cursor-pointer ${
                    isFaved
                      ? "border-[#5B0E2D] bg-[#5B0E2D]/5 text-[#5B0E2D]"
                      : "border-[#C5A880]/35 text-[#7E726B] hover:border-[#5B0E2D] hover:text-[#5B0E2D]"
                  }`}
                  title={language === "hi" ? "साड़ी सहेजें" : "Save Saree"}
                >
                  <Heart className={`w-4 h-4 ${isFaved ? "fill-[#5B0E2D]" : ""}`} />
                  <span className="sm:hidden text-[10px] uppercase tracking-wider font-bold">
                    {isFaved ? (language === "hi" ? "सहेजा गया" : "Saved") : (language === "hi" ? "सहेजें" : "Save")}
                  </span>
                </button>

                {/* Add to Bag CTA */}
                <button
                  type="button"
                  onClick={handleAddToBag}
                  className={`order-3 sm:order-2 w-full sm:w-auto sm:flex-1 h-12 px-5 flex items-center justify-center gap-2 font-bold text-[11px] sm:text-[10px] tracking-widest uppercase rounded transition-all duration-300 whitespace-nowrap cursor-pointer ${
                    addedPulse
                      ? "bg-emerald-700 text-white scale-[0.98]"
                      : "bg-[#5B0E2D] hover:bg-[#3E061E] text-[#FDFBF7] shadow-md hover:shadow-lg hover:shadow-[#5B0E2D]/15 active:scale-98"
                  }`}
                >
                  {addedPulse ? (
                    <><CheckCircle2 className="w-4 h-4" /> {language === "hi" ? "बैग में जोड़ा गया" : "Added to Bag"}</>
                  ) : (
                    <><ShoppingBag className="w-4 h-4" /> {language === "hi" ? "शॉपिंग बैग में जोड़ें" : "Add to Atelier Bag"}</>
                  )}
                </button>
              </div>

              {/* See Saree Live CTA */}
              <a
                href={`https://wa.me/917525051124?text=${encodeURIComponent(
                  `Hello Banarasi Zari House, I would love to see "${saree.name}" (${priceFormatted}) live on a WhatsApp video call!`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 px-5 flex items-center justify-center gap-2 border border-[#C5A880] bg-[#FAF8F5] hover:bg-[#5B0E2D] text-[#5B0E2D] hover:text-[#FDFBF7] hover:border-[#5B0E2D] font-bold text-[10px] tracking-widest uppercase rounded transition-all duration-300 shadow-xs"
                id="product-see-live-btn"
              >
                <Video className="w-4 h-4 text-[#A4865E]" />
                <span>{language === "hi" ? "साड़ी लाइव देखें (वीडियो कॉल)" : "See Saree Live"}</span>
              </a>
            </div>

            {/* Spec / Heritage Accordions */}
            <div className="border-t border-[#C5A880]/20 pt-4 space-y-3">
              {[
                {
                  id: "specs",
                  title: language === "hi" ? "तकनीकी विनिर्देश" : "Technical Specifications",
                  content: (
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { label: language === "hi" ? "साड़ी का आकार" : "Saree Dimensions", value: `${saree.specifications.length} × ${saree.specifications.width}` },
                        { label: language === "hi" ? "ब्लाउज पीस शामिल" : "Blouse Piece Included", value: language === "hi" && saree.specifications.blousePiece === "80 cm unstitched" ? "80 सेमी बिना सिला" : saree.specifications.blousePiece },
                        { label: language === "hi" ? "सामग्री संरचना" : "Material Composition", value: language === "hi" && saree.material === "Pure Silk" ? "शुद्ध रेशम" : (saree.material || "Pure Silk") },
                        { label: language === "hi" ? "बुनाई की उत्पत्ति" : "Origin of Weave", value: language === "hi" && saree.specifications.origin.includes("Varanasi") ? "वाराणसी, उत्तर प्रदेश, भारत" : saree.specifications.origin }
                      ].map(({ label, value }) => (
                        <div key={label}>
                          <span className="text-[8px] uppercase tracking-widest text-[#A4865E] block font-extrabold">{label}</span>
                          <span className="text-[11px] text-[#5B0E2D] font-medium font-mono">{value}</span>
                        </div>
                      ))}
                    </div>
                  )
                },
                {
                  id: "heritage",
                  title: language === "hi" ? "बुनाई कला और ज़री" : "Weaving Artistry & Zari",
                  content: language === "hi" ? (
                    <p className="text-[11px] leading-relaxed">
                      पारंपरिक <strong className="text-[#5B0E2D]">{t(`weave_${saree.weavingTechnique}`, saree.weavingTechnique)}</strong> तकनीक से निर्मित। उत्तम <strong className="text-[#5B0E2D]">{t(`zari_${saree.zariType}`, saree.zariType)}</strong> का उपयोग करके बारीक विवरणों की विशेषता। प्रत्येक मास्टर-निर्मित बनारसी साड़ी को वाराणसी में अनुभवी कारीगरों द्वारा तैयार करने में 15 से 45 दिनों की कड़ी मेहनत लगती है।
                    </p>
                  ) : (
                    <p className="text-[11px] leading-relaxed">
                      Master-crafted using the traditional <strong className="text-[#5B0E2D]">{saree.weavingTechnique || "Kadwa Weave"}</strong> technique. Characterized by intricate details, using fine <strong className="text-[#5B0E2D]">{saree.zariType || "Zari threads"}</strong>. Each heritage Banarasi weave takes seasoned artisans days of meticulous work in Varanasi.
                    </p>
                  )
                },
                {
                  id: "care",
                  title: language === "hi" ? "विरासत देखभाल और संरक्षण" : "Heritage Care & Preservation",
                  content: language === "hi" ? (
                    <p className="text-[11px] leading-relaxed">
                      {saree.specifications.washCare === "Dry clean only" ? "केवल ड्राई क्लीन करें" : saree.specifications.washCare}. धात्विक ज़री के काम को काला पड़ने से बचाने के लिए एसिड-मुक्त मलमल के कपड़े में लपेटकर सूती कपड़े के कवर के अंदर सपाट रखें। इत्र और नमी के सीधे संपर्क से बचें।
                    </p>
                  ) : (
                    <p className="text-[11px] leading-relaxed">
                      {saree.specifications.washCare || "Professional dry clean only"}. Wrap in acid-free muslin cloth and store flat inside cotton fabric covers to prevent blackening of metallic zari work. Avoid direct exposure to perfume sprays and humidity.
                    </p>
                  )
                }
              ].map((acc) => (
                <div key={acc.id} className="border-b border-[#C5A880]/15 pb-3">
                  <button
                    onClick={() => setOpenAccordion(openAccordion === acc.id ? null : (acc.id as any))}
                    className="w-full flex items-center justify-between py-2 text-left text-xs uppercase tracking-widest font-bold text-[#5B0E2D] hover:text-[#C5A880] transition"
                  >
                    <span>{acc.title}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ${openAccordion === acc.id ? "rotate-180" : ""}`} />
                  </button>
                  {openAccordion === acc.id && (
                    <div className="pt-2 pb-1 animate-fade-in">
                      {acc.content}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Master Weaver Narrative Integration */}
            {saree.weaverName && (
              <div className="p-6 rounded bg-[#F5EFEB]/50 border border-[#C5A880]/20 space-y-4">
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.25em] font-extrabold text-[#C5A880]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{language === "hi" ? "निर्माता की कहानी" : "The Maker's Story"}</span>
                </div>

                <div className="space-y-1">
                  <h4 className="font-serif text-lg font-medium text-[#5B0E2D]">{saree.weaverName}</h4>
                  {saree.weaverVillage && (
                    <span className="text-[8px] uppercase tracking-wider text-[#A4865E] font-bold bg-[#A4865E]/10 px-2 py-0.5 rounded border border-[#A4865E]/20 inline-block">
                      {language === "hi" ? "कार्यशाला" : "Atelier"} {saree.weaverVillage}
                    </span>
                  )}
                </div>

                {saree.weaverStorySnippet && (
                  <p className="text-xs text-[#7E726B] italic leading-relaxed pl-4 border-l border-[#C5A880]/40">
                    &ldquo;{saree.weaverStorySnippet}&rdquo;
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Related Collection ────────────────────────────────────────── */}
        {relatedProducts.length > 0 && (
          <div className="mt-24 pt-16 border-t border-[#C5A880]/20">
            <div className="flex items-end justify-between mb-12">
              <div>
                <p className="text-[9px] uppercase tracking-[0.25em] font-extrabold text-[#A4865E] mb-1">{language === "hi" ? "विरासत साथी" : "Heritage Companions"}</p>
                <h3 className="font-serif text-2xl text-[#5B0E2D] font-light">{language === "hi" ? "विशेष चयन" : "Atelier curation"}</h3>
              </div>
              <button
                onClick={() => setView("shop")}
                className="text-[10px] uppercase tracking-widest font-bold text-[#5B0E2D] hover:text-[#C5A880] transition flex items-center gap-1"
              >
                {language === "hi" ? "सभी देखें" : "Explore All"} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-8">
              {relatedProducts.map((rel) => {
                const r = rel as any;
                const relImages = (r.images || (r.image_url ? [r.image_url] : [])).filter(Boolean);
                const pricing = new Intl.NumberFormat("en-IN", {
                  style: "currency", currency: "INR", maximumFractionDigits: 0,
                }).format(rel.price);
                const relOffer = getSareeOfferDisplay(rel);

                return (
                  <div
                    key={rel.id}
                    className="group cursor-pointer space-y-2 sm:space-y-3"
                    onClick={() => handleRelatedClick(rel.id)}
                  >
                    <div className="aspect-[4/5] sm:aspect-[3/4] overflow-hidden bg-[#F5EFEB] relative rounded-md border border-[#C5A880]/15">
                      <img
                        src={relImages[0] || ""}
                        alt={rel.name}
                        className="w-full h-full object-cover transition-transform duration-750 group-hover:scale-[1.03]"
                        referrerPolicy="no-referrer"
                      />
                      <LogoWatermark />
                      {relOffer && (
                        <span className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-2.5 bg-[#5B0E2D]/95 text-[#FDFBF7] text-[7px] sm:text-[8px] font-bold tracking-wider uppercase px-1.5 sm:px-2 py-0.5 shadow-sm z-[6] max-w-[74%] truncate pointer-events-none">
                          {relOffer.badgeText}
                        </span>
                      )}
                      <div className="hidden sm:flex absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300 items-end justify-center pb-4 opacity-0 group-hover:opacity-100 z-10">
                        <button
                          onClick={e => { e.stopPropagation(); setQuickViewSaree(rel); }}
                          className="bg-white hover:bg-[#5B0E2D] hover:text-white text-[#5B0E2D] text-[9px] uppercase tracking-widest font-bold px-4 py-2 transition-all"
                        >
                          {t("shop_quickview")}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[8px] uppercase tracking-widest text-[#C5A880] font-bold block truncate">{t("cat_" + rel.category, rel.category)}</span>
                      <h4 className="text-xs sm:text-sm font-serif text-[#5B0E2D] group-hover:text-[#A4865E] transition-colors line-clamp-1">{rel.name}</h4>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <p className="text-[11px] sm:text-xs font-mono font-bold text-[#5B0E2D]/85">{pricing}</p>
                        {relOffer && rel.originalPrice && (
                          <span className="text-[9px] sm:text-[10px] font-mono text-[#7E726B] line-through">
                            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(rel.originalPrice)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── High-Resolution Cinematic Lightbox ─────────────────────────── */}
      {showLightbox && (
        <div className="fixed inset-0 z-50 bg-[#1C050E]/97 backdrop-blur-md flex flex-col justify-center items-center p-4 select-none animate-fade-in">
          
          {/* Header */}
          <div className="absolute top-4 right-4 left-4 flex justify-between items-center z-10">
            <span className="text-[#C5A880] text-[9px] uppercase tracking-widest font-mono">
              {translatedImageLabels[activeImageIdx] || "Atelier Saree Detail"} · {activeImageIdx + 1} / {images.length}
            </span>
            <button
              onClick={() => setShowLightbox(false)}
              className="p-2 bg-black/40 hover:bg-black/70 rounded-full text-white hover:text-[#C5A880] transition"
              title="Close Gallery (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Stage */}
          <div
            className="relative max-w-3xl w-full max-h-[80vh] flex justify-center items-center touch-pan-y"
            onTouchStart={(e) => { lightboxTouchStartXRef.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => {
              if (lightboxTouchStartXRef.current === null || images.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX ?? lightboxTouchStartXRef.current;
              const dx = endX - lightboxTouchStartXRef.current;
              lightboxTouchStartXRef.current = null;
              if (Math.abs(dx) >= 40) {
                if (dx < 0) goNext();
                else goPrev();
              }
            }}
          >
            {images.length > 1 && (
              <button
                onClick={goPrev}
                className="absolute left-2 sm:-left-16 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition z-10"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <div className="relative inline-block leading-none max-w-full max-h-[75vh]">
              <img
                src={images[activeImageIdx] || images[0]}
                alt={saree.name}
                className="block w-auto h-auto max-w-full max-h-[75vh] object-contain shadow-2xl rounded border border-[#C5A880]/15"
                referrerPolicy="no-referrer"
              />
              {/* Non-transparent brand logo watermark anchored to the image's bottom-right corner */}
              <img
                src="/bzh_emblem_transparent.png"
                alt="Banarasi Zari House"
                aria-hidden="true"
                draggable={false}
                className="absolute bottom-[35px] right-[35px] w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-[#1C050E] p-1 border border-[#C5A880]/60 shadow-[0_6px_20px_rgba(0,0,0,0.65)] object-contain opacity-100 pointer-events-none select-none z-10"
              />
            </div>

            {images.length > 1 && (
              <button
                onClick={goNext}
                className="absolute right-2 sm:-right-16 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition z-10"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Thumbnail indicators */}
          {images.length > 1 && (
            <div className="absolute bottom-6 flex gap-2 max-w-full overflow-x-auto px-4">
              {images.map((imgUrl, index) => (
                <button
                  key={index}
                  onClick={() => setActiveImageIdx(index)}
                  className={`w-12 h-16 rounded overflow-hidden flex-shrink-0 border-2 transition-all ${
                    activeImageIdx === index ? "border-[#C5A880] scale-105" : "border-transparent opacity-40"
                  }`}
                >
                  <img src={imgUrl} className="w-full h-full object-cover" alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
