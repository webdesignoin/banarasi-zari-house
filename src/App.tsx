/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import { ViewState, Saree, CartItem, Artisan, Collection, UserSession, DiscountCategory } from "./types";
import { SAREES, ARTISANS, COLLECTIONS } from "./data/sarees";
import { supabase, isMock } from "./lib/supabase";

// Layout components
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import QuickViewModal from "./components/QuickViewModal";

// Views components
import HomeView from "./components/pages/HomeView";
import ShopView from "./components/pages/ShopView";
import CollectionsView from "./components/pages/CollectionsView";
import ProductDetailView from "./components/pages/ProductDetailView";
import AboutView from "./components/pages/AboutView";
import ArtisanStoriesView from "./components/pages/ArtisanStoriesView";
import ContactView from "./components/pages/ContactView";
import CheckoutView from "./components/pages/CheckoutView";
import WishlistView from "./components/pages/WishlistView";
import LoginRegisterView from "./components/pages/LoginRegisterView";
import AdminConsoleView from "./components/pages/AdminConsoleView";
import UserProfileView from "./components/pages/UserProfileView";
import PrivacyPolicyView from "./components/pages/PrivacyPolicyView";
import TermsOfServiceView from "./components/pages/TermsOfServiceView";
import ArtisanSecurityCodeView from "./components/pages/ArtisanSecurityCodeView";
import ErrorView from "./components/pages/ErrorView";

import { Sparkles, Eye, ShoppingBag, CheckCircle } from "lucide-react";


export default function App() {
  // App routing and filters
  const [currentView, setView] = useState<ViewState>("home");
  const [selectedSareeId, setSelectedSareeId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Ref to track current view for use inside closures (e.g. onAuthStateChange)
  const currentViewRef = useRef<ViewState>(currentView);
  useEffect(() => { currentViewRef.current = currentView; }, [currentView]);

  // Synchronize URL pathname with React state changes (History API)
  useEffect(() => {
    let targetPath: string;
    if (currentView === "product-detail" && selectedSareeId) {
      targetPath = `/product/${selectedSareeId}`;
    } else if (currentView === "shop" && selectedCategory) {
      targetPath = `/shop?category=${encodeURIComponent(selectedCategory)}`;
    } else if (currentView === "home") {
      targetPath = "/";
    } else {
      targetPath = `/${currentView}`;
    }

    const currentUrl = window.location.pathname + window.location.search;
    if (currentUrl !== targetPath) {
      window.history.pushState({ view: currentView }, "", targetPath);
    }

    try {
      localStorage.setItem("bzh_view", currentView);
    } catch {}
  }, [currentView, selectedSareeId, selectedCategory]);

  // Scroll to top automatically when navigating to a new view or selecting a different product
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView, selectedSareeId]);

  // Parse URL on mount and listen for browser back/forward navigation (popstate)
  useEffect(() => {
    const parseLocation = () => {
      const pathname = window.location.pathname;
      const search = window.location.search;

      // Don't route if Supabase OAuth tokens are present in the hash —
      // let onAuthStateChange handle the redirect after processing them
      if (window.location.hash && window.location.hash.includes("access_token")) {
        return;
      }

      const path = pathname.replace(/^\/+/, ""); // Remove leading slash(es)

      if (path.startsWith("product/")) {
        const id = path.replace("product/", "");
        setSelectedSareeId(id);
        setView("product-detail");
      } else {
        if (path === "shop" && search) {
          const params = new URLSearchParams(search);
          const cat = params.get("category");
          if (cat) {
            setSelectedCategory(decodeURIComponent(cat));
          }
        }
        setView((path || "home") as ViewState);
      }
    };

    window.addEventListener("popstate", parseLocation);
    parseLocation(); // Parse initial URL on mount

    return () => {
      window.removeEventListener("popstate", parseLocation);
    };
  }, []);


  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<Saree[]>([]);
  const [userSession, setUserSession] = useState<UserSession | null>(null);
  const [postLoginRedirect, setPostLoginRedirect] = useState<ViewState | null>(null);
  
  // Global Data State
  const [sarees, setSarees] = useState<Saree[]>(SAREES);
  const [artisans, setArtisans] = useState<Artisan[]>(ARTISANS);
  const [collections, setCollections] = useState<Collection[]>(COLLECTIONS);
  
  // Database re-render trigger state (can eventually be phased out with state sync)
  const [dbTick, setDbTick] = useState(false);

  // Drawer layouts
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [quickViewSaree, setQuickViewSaree] = useState<Saree | null>(null);

  // Premium Toast alert hud state
  const [toast, setToast] = useState<{ show: boolean; message: string; subtext?: string } | null>(null);

  // App-wide loading screen state
  const [appLoading, setAppLoading] = useState(true);
  // sessionReady: true once Supabase confirms auth state on page load (prevents order/payment flash)
  const [sessionReady, setSessionReady] = useState(false);

  const refreshCatalog = async (force = false) => {
    try {
      if (!force) {
        const lastFetchStr = localStorage.getItem("bzh_last_fetch");
        if (lastFetchStr) {
          const lastFetch = parseInt(lastFetchStr, 10);
          const now = Date.now();
          // TTL of 1 hour (3600000 ms)
          if (now - lastFetch < 3600000) {
            console.log("Cache is still fresh, skipping background catalog fetch.");
            return;
          }
        }
      }

      const [{ data: dbSarees }, { data: dbArtisans }, { data: dbCollections }, discountCatRes] = await Promise.all([
        supabase.from("sarees").select("*"),
        supabase.from("artisans").select("*"),
        supabase.from("collections").select("*"),
        supabase.from("discount_categories").select("*"),
      ]);

      // Safe fallback if the discount_categories table hasn't been created yet
      const parsedDiscountCategories: DiscountCategory[] = !discountCatRes?.error && Array.isArray(discountCatRes?.data)
        ? discountCatRes.data.map((d: any) => ({
            id: d.id,
            name: d.name,
            badge_label: d.badge_label || d.name,
            discount_type: d.discount_type === "flat" ? "flat" : "percentage",
            discount_value: Number(d.discount_value ?? 0),
            is_active: d.is_active !== false,
            created_at: d.created_at,
            updated_at: d.updated_at,
          }))
        : [];
      if (!discountCatRes?.error && Array.isArray(discountCatRes?.data)) {
        localStorage.setItem("bzh_discount_categories", JSON.stringify(parsedDiscountCategories));
      }

      const parsedArtisans: Artisan[] = dbArtisans
        ? dbArtisans.map((a: any) => ({
            id: a.id,
            name: a.name,
            age: a.age,
            village: a.village,
            experienceYears: a.experience_years,
            quote: a.quote || "",
            story: a.story || "",
            imageUrl: a.image_url || "",
            specialty: a.specialty || "",
            featuredSareeId: a.featured_saree_id || undefined,
          }))
        : [];

      const parsedCollections: Collection[] = dbCollections
        ? dbCollections.map((c: any) => ({
            id: c.id,
            name: c.name,
            tagline: c.tagline || "",
            description: c.description || "",
            coverImage: c.cover_image || "",
            slug: c.slug,
          }))
        : [];

      if (dbArtisans) {
        setArtisans(parsedArtisans);
        localStorage.setItem("bzh_artisans", JSON.stringify(parsedArtisans));
      }
      if (dbCollections) {
        setCollections(parsedCollections);
        localStorage.setItem("bzh_collections", JSON.stringify(parsedCollections));
      }

      const mapCollectionToCategory = (col?: Collection): string => {
        if (!col) return "Katan Silk";
        const key = `${col.slug} ${col.name}`.toLowerCase();
        if (key.includes("katan")) return "Katan Silk";
        if (key.includes("shikargah")) return "Shikargah";
        if (key.includes("tanchoi")) return "Tanchoi";
        if (key.includes("organza") || key.includes("kora")) return "Organza / Kora";
        if (key.includes("tissue")) return "Tissue";
        return col.name;
      };

      if (dbSarees) {
        const activeCollections = parsedCollections.length > 0 ? parsedCollections : collections;
        const activeArtisans = parsedArtisans.length > 0 ? parsedArtisans : artisans;
        const onlineSarees = dbSarees
          .filter((s: any) => s.is_active !== false && s.sell_online === true)
          .map((s: any) => {
            const col = activeCollections.find((c) => c.id === s.collection_id);
            const artisan = activeArtisans.find((a) => a.id === s.artisan_id);
            const discountCategory = s.discount_category_id
              ? parsedDiscountCategories.find((d) => d.id === s.discount_category_id) || null
              : null;
            return {
              ...s,
              price: Number(s.price ?? 0),
              originalPrice: s.originalPrice ?? (s.original_price != null ? Number(s.original_price) : undefined),
              discount_category_id: s.discount_category_id || null,
              discountCategory,
              discountLabel: discountCategory?.is_active ? discountCategory.badge_label : undefined,
              rating: Number(s.rating ?? 0),
              reviewsCount: Number(s.reviewsCount ?? s.reviews_count ?? 0),
              images: Array.isArray(s.images) ? s.images : [],
              category: s.category || mapCollectionToCategory(col),
              color: s.color || (Array.isArray(s.colors) && s.colors.length > 0 ? s.colors[0] : ""),
              zariType: (s.zariType || s.zari_type) === "Pure Gold Zari" ? "Gold Zari" : (s.zariType || s.zari_type || "Gold Zari"),
              weavingTechnique: s.weavingTechnique || s.weaving_technique || "Kadwa Weave",
              weaverName: s.weaverName || artisan?.name,
              weaverVillage: s.weaverVillage || artisan?.village,
              weaverStorySnippet:
                s.weaverStorySnippet || (artisan?.story ? `${artisan.story.slice(0, 150)}...` : undefined),
              drapeRecommendation: s.drapeRecommendation || s.drape_recommendation || "",
              isBestseller: Boolean(s.isBestseller ?? s.is_bestseller),
              isFeatured: Boolean(s.isFeatured ?? s.is_featured),
              isNew: Boolean(s.isNew ?? s.is_new),
              specifications: s.specifications ?? {
                length: s.spec_length || "5.5 Meters",
                width: s.spec_width || "45 Inches",
                blousePiece: s.spec_blouse || "80 cm unstitched running brocade",
                washCare: s.spec_wash_care || "Dry clean only",
                origin: s.spec_origin || "Varanasi, India",
              },
            };
          });
        setSarees(onlineSarees as any[]);
        localStorage.setItem("bzh_sarees", JSON.stringify(onlineSarees));
      }
      
      // Update cache timestamp
      localStorage.setItem("bzh_last_fetch", Date.now().toString());
      setDbTick((prev) => !prev);
    } catch (err) {
      console.warn("Failed to synchronize database state: ", err);
    }
  };

  // Sync initial sessions on first render (mount-only)
  useEffect(() => {
    const initializeApp = async () => {
      try {
        const savedCart = localStorage.getItem("bzh_cart");
        if (savedCart) setCart(JSON.parse(savedCart));

        const savedWish = localStorage.getItem("bzh_wish");
        if (savedWish) setWishlist(JSON.parse(savedWish));

        const savedUser = localStorage.getItem("bzh_user");
        if (savedUser) setUserSession(JSON.parse(savedUser));

        const savedSarees = localStorage.getItem("bzh_sarees");
        if (savedSarees) setSarees(JSON.parse(savedSarees));

        const savedArtisans = localStorage.getItem("bzh_artisans");
        if (savedArtisans) setArtisans(JSON.parse(savedArtisans));

        const savedCollections = localStorage.getItem("bzh_collections");
        if (savedCollections) setCollections(JSON.parse(savedCollections));
      } catch (err) {
        console.warn("Failed to retrieve localStorage persistence: ", err);
      }

      // Trigger background catalog sync asynchronously to prevent blocking the loader
      refreshCatalog(true).catch(err => console.warn("Catalog refresh failed:", err));

      setTimeout(() => { setAppLoading(false); }, 1200);

      // Silent safety net — checkSession() sets sessionReady in ~50ms via
      // getSession() so this 3s fallback should never be needed in practice.
      setTimeout(() => { setSessionReady(true); }, 3000);
    };


    initializeApp();

    // Handles: Google OAuth redirect callback, session restore on page refresh
    if (!isMock) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (event: string, session: any) => {
          setTimeout(async () => {
            if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
              const u = session.user;
              
              // Safety upsert — ensures profile always exists even if
              // the database trigger silently failed (e.g. first OAuth login).
              const { error: upsertErr } = await supabase.from("profiles").upsert(
                {
                  auth_user_id: u.id,
                  email: u.email,
                  name:
                    u.user_metadata?.full_name ||
                    u.user_metadata?.name ||
                    (u.email ? u.email.split("@")[0] : "Guest"),
                  avatar_url: u.user_metadata?.avatar_url || null,
                  source: "online",
                },
                { onConflict: "auth_user_id", ignoreDuplicates: false }
              );

              if (upsertErr) {
                console.error("Profile Upsert Error:", upsertErr);
                triggerToast("Database Error", upsertErr.message);
              }

              // Fetch full profile (including is_admin flag)
              const { data: profile, error: fetchErr } = await supabase
                .from("profiles")
                .select("*")
                .eq("auth_user_id", u.id)
                .single();

              if (fetchErr) {
                 console.error("Profile Fetch Error:", fetchErr);
                 triggerToast("Profile Error", fetchErr.message);
              }

              const isAdmin = profile?.is_admin === true;

              const newSession: UserSession = {
                id: u.id,
                profile_id: profile?.id,
                name: profile?.name || u.email?.split("@")[0] || "Guest",
                email: u.email || "",
                is_admin: isAdmin,
                phone: profile?.phone || "",
              };

              setUserSession(newSession);
              localStorage.setItem("bzh_user", JSON.stringify(newSession));
              setSessionReady(true); // Unblock order history + payment

              // Route if coming from login page or returning from an OAuth redirect
              const liveView = currentViewRef.current;
              const oauthPending = localStorage.getItem("bzh_oauth_pending");
              if (liveView === "login-register" || oauthPending || window.location.hash.includes("access_token")) {
                localStorage.removeItem("bzh_oauth_pending");
                // Clean up any OAuth hash fragments from the URL
                if (window.location.hash) {
                  window.history.replaceState(null, "", window.location.pathname + window.location.search);
                }
                if (isAdmin) setView("admin-console");
                else setView("home");
              }
            }

            if (event === "INITIAL_SESSION" && !session) {
              // Not logged in — still mark session as ready so UI unblocks
              setSessionReady(true);
            }

            if (event === "SIGNED_OUT") {
              setUserSession(null);
              localStorage.removeItem("bzh_user");
              setSessionReady(true);
              setView("home");
            }
            if (event === "PASSWORD_RECOVERY") {
              // Unimplemented yet
            }
          }, 0);
        }
      );

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // In mock mode, immediately mark session ready since we don't have onAuthStateChange
      setSessionReady(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Dynamic Document Title SEO ---
  useEffect(() => {
    switch (currentView) {
      case "home":
        document.title = "Banarasi Zari House | Heritage Banarasi Weave Sarees";
        break;
      case "shop":
        document.title = "Shop Masterpieces | Banarasi Zari House Sarees";
        break;
      case "product-detail":
        if (selectedSareeId) {
          const s = sarees.find(s => s.id === selectedSareeId);
          document.title = s ? `${s.name} - Pure Silk Banarasi | Banarasi Zari House` : "Product Detail | Banarasi Zari House";
        } else {
          document.title = "Product Detail | Banarasi Zari House";
        }
        break;
      case "collections":
        document.title = "Heritage Collections | Katan, Shikargah & More | Banarasi Zari House";
        break;
      case "about":
        document.title = "Our Heritage & Craftsmanship | Banarasi Zari House";
        break;
      case "artisan-stories":
        document.title = "Master Weavers of Banaras | Banarasi Zari House";
        break;
      case "user-profile":
        document.title = "My Dashboard | Banarasi Zari House";
        break;
      case "checkout":
        document.title = "Secure Checkout | Banarasi Zari House";
        break;
      case "privacy-policy":
        document.title = "Privacy Policy | Banarasi Zari House";
        break;
      case "terms-of-service":
        document.title = "Terms of Service | Banarasi Zari House";
        break;
      case "artisan-security-code":
        document.title = "Security Code of Artisans | Banarasi Zari House";
        break;
      default:
        document.title = "Banarasi Zari House";
    }
  }, [currentView, selectedSareeId, sarees]);


  // Sync changes back to local storage
  const saveCartToStorage = (updatedCart: CartItem[]) => {
    setCart(updatedCart);
    localStorage.setItem("bzh_cart", JSON.stringify(updatedCart));
  };

  const saveWishToStorage = (updatedWish: Saree[]) => {
    setWishlist(updatedWish);
    localStorage.setItem("bzh_wish", JSON.stringify(updatedWish));
  };

  const triggerToast = (message: string, subtext?: string) => {
    setToast({ show: true, message, subtext });
    setTimeout(() => setToast(null), 3500);
  };

  // Add / Modify item inside cart bag
  const addToCart = (saree: Saree, quantity: number) => {
    const existingIndex = cart.findIndex((item) => item.saree.id === saree.id);
    let updatedCart = [...cart];
    const stockLimit = saree.stock_quantity ?? 1;

    if (existingIndex > -1) {
      // Validate stock
      if (quantity > 0 && updatedCart[existingIndex].quantity + quantity > stockLimit) {
        triggerToast("Out of Stock", `Only ${stockLimit} ${stockLimit === 1 ? 'piece is' : 'pieces are'} available.`);
        return;
      }
      const newQuantity = updatedCart[existingIndex].quantity + quantity;
      if (newQuantity <= 0) {
        updatedCart.splice(existingIndex, 1);
        triggerToast("Removed from showroom bag", saree.name);
      } else {
        updatedCart[existingIndex].quantity = newQuantity;
        if (quantity > 0) {
          triggerToast("Added to showroom bag", `${saree.name} (Qty: ${newQuantity})`);
          setIsCartOpen(true);
        }
      }
    } else if (quantity > 0) {
      if (quantity > stockLimit) {
        triggerToast("Out of Stock", `Only ${stockLimit} ${stockLimit === 1 ? 'piece is' : 'pieces are'} available.`);
        return;
      }
      updatedCart.push({ saree, quantity });
      triggerToast("Added to showroom bag", saree.name);
      setIsCartOpen(true);
    }

    saveCartToStorage(updatedCart);
  };

  // Remove completely from cart
  const removeFromCart = (sareeId: string) => {
    const targetItem = cart.find((item) => item.saree.id === sareeId);
    const updatedCart = cart.filter((item) => item.saree.id !== sareeId);
    saveCartToStorage(updatedCart);
    if (targetItem) {
      triggerToast("Removed from showroom bag", targetItem.saree.name);
    }
  };

  // Clear entirely
  const clearCart = () => {
    saveCartToStorage([]);
  };

  // Toggle favorite target saree inside wishlist
  const toggleFavorite = (saree: Saree) => {
    const isAlreadyFaved = wishlist.some((item) => item.id === saree.id);
    let updatedWishlist = [...wishlist];

    if (isAlreadyFaved) {
      updatedWishlist = updatedWishlist.filter((item) => item.id !== saree.id);
      triggerToast("Removed from curated wishlist", saree.name);
    } else {
      updatedWishlist.push(saree);
      triggerToast("Added to curated wishlist", saree.name);
    }

    saveWishToStorage(updatedWishlist);
  };

  const handleSearchSubmit = (query: string) => {
    setSearchQuery(query);
    setView("shop");
  };

  if (appLoading) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#1C050E] flex flex-col items-center justify-center space-y-8 select-none animate-fade-in overflow-hidden">
        {/* Subtle background shimmer */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(197,168,128,0.08)_0%,transparent_60%)] animate-pulse-slow"></div>

        {/* Glowing Logo */}
        <div className="flex flex-col items-center relative animate-float px-6">
          <div className="relative flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32">
            {/* Circular weaving thread spinners */}
            <div className="absolute inset-0 -m-3 rounded-full border border-brand-gold/10 border-t-brand-gold/40 animate-[spin_3s_linear_infinite]"></div>
            <div className="absolute inset-0 -m-5 rounded-full border border-brand-gold/5 border-b-brand-gold/30 animate-[spin_4s_linear_infinite_reverse]"></div>
            <img
              src="/bzh_emblem_transparent.png"
              alt="Banarasi Zari House"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain relative z-10 drop-shadow-[0_0_24px_rgba(197,168,128,0.22)]"
            />
          </div>

          <h1 className="serif-heading text-2xl sm:text-3xl font-bold text-brand-ivory tracking-wide select-none relative z-10 mt-8 text-center">
            Banarasi <span className="font-serif italic font-bold text-brand-gold">Zari</span> House
          </h1>
          <p className="text-[9px] uppercase tracking-[0.3em] text-brand-gold font-sans font-bold mt-2 animate-fade-in" style={{ animationDelay: '200ms', animationFillMode: 'both' }}>
            Varanasi Heritage Weaves
          </p>
        </div>
        
        {/* Status indicators */}
        <div className="flex flex-col items-center space-y-3 pt-6 animate-fade-in" style={{ animationDelay: '400ms', animationFillMode: 'both' }}>
          <div className="flex space-x-2">
            <span className="w-1.5 h-1.5 bg-brand-gold rounded-full animate-[bounce_1s_infinite]" style={{ animationDelay: '0ms' }}></span>
            <span className="w-1.5 h-1.5 bg-brand-gold rounded-full animate-[bounce_1s_infinite]" style={{ animationDelay: '150ms' }}></span>
            <span className="w-1.5 h-1.5 bg-brand-gold rounded-full animate-[bounce_1s_infinite]" style={{ animationDelay: '300ms' }}></span>
          </div>
          <span className="text-[10px] tracking-widest font-serif text-brand-gold/60 italic">
            Preparing your experience...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FDFBF7] text-[#1C050E] font-sans antialiased min-h-screen flex flex-col justify-between">
      
      {/* 1. Header Navigation elements */}
      {currentView !== "admin-console" && (
        <Navbar
          currentView={currentView}
          setView={setView}
          cart={cart}
          wishlist={wishlist}
          setIsCartOpen={setIsCartOpen}
          setSelectedSareeId={setSelectedSareeId}
          onSearch={handleSearchSubmit}
          setSelectedCategory={setSelectedCategory}
          toggleFavorite={toggleFavorite}
          userSession={userSession}
          setUserSession={setUserSession}
        />
      )}


      {/* 2. Primary Layout Page Router State Switch */}
      <main className="flex-grow">
        {currentView === "home" && (
          <HomeView
            setView={setView}
            setSelectedSareeId={setSelectedSareeId}
            setQuickViewSaree={setQuickViewSaree}
            setSelectedCategory={setSelectedCategory}
            sarees={sarees}
            collections={collections}
          />
        )}

        {currentView === "shop" && (
          <ShopView
            setView={setView}
            setSelectedSareeId={setSelectedSareeId}
            setQuickViewSaree={setQuickViewSaree}
            toggleFavorite={toggleFavorite}
            wishlist={wishlist}
            initialSearchQuery={searchQuery}
            setInitialSearchQuery={setSearchQuery}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            sarees={sarees}
            userSession={userSession}
            setUserSession={setUserSession}
          />
        )}

        {currentView === "collections" && (
          <CollectionsView
            setView={setView}
            setSelectedCategory={setSelectedCategory}
            collections={collections}
          />
        )}

        {currentView === "product-detail" && selectedSareeId && (
          <ProductDetailView
            sareeId={selectedSareeId}
            setView={setView}
            toggleFavorite={toggleFavorite}
            wishlist={wishlist}
            addToCart={addToCart}
            setSelectedCategory={setSelectedCategory}
            setSelectedSareeId={setSelectedSareeId}
            setQuickViewSaree={setQuickViewSaree}
            sarees={sarees}
          />
        )}

        {currentView === "product-detail" && !selectedSareeId && (
          <ErrorView type="404" setView={setView} />
        )}

        {currentView === "about" && (
          <AboutView setView={setView} />
        )}

        {currentView === "artisan-stories" && (
          <ArtisanStoriesView
            setView={setView}
            setSelectedSareeId={setSelectedSareeId}
            setSelectedCategory={setSelectedCategory}
            artisans={artisans}
            sarees={sarees}
          />
        )}

        {currentView === "contact" && (
          <ContactView userSession={userSession} />
        )}

        {currentView === "checkout" && (
          <CheckoutView
            cart={cart}
            clearCart={clearCart}
            setView={setView}
            userSession={userSession}
            sessionReady={sessionReady}
          />
        )}

        {currentView === "wishlist" && (
          <WishlistView
            wishlist={wishlist}
            toggleFavorite={toggleFavorite}
            setQuickViewSaree={setQuickViewSaree}
            setView={setView}
            setSelectedSareeId={setSelectedSareeId}
          />
        )}

        {currentView === "login-register" && (
          <LoginRegisterView
            setView={setView}
            setUserSession={setUserSession}
            userSession={userSession}
            setAppLoading={setAppLoading}
            postLoginRedirect={postLoginRedirect}
            setPostLoginRedirect={setPostLoginRedirect}
          />
        )}

        {currentView === "admin-console" && userSession?.is_admin === true && (
          <AdminConsoleView
            userSession={userSession}
            setUserSession={setUserSession}
            setView={setView}
            refreshCatalog={refreshCatalog}
          />
        )}

        {/* Redirect non-admins who somehow reach admin-console — wait for session */}
        {currentView === "admin-console" && sessionReady && !userSession?.is_admin && (
          <ErrorView type="403" setView={setView} />
        )}

        {currentView === "user-profile" && (
          <UserProfileView 
            userSession={userSession}
            setView={setView}
            setUserSession={setUserSession}
            wishlist={wishlist}
            toggleFavorite={toggleFavorite}
            setQuickViewSaree={setQuickViewSaree}
            setSelectedSareeId={setSelectedSareeId}
            sessionReady={sessionReady}
          />
        )}

        {currentView === "privacy-policy" && (
          <PrivacyPolicyView setView={setView} />
        )}

        {currentView === "terms-of-service" && (
          <TermsOfServiceView setView={setView} />
        )}

        {currentView === "artisan-security-code" && (
          <ArtisanSecurityCodeView setView={setView} />
        )}
      </main>


      {/* 3. Global Footer stories */}
      <Footer setView={setView} />

      {/* 4. Sliding Sidebar Drawer for Shopping Bag */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        addToCart={addToCart}
        removeFromCart={removeFromCart}
        clearCart={clearCart}
        setView={setView}
        userSession={userSession}
        setPostLoginRedirect={setPostLoginRedirect}
        triggerToast={triggerToast}
      />

      {/* 5. Overlay Quick View Modal */}
      <QuickViewModal
        saree={quickViewSaree}
        onClose={() => setQuickViewSaree(null)}
        addToCart={addToCart}
        toggleFavorite={toggleFavorite}
        wishlist={wishlist}
        setView={setView}
        setSelectedSareeId={setSelectedSareeId}
      />

      {/* 6. Premium Toast Floating Notification HUD */}
      {toast && toast.show && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C050E]/95 border border-brand-gold/30 p-4 sm:p-5 text-[#F9F5F0] shadow-2xl flex items-start space-x-3.5 max-w-sm border-l-4 border-l-brand-gold animate-[slide-in-right_0.25s_ease-out]">
          <div className="bg-brand-gold/15 p-1.5 rounded-full border border-brand-gold/20 text-brand-gold flex-shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 overflow-hidden">
            <h4 className="font-serif text-sm font-semibold tracking-wider text-brand-ivory">{toast.message}</h4>
            {toast.subtext && (
              <p className="text-[11px] text-brand-gold truncate leading-tight italic font-serif">
                &ldquo;{toast.subtext}&rdquo;
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
