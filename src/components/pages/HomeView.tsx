/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ViewState, Saree, Collection } from "../../types";
import { CUSTOM_ASSETS } from "../../data/sarees";
import { ArrowRight, Gem, ShieldCheck, UserCheck, Play, Video, MessageSquare, Sparkles } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import LogoWatermark from "../LogoWatermark";
import { getSareeOfferDisplay } from "../../lib/discounts";

interface HomeViewProps {
  setView: (view: ViewState) => void;
  setSelectedSareeId: (id: string | null) => void;
  setQuickViewSaree: (saree: Saree) => void;
  setSelectedCategory: (category: string | null) => void;
  sarees: Saree[];
  collections: Collection[];
}

export default function HomeView({
  setView,
  setSelectedSareeId,
  setQuickViewSaree,
  setSelectedCategory,
  sarees,
  collections,
}: HomeViewProps) {
  const { language, t } = useLanguage();
  const bestsellers = sarees.filter((s) => s.isBestseller).slice(0, 4);
  const bestsellerIds = new Set(bestsellers.map((s) => s.id));
  const featuredCandidates = [
    ...sarees.filter((s) => s.isFeatured && !bestsellerIds.has(s.id)),
    ...sarees.filter((s) => s.isFeatured && bestsellerIds.has(s.id)),
    ...sarees.filter((s) => s.isNew && !bestsellerIds.has(s.id)),
    ...sarees,
  ];
  const featured = featuredCandidates
    .filter((s, idx, arr) => arr.findIndex((item) => item.id === s.id) === idx)
    .slice(0, 4);

  const getCollectionCategory = (col: Collection): string => {
    const slugKey = `${col.slug} ${col.name}`.toLowerCase();
    if (slugKey.includes("shikargah")) return "Shikargah";
    if (slugKey.includes("tanchoi")) return "Tanchoi";
    if (slugKey.includes("organza") || slugKey.includes("kora")) return "Organza / Kora";
    if (slugKey.includes("tissue")) return "Tissue";
    return "Katan Silk";
  };

  const renderSareeCard = (saree: Saree, defer = false) => {
    const displayImg = saree.images && saree.images.length > 0 ? saree.images[0] : (saree as any).image_url;
    const offerInfo = getSareeOfferDisplay(saree);
    return (
      <div
        key={saree.id}
        className={`group cursor-pointer flex flex-col ${defer ? "heavy-section-deferred" : ""}`}
        onClick={() => handleSareeClick(saree.id)}
      >
        <div className="relative aspect-[4/5] sm:aspect-[3/4] overflow-hidden bg-brand-sand mb-2 sm:mb-5">
          <img
            src={displayImg}
            alt={saree.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            referrerPolicy="no-referrer"
            loading="lazy"
          />
          <LogoWatermark />
          {offerInfo && (
            <span className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-2.5 bg-brand-maroon/95 text-brand-ivory text-[7px] sm:text-[8px] font-bold tracking-wider uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 shadow-sm z-[6] max-w-[74%] truncate pointer-events-none">
              {offerInfo.badgeText}
            </span>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300"></div>

          {/* Quick View Button on Hover */}
          <div className="hidden sm:flex absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-300 z-10 justify-center">
            <button
              onClick={(e) => { e.stopPropagation(); setQuickViewSaree(saree); }}
              className="bg-brand-ivory text-brand-maroon text-[9px] uppercase font-bold tracking-widest px-6 py-3 shadow-xl w-full hover:bg-brand-gold hover:text-brand-ivory transition-colors"
            >
              {t("shop_quickview")}
            </button>
          </div>
        </div>

        <div className="space-y-0.5 sm:space-y-1.5 flex-1">
          <span className="text-[8px] sm:text-[9px] uppercase tracking-widest text-brand-gold font-bold block truncate">
            {t("cat_" + saree.category, saree.category)}
          </span>
          <h3 className="font-serif text-xs sm:text-lg text-brand-maroon leading-snug sm:leading-tight group-hover:text-brand-gold transition-colors line-clamp-1 sm:line-clamp-2">
            {saree.name}
          </h3>
          <div className="flex items-baseline gap-1.5 sm:gap-2 pt-0.5 sm:pt-1 flex-wrap">
            <p className="font-mono text-xs sm:text-sm font-bold text-brand-maroon">
              {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(saree.price)}
            </p>
            {offerInfo && saree.originalPrice && (
              <span className="font-mono text-[10px] sm:text-xs text-brand-warm-gray line-through">
                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(saree.originalPrice)}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };
  
  const handleSareeClick = (id: string) => {
    setSelectedSareeId(id);
    setView("product-detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCollectionView = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setView("shop");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="bg-[#FDFBF7] overflow-hidden" id="home-view-container">
      
      {/* ── 1. Cinematic Hero with Scroll Parallax ──────────────────────── */}
      <section className="relative min-h-[100svh] bg-[#1C050E] flex flex-col items-center justify-center overflow-hidden pt-20 pb-5 sm:pt-24 sm:pb-8">
        {/* Parallax Background */}
        <div className="absolute inset-0 w-full h-full opacity-60">
          <img
            src={CUSTOM_ASSETS.hero}
            alt="Heritage Banarasi weave pure silk saree with gold Zari detailing"
            className="w-full h-full object-cover object-top animate-parallax-slow"
            referrerPolicy="no-referrer"
          />
        </div>
        
        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C050E] via-[#1C050E]/40 to-[#1C050E]/20"></div>

        {/* Hero Content */}
        <div className="relative z-10 flex-1 flex items-center justify-center w-full py-3 sm:py-6">
          <div className="text-center px-4 max-w-4xl mx-auto space-y-5 sm:space-y-8 animate-fade-in">
          <span className="inline-block border border-brand-gold/30 text-brand-gold text-[9px] uppercase tracking-[0.3em] font-bold px-4 py-1.5 rounded-full backdrop-blur-md bg-[#1C050E]/50">
            {t("hero_badge")}
          </span>
          <h1 className="serif-heading text-5xl sm:text-7xl lg:text-[6rem] font-light text-brand-ivory leading-[1.1] tracking-tight drop-shadow-2xl">
            {language === "hi" ? (
              <>
                {t("home_hero_title_line1")} <br />
                <span className="font-serif italic text-brand-gold">{t("home_hero_title_line2")}</span>
              </>
            ) : (
              <>
                {t("home_hero_title_line1")} <br />
                <span className="font-serif italic text-brand-gold">{t("home_hero_title_line2")}</span>
              </>
            )}
          </h1>
          <p className="font-sans text-xs sm:text-sm text-[#C7B7AE] leading-relaxed max-w-xl mx-auto font-light">
            {t("hero_desc")}
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 pt-3 sm:pt-6">
            <button
              onClick={() => {
                setSelectedCategory(null);
                setView("shop");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="bg-brand-gold hover:bg-white text-brand-maroon text-[10px] tracking-widest uppercase px-10 py-4 sm:py-5 font-bold transition-all duration-300 shadow-[0_0_40px_rgba(197,168,128,0.3)] flex items-center gap-3 w-full sm:w-auto justify-center"
            >
              {t("hero_btn_shop")} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView("collections")}
              className="group flex items-center gap-3 text-brand-ivory text-[10px] tracking-widest uppercase font-bold hover:text-brand-gold transition-colors"
            >
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-brand-gold/30 flex items-center justify-center group-hover:border-brand-gold transition-colors">
                <Play className="w-3 h-3 fill-brand-ivory group-hover:fill-brand-gold transition-colors ml-0.5" />
              </span>
              {t("hero_btn_parampara")}
            </button>
          </div>
          </div>
        </div>

        {/* Scroll Indicator — in normal flow so it stays visible on smaller devices without overlapping content */}
        <div className="relative z-10 flex flex-col items-center gap-2 sm:gap-3 pt-3 animate-bounce-slow pointer-events-none shrink-0">
          <span className="text-[8px] uppercase tracking-[0.3em] text-brand-gold/60 font-bold">
            {t("hero_scroll_discover")}
          </span>
          <div className="w-[1px] h-7 sm:h-12 bg-gradient-to-b from-brand-gold to-transparent"></div>
        </div>
      </section>

      {/* ── 2. Featured Masterpieces (Immediate Saree Showcase) ─────────── */}
      <section className="py-10 sm:py-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="text-center space-y-2 sm:space-y-4 mb-8 sm:mb-16">
          <span className="text-[10px] tracking-[0.2em] font-sans uppercase text-brand-gold font-bold">
            {language === "hi" ? "क्यूरेटर की पसंद" : "Curator's Selection"}
          </span>
          <h2 className="serif-heading text-3xl sm:text-5xl text-brand-maroon font-serif font-light">
            {t("home_featured_title")}
          </h2>
          <p className="text-[11px] sm:text-sm text-brand-warm-gray font-light max-w-xl mx-auto">
            {t("home_featured_subtitle")}
          </p>
          <div className="w-12 h-0.5 bg-brand-gold mx-auto"></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
          {featured.map((saree) => renderSareeCard(saree))}
        </div>

        <div className="mt-8 sm:mt-14 text-center">
          <button
            onClick={() => { setSelectedCategory(null); setView("shop"); window.scrollTo(0, 0); }}
            className="inline-flex items-center gap-2 border-b-2 border-brand-maroon text-brand-maroon pb-1 text-xs uppercase tracking-widest font-bold hover:text-brand-gold hover:border-brand-gold transition-colors"
          >
            {t("home_favorites_btn")} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ── 3. Asymmetrical Bento Box Core Accents ──────────────────────── */}
      <section className="py-10 sm:py-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 auto-rows-[220px] sm:auto-rows-[280px]">
          
          {/* Big Story Card */}
          <div className="md:col-span-8 bg-brand-maroon text-brand-ivory p-6 sm:p-14 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute right-0 top-0 w-1/2 h-full opacity-20 pointer-events-none mix-blend-overlay">
              <img src={CUSTOM_ASSETS.hero} className="w-full h-full object-cover" alt="" />
            </div>
            <div className="relative z-10 max-w-md space-y-6">
              <Gem className="w-8 h-8 text-brand-gold" />
              <h3 className="font-serif text-4xl leading-tight">
                {t("home_bento_karigari_title")}
              </h3>
              <p className="text-xs text-brand-gold/80 leading-relaxed max-w-sm">
                {t("home_bento_karigari_desc")}
              </p>
            </div>
          </div>

          {/* Small Feature 1 */}
          <div className="md:col-span-4 bg-brand-sand border border-brand-gold/15 p-10 flex flex-col justify-center space-y-4 hover:bg-brand-gold/10 transition-colors">
            <UserCheck className="w-6 h-6 text-brand-gold" />
            <h3 className="font-serif text-2xl text-brand-maroon">
              {t("home_bento_empower_title")}
            </h3>
            <p className="text-[11px] text-brand-warm-gray leading-relaxed">
              {t("home_bento_empower_desc")}
            </p>
          </div>

          {/* Small Feature 2 */}
          <div className="md:col-span-5 bg-brand-ivory border border-brand-gold/15 p-10 flex flex-col justify-center space-y-4 shadow-sm">
            <ShieldCheck className="w-6 h-6 text-brand-gold" />
            <h3 className="font-serif text-2xl text-brand-maroon">
              {t("home_bento_sandook_title")}
            </h3>
            <p className="text-[11px] text-brand-warm-gray leading-relaxed">
              {t("home_bento_sandook_desc")}
            </p>
          </div>

          {/* Video/Image Accent */}
          <div className="md:col-span-7 bg-[#1C050E] relative overflow-hidden group cursor-pointer" onClick={() => setView("about")}>
            <img src={CUSTOM_ASSETS.artisan} alt="Traditional Banarasi artisan weaving heritage silk in Varanasi" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 group-hover:scale-105 transition-all duration-700" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-brand-ivory/10 backdrop-blur-md border border-brand-gold/30 px-6 py-3 rounded-full flex items-center gap-3">
                <Play className="w-3 h-3 text-brand-gold fill-brand-gold" />
                <span className="text-[9px] uppercase tracking-widest text-brand-ivory font-bold">
                  {t("home_bento_process_btn")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Scroll-Snapping Collections ──────────────────────────────── */}
      <section className="py-8 sm:py-16 bg-brand-sand/30 border-y border-brand-gold/15 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5 sm:mb-10 flex items-end justify-between gap-3">
          <div>
            <span className="text-[10px] tracking-[0.2em] font-sans uppercase text-brand-gold font-bold mb-1 sm:mb-2 block">
              {t("home_seasonal_badge")}
            </span>
            <h2 className="serif-heading text-3xl sm:text-5xl text-brand-maroon font-serif leading-tight">
              {t("home_seasonal_title")}
            </h2>
          </div>
          <button
            onClick={() => setView("collections")}
            className="hidden sm:flex items-center gap-2 text-[10px] uppercase tracking-widest text-brand-maroon font-bold hover:text-brand-gold transition"
          >
            {t("home_seasonal_btn")} <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {/* Horizontal Snap Scroll Container */}
        <div className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar px-4 sm:px-6 lg:px-8 gap-4 sm:gap-6 lg:gap-8 mx-auto max-w-7xl">
          {collections.map((col) => {
            const translatedColName = language === "hi" ? (
              col.name === "The Royal Katan Heritage" ? "शाही कतान विरासत" :
              col.name === "Ethereal Organza" ? "अलौकिक ऑर्गेंज़ा" :
              col.name === "Shikargah Chronicles" ? "शिकारगाह गाथा" :
              col.name === "Vintage Tissue Silk" ? "विंटेज टिशू सिल्क" :
              col.name === "The Kadwa Masterpieces" ? "कढ़ुआ मास्टरपीस" :
              col.name === "Tanchoi Illusions" ? "तनचोई इल्यूजन्स" : col.name
            ) : col.name;

            const translatedTagline = language === "hi" ? (
              col.tagline === "Purest silk, timeless grace" ? "प्योर रेशम, सदाबहार सुंदरता" :
              col.tagline === "Feather-light modern elegance" ? "पंख जैसी हल्की, आधुनिक सुंदरता" :
              col.tagline === "Tales of the royal hunt" ? "शाही शिकार की कहानियां" :
              col.tagline === "Woven with liquid gold" ? "तरल सोने के धागों से बुनी" :
              col.tagline === "Embossed artistry" ? "उभरी हुई नक्काशीदार कला" :
              col.tagline === "Subtle shadows, infinite depth" ? "सूक्ष्म छाया, अनंत गहराई" : col.tagline
            ) : col.tagline;

            return (
              <div
                key={col.id}
                className="snap-center sm:snap-start flex-none w-[85vw] sm:w-[400px] lg:w-[450px] relative group cursor-pointer"
                onClick={() => handleCollectionView(getCollectionCategory(col))}
              >
                <div className="aspect-[4/5] overflow-hidden bg-[#1C050E]">
                  <img
                    src={col.coverImage}
                    alt={translatedColName}
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition duration-700"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8">
                  <span className="text-brand-gold text-[10px] font-bold uppercase tracking-widest mb-2 border border-brand-gold/30 px-3 py-1 w-max backdrop-blur-sm">
                    {translatedColName}
                  </span>
                  <p className="text-brand-ivory text-sm font-serif italic mb-4 opacity-0 group-hover:opacity-100 translate-y-4 group-hover:translate-y-0 transition-all duration-500 delay-100">
                    {translatedTagline}
                  </p>
                  <div className="w-full h-[1px] bg-brand-gold/30 scale-x-0 group-hover:scale-x-100 transform origin-left transition-transform duration-500"></div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 4. The Bestsellers Grid ────────────────────────────────────── */}
      <section className="py-8 sm:py-24 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="text-center space-y-2 sm:space-y-4 mb-8 sm:mb-20">
          <span className="text-[10px] tracking-[0.2em] font-sans uppercase text-brand-gold font-bold">
            {t("home_favorites_badge")}
          </span>
          <h2 className="serif-heading text-3xl sm:text-5xl text-brand-maroon font-serif font-light">
            {t("home_favorites_title")}
          </h2>
          <div className="w-12 h-0.5 bg-brand-gold mx-auto"></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
          {bestsellers.map((saree) => renderSareeCard(saree, true))}
        </div>

        <div className="mt-8 sm:mt-16 text-center">
          <button
            onClick={() => { setSelectedCategory(null); setView("shop"); window.scrollTo(0,0); }}
            className="inline-flex items-center gap-2 border-b-2 border-brand-maroon text-brand-maroon pb-1 text-xs uppercase tracking-widest font-bold hover:text-brand-gold hover:border-brand-gold transition-colors"
          >
            {t("home_favorites_btn")} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ── 5. Video Call Showroom Section ────────────────────────────── */}
      <section className="py-7 sm:py-16 bg-brand-sand/40 border-t border-brand-gold/20 px-3 sm:px-6 lg:px-8" id="home-video-showroom">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-10 items-center">
          <div className="lg:col-span-7 space-y-2 sm:space-y-4">
            <span className="inline-flex items-center gap-2 text-[9px] sm:text-[10px] tracking-[0.2em] uppercase text-brand-gold font-bold">
              <Video className="w-3.5 h-3.5" />
              {language === "hi" ? "वाराणसी लाइव बुटीक" : "Varanasi Live Atelier"}
            </span>
            <h2 className="serif-heading text-xl sm:text-4xl lg:text-5xl text-brand-maroon font-serif font-light leading-tight">
              {language === "hi" ? "वीडियो कॉल शोरूम" : "Video Call Showroom"}
            </h2>
            <p className="text-[11px] sm:text-sm text-brand-warm-gray leading-relaxed max-w-2xl">
              {language === "hi"
                ? "घर बैठे वाराणसी बुटीक से लाइव जुड़ें। हमारे टेक्सटाइल क्यूरेटर आपको असली ज़री की चमक, बॉर्डर की कारीगरी और साड़ी का ड्रेप लाइव वीडियो कॉल पर दिखाएंगे।"
                : "Step inside our Varanasi showroom from anywhere in the world. Inspect real zari sheen, border craftsmanship, and full pallu drapes live with our textile curator."}
            </p>
            <div className="flex flex-wrap gap-1.5 sm:gap-3 pt-0.5 sm:pt-1">
              {[
                language === "hi" ? "ज़री और बुनाई ज़ूम" : "Live Zari & Weave Zoom",
                language === "hi" ? "कस्टम ड्रेप प्रीव्यू" : "Live Drape Preview",
                language === "hi" ? "सीधा वाराणसी से" : "Direct From Varanasi",
              ].map((perk) => (
                <span
                  key={perk}
                  className="inline-flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold text-brand-maroon bg-[#FDFBF7] border border-brand-gold/25 px-2 sm:px-3 py-1 sm:py-1.5"
                >
                  <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-brand-gold" />
                  {perk}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#1C050E] text-brand-ivory border border-brand-gold/30 p-4 sm:p-8 space-y-3 sm:space-y-4 shadow-xl">
            <div className="space-y-0.5 sm:space-y-1">
              <span className="text-[8px] sm:text-[9px] uppercase tracking-[0.25em] text-brand-gold font-bold block">
                {language === "hi" ? "तुरंत जुड़ें" : "Private Showcase"}
              </span>
              <h3 className="font-serif text-lg sm:text-2xl text-brand-ivory font-light">
                {language === "hi" ? "साड़ियाँ लाइव देखें" : "Experience Sarees Live"}
              </h3>
              <p className="text-[11px] text-[#C7B7AE] leading-relaxed">
                {language === "hi"
                  ? "व्हाट्सएप वीडियो कॉल पर तुरंत जुड़ें या अपनी सुविधानुसार स्लॉट बुक करें।"
                  : "Connect instantly on WhatsApp video or book a scheduled private sitting."}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 sm:gap-2.5 pt-0.5 sm:pt-1">
              <a
                href={`https://wa.me/917525051124?text=${encodeURIComponent(
                  "Hello Banarasi Zari House, I would love to join a live Video Call Showroom tour of your Banarasi sarees!"
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-brand-gold hover:bg-white text-brand-maroon text-[10px] tracking-widest uppercase font-bold py-2.5 sm:py-3.5 px-4 sm:px-5 flex items-center justify-center gap-2 transition-colors shadow-md"
                id="home-video-showroom-whatsapp-btn"
              >
                <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{language === "hi" ? "लाइव वीडियो कॉल शुरू करें" : "Video Call Showroom"}</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setView("contact");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full border border-brand-gold/40 hover:border-brand-gold text-brand-ivory hover:text-brand-gold text-[10px] tracking-widest uppercase font-bold py-2.5 sm:py-3 px-4 sm:px-5 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                id="home-video-showroom-book-btn"
              >
                <MessageSquare className="w-3.5 h-3.5 text-brand-gold" />
                <span>{language === "hi" ? "निजी स्लॉट बुक करें" : "Schedule Private Slot"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
