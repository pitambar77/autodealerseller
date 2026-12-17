import { tx } from '@/i18n';
import { useEffect, useMemo, useRef, useState } from "react";
import { isFeatured } from '../../utils/featured';
import { Link, useNavigate } from "@/lib/router";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Calculator,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSearch,
  Handshake,
  LifeBuoy,
  MessageSquare,
  PhoneCall,
  Search,
  ShieldCheck,
  Tag,
  UserRound,
  Zap,
} from "lucide-react";
import { useStore, isPublic } from "../../store/AppStore";
import { Button, Select, Tabs } from "../../components/ui";
import { VehicleCard } from "../../components/vehicle/VehicleCard";
import { CarArt } from "../../components/vehicle/CarArt";
import { BrandLogo } from "../../components/vehicle/BrandLogo";
import { CountUp, Reveal } from "../../components/interactive/Interactive";
const bannerCar = "/brand/banner-bg-4.jpg";
import { RangeInput } from "../../components/vehicle/EmiWidget";
import {
  BODY_TYPES,
  CITIES,
  CONDITIONS,
  modelsFor,
  makesFor,
} from "../../data/catalog";
import { DEFAULT_CONFIG } from "../../config/site";
import { usePricing } from "../../lib/pricing";
import { DEFAULT_HEADING, hasHeading } from "../../config/heading";
import { HeadingPieces } from "../../components/layout/HeroHeading";
import { PRICE_STEPS } from "../../utils/filters";
import { cn, tzs, num, tzsShort } from "../../utils/format";
import { OfferPriceInline } from "../../components/vehicle/OfferPrice";
import { TrustIndicators, useTrustItems } from "../../components/layout/TrustIndicators";
import {
  TYPE_KEYS,
  VEHICLE_TYPES,
  bodyTitle,
  categoryOf,
  defaultCategory,
  typeFor,
  vehiclePath,
} from "../../data/vehicleTypes";

const featuredImages = {
  v1001: ["/m-swift-2.jpg"], // Maruti Suzuki Swift
  v1005: ["/m-brezza.avif"], // Maruti Suzuki Brezza
  v1006: ["/Tata-Harrier-2.avif"], // Tata Harrier
  v1020: ["/m-ertiga.jpg"], // Maruti Suzuki Ertiga
};

const recentVehicleImages = {
  v1008: ["/volswagen-3.webp"],
  v1002: ["/tata-nexon.jpg"],
  v1003: ["/hoda-ameze.avif"],
  v1022: ["/verna-2.jpg"],
  v1023: ["/BMW-3-series.jpg"],

  v1039: ["/i-20-2.jpeg"],
  v1100: ["/toyota-glanza.webp"],
  v1010: ["/scropio-n.jpg"],

  // Add more vehicle IDs and image paths here
  // v1021: ["/cars/creta.jpg"],
};

const vehicleTypeImages = {
  car: {
    src: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=85",
    alt: "Premium sports car",
  },
  motorcycle: {
    src: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1000&q=85",
    alt: "Motorcycle on the road",
  },
  lorry: {
    src: "https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1000&q=85",
    alt: "Heavy commercial truck",
  },
};

// Banner slides when the admin hasn't set any (Admin → Website content → Home page banner).
const DEFAULT_HERO_SLIDES = [
  { id: "default-1", image: bannerCar, title: "", subtitle: "" },
  { id: "default-2", image: "/brand/defender-home.webp", title: "", subtitle: "" },
];
const heroSlides = [
  {
    image: bannerCar,
    label: "Find Your Car",
  },
  {
    image:
      "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=2000&q=85",
    label: "Explore Premium",
  },
  {
    image:
      "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=2000&q=85",
    label: "Drive Your Dream",
  },
];

/**
 * Home search box. The category buttons are links: one click opens that category's listings page
 * (all vehicles, paid placements first, with its own filters). Below them, a quick search for people who
 * already know what they want, with its own category choice.
 */
function HeroSearch() {
  const nav = useNavigate();
  const { state } = useStore();
  const [type, setType] = useState(defaultCategory());
  const T = typeFor(type);
  const counts = useMemo(() => {
    const c = {};
    for (const v of state.vehicles) if (isPublic(v)) c[categoryOf(v)] = (c[categoryOf(v)] || 0) + 1;
    return c;
  }, [state.vehicles]);
  const [f, setF] = useState({
    make: "",
    model: "",
    maxPrice: "",
    city: "",
    condition: "",
    body: "",
  });
  const set = (k) => (e) =>
    setF((s) => ({
      ...s,
      [k]: e.target.value,
      ...(k === "make" ? { model: "" } : {}),
    }));
  const go = (e) => {
    e.preventDefault();
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    nav(p.toString() ? `${T.path}?${p.toString()}` : T.path);
  };
  const switchType = (k) => {
    setType(k);
    setF((s) => ({ ...s, make: "", model: "", maxPrice: "", body: "" }));
  };
  return (
    <div className="rounded-2xl bg-white p-4 shadow-pop md:p-5">
      {/* Browse: each category opens its listings page directly */}
      <nav aria-label={tx("Browse by category")}>
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-mist-500">{tx("Browse by category")}</p>
        {/* Two columns on phones (every category visible), one scrolling row on larger screens */}
        <ul className="grid grid-cols-2 gap-1.5 sm:-mx-1 sm:flex sm:overflow-x-auto sm:px-1 sm:pb-1">
          {TYPE_KEYS.map((k) => {
            const Ty = VEHICLE_TYPES[k];
            const n = counts[k] || 0;
            return (
              <li key={k} className="min-w-0 sm:shrink-0">
                <Link
                  to={Ty.path}
                  className="group flex h-full items-center gap-2 rounded-xl bg-mist-100 px-3 py-2 text-[13px] font-semibold leading-tight text-ink-700 transition-colors hover:bg-ink-900 hover:text-white focus-visible:bg-ink-900 focus-visible:text-white sm:inline-flex sm:px-3.5 sm:text-[14px]"
                  aria-label={tx("{plural}: {n} listing{v2}", {
                    plural: Ty.plural,
                    n,
                    v2: n === 1 ? "" : "s"
                  })}
                >
                  <Ty.icon className="h-4 w-4 shrink-0" /> <span className="min-w-0 flex-1 sm:flex-none">{tx(Ty.plural)}</span>
                  <span className="shrink-0 rounded-full bg-white px-1.5 py-px text-[11.5px] font-bold text-mist-600 group-hover:bg-white/15 group-hover:text-white group-focus-visible:bg-white/15 group-focus-visible:text-white">
                    {num(n)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Quick search for people who know what they want */}
      <form onSubmit={go} aria-label={tx("Quick search")} className="mt-3 border-t border-mist-100 pt-3">
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-mist-500">{tx("Or search directly")}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            aria-label={tx("Category")}
            value={type}
            onChange={(e) => switchType(e.target.value)}
            options={TYPE_KEYS.map((k) => ({ value: k, label: VEHICLE_TYPES[k].plural }))}
          />
          <Select
            aria-label={tx("Brand")}
            value={f.make}
            onChange={set("make")}
            placeholder={tx("Any brand")}
            options={makesFor(type)}
          />
          <Select
            aria-label={tx("Model")}
            value={f.model}
            onChange={set("model")}
            placeholder={f.make ? tx("Any model") : tx("Model")}
            options={f.make ? modelsFor(f.make, type) : []}
            disabled={!f.make}
          />
          <Select
            aria-label={tx("Budget")}
            value={f.maxPrice}
            onChange={set("maxPrice")}
            placeholder={tx("Any budget")}
            options={T.priceSteps.map((p) => ({
              value: String(p),
              label: tx("Up to {tzsShort}", {
                tzsShort: tzsShort(p)
              }),
            }))}
          />
          <Select
            aria-label={tx("City")}
            value={f.city}
            onChange={set("city")}
            placeholder={tx("All cities")}
            options={CITIES.map((c) => c.name)}
          />
          <Select
            aria-label={tx("Condition")}
            value={f.condition}
            onChange={set("condition")}
            placeholder={tx("New or used")}
            options={CONDITIONS}
          />
          <Select
            aria-label={tx(T.bodyLabel)}
            value={f.body}
            onChange={set("body")}
            placeholder={tx("Any {v0}", {
              v0: T.bodyLabel.toLowerCase()
            })}
            options={T.bodies}
          />
          <Button type="submit" size="lg" icon={Search} className="w-full">{tx("Search ")}{tx(T.nounPlural)}
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {/* Quick links from the chosen category's own types and budgets */}
          {[
            ...T.bodies.slice(0, 2).map((b) => [bodyTitle(b), `${T.path}?body=${encodeURIComponent(b)}`]),
            ...(T.priceSteps[2] ? [[`Under ${tzsShort(T.priceSteps[2])}`, `${T.path}?maxPrice=${T.priceSteps[2]}`]] : []),
          ].map(([t, to]) => (
            <Link
              key={t}
              to={to}
              className="rounded-full bg-mist-100 px-2.5 py-1 text-[12.5px] font-semibold text-ink-700 hover:bg-mist-200"
            >
              {tx(t)}
            </Link>
          ))}
        </div>
      </form>
    </div>
  );
}

/** The filters a popular-category tile opens with (only the ones set). */
const tileQuery = (t) =>
  new URLSearchParams(
    Object.entries({ body: t.body, fuel: t.fuel, minPrice: t.minPrice, maxPrice: t.maxPrice }).filter(([, v]) => v !== "" && v != null),
  ).toString();
const tileMatches = (t, v) =>
  categoryOf(v) === t.category &&
  (!t.body || v.bodyType === t.body) &&
  (!t.fuel || v.fuel === t.fuel) &&
  (t.minPrice == null || v.price >= t.minPrice) &&
  (t.maxPrice == null || v.price <= t.maxPrice);

/** Photo tiles managed in Admin → Website content → Popular categories; each opens a filtered category page. */
function PopularCategories({ live }) {
  const { state } = useStore();
  const s = state.config.popularCategories || DEFAULT_CONFIG.popularCategories;
  const tiles = (s.tiles || []).filter((t) => t.enabled !== false && VEHICLE_TYPES[t.category]);
  if (!tiles.length) return null;
  const cats = [...new Set(tiles.map((t) => t.category))];
  const one = cats.length === 1 ? VEHICLE_TYPES[cats[0]] : null;
  return (
    <section className="container-page py-12" aria-labelledby="popular-cats-title">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 id="popular-cats-title" className="text-2xl font-bold">
          {tx(s.title) || tx("Popular categories")}
        </h2>
        {one && (
          <Link to={one.path} className="hidden text-sm font-semibold text-accent-700 hover:underline sm:block">{tx("All ")}{tx(one.plural.toLowerCase())} →
          </Link>
        )}
      </div>
      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${tiles.length >= 6 ? "lg:grid-cols-6" : tiles.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        {tiles.map((t) => {
          const T = VEHICLE_TYPES[t.category];
          const q = tileQuery(t);
          const count = live.filter((v) => tileMatches(t, v)).length;
          return (
            <Link key={t.id} to={q ? `${T.path}?${q}` : T.path} className="card group overflow-hidden transition-shadow hover:shadow-lift">
              {t.image ? (
                <img src={t.image} alt={tx(t.label)} loading="lazy" className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              ) : (
                <span className="flex aspect-[16/9] w-full items-center justify-center bg-mist-100 text-mist-400">
                  <T.icon className="h-10 w-10" />
                </span>
              )}
              <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                <span className="min-w-0 truncate font-semibold text-ink-900 group-hover:text-accent-700">{tx(t.label)}</span>
                <span className="text-[12.5px] text-mist-500 num">{tx(count)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Popular brands, one tab per vehicle category (only categories with listings). Brands come from the live
 * listings, so a new make appears as soon as someone lists one. Each brand opens that category filtered by it.
 */
function PopularBrands({ live }) {
  const groups = useMemo(() => {
    const out = {};
    for (const v of live) {
      const k = categoryOf(v);
      if (!v.make) continue;
      (out[k] ||= {})[v.make] = (out[k][v.make] || 0) + 1;
    }
    return TYPE_KEYS.filter((k) => out[k]).map((k) => ({
      key: k,
      total: Object.values(out[k]).reduce((a, b) => a + b, 0),
      brands: Object.entries(out[k])
        .map(([make, count]) => ({ make, count }))
        .sort((a, b) => b.count - a.count || a.make.localeCompare(b.make))
        .slice(0, 12),
    }));
  }, [live]);
  const [tab, setTab] = useState(null);
  const current = groups.find((g) => g.key === tab) || groups[0];
  if (!current) return null;
  const T = VEHICLE_TYPES[current.key];
  return (
    <section className="container-page py-12" aria-labelledby="brands-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h2 id="brands-title" className="text-2xl font-bold">{tx("Popular brands")}</h2>
        <Link to={T.path} className="text-sm font-semibold text-accent-700 hover:underline">{tx("All ")}{tx(T.plural.toLowerCase())} →
        </Link>
      </div>
      <Tabs
        className="mb-5"
        value={current.key}
        onChange={setTab}
        tabs={groups.map((g) => ({ value: g.key, label: VEHICLE_TYPES[g.key].plural, count: g.brands.length }))}
      />
      <div role="tabpanel" aria-label={tx("{plural} brands", {
        plural: T.plural
      })} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {current.brands.map((b) => (
          <Link
            key={b.make}
            to={`${T.path}?make=${encodeURIComponent(b.make)}`}
            className="group flex flex-col items-center rounded-xl border border-mist-200 bg-white px-3 pb-3.5 pt-4 text-center transition hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-lift"
          >
            <BrandLogo make={b.make} size="lg" className="transition-transform group-hover:scale-105" />
            <span className="mt-3 w-full truncate font-display text-[15px] font-bold text-ink-900" style={{ fontStretch: "110%" }}>
              {tx(b.make)}
            </span>
            <span className="text-[12.5px] text-mist-500 num">
              {tx("{count} {noun} for sale", { count: b.count, noun: b.count === 1 ? tx(T.noun) : tx(T.nounPlural) })}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** "What can I afford?" — monthly budget slider that reverse-calculates a price and shows matching cars live. */
function AffordabilityBand({ live }) {
  const [emi, setEmi] = useState(550000);
  const [downPct, setDownPct] = useState(20);
  const [months, setMonths] = useState(60);
  const { state } = useStore();
  const ratePct = state.config.defaultInterestRate || 18;
  const rate = ratePct / 1200;
  const loan =
    (emi * ((1 + rate) ** months - 1)) / (rate * (1 + rate) ** months);
  const maxPrice = Math.round(loan / (1 - downPct / 100) / 100000) * 100000;
  const matches = live
    .filter((v) => v.price <= maxPrice)
    .sort((a, b) => b.price - a.price);
  return (
    <section className="container-page -mt-2 py-12">
      <Reveal className="card overflow-hidden">
        <div className="grid lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-5 border-b border-mist-100 p-6 lg:border-b-0 lg:border-r md:p-8">
            <div>
              <p className="eyebrow">{tx("Budget planner")}</p>
              <h2 className="mt-1 text-2xl font-bold">{tx("What can I afford?")}</h2>
              <p className="mt-1 text-sm text-mist-600">{tx("Slide to your comfortable monthly EMI. We'll show cars that fit, live.")}</p>
            </div>
            <RangeInput
              id="aff-emi"
              label={tx("Monthly EMI")}
              value={emi}
              min={150000}
              max={2500000}
              step={50000}
              onChange={setEmi}
              display={`${tzs(emi)}/mo`}
            />
            <RangeInput
              id="aff-down"
              label={tx("Down payment")}
              value={downPct}
              min={0}
              max={50}
              step={5}
              onChange={setDownPct}
              display={`${downPct}%`}
            />
            <div className="flex gap-1.5">
              {[36, 48, 60, 72].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={cn(
                    "flex-1 rounded-lg border py-1.5 text-[13px] font-semibold",
                    months === m
                      ? "border-accent-500 bg-accent-50 text-accent-700"
                      : "border-mist-200 text-mist-600 hover:border-mist-300",
                  )}
                  aria-pressed={months === m}
                >
                  {m / 12}{tx(" yrs")}</button>
              ))}
            </div>
            <div className="rounded-xl bg-ink-950 p-4 text-white">
              <p className="text-[12px] text-ink-300">{tx("You can look at cars up to")}</p>
              <p
                className="font-display text-3xl font-extrabold num"
                style={{ fontStretch: "112%" }}
                aria-live="polite"
              >
                {tzsShort(maxPrice)}
              </p>
              <p className="text-[12px] text-ink-300">{tx("Estimate at ")}{tx(ratePct)}{tx("% p.a. Not a loan offer.")}</p>
            </div>
          </div>
          <div className="p-6 md:p-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <p className="text-sm text-mist-600">
                <span className="font-display text-2xl font-bold text-ink-900 num">
                  {tx(matches.length)}
                </span>{" "}{tx("cars fit this budget")}</p>
              <Link
                to={`/cars?maxPrice=${maxPrice}&sort=price_desc`}
                className="text-sm font-semibold text-accent-700 hover:underline"
              >{tx("See all →")}</Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {matches.slice(0, 3).map((v) => (
                <Link
                  key={v.id}
                  to={`${vehiclePath(v)}`}
                  className="group overflow-hidden rounded-xl border border-mist-200 transition-colors hover:border-accent-300"
                >
                  <CarArt
                    vehicle={v}
                    className="aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="p-3">
                    <p className="truncate text-sm font-semibold text-ink-900">
                      {tx(v.year)} {tx(v.make)} {tx(v.model)}
                    </p>
                    <p className="font-display font-bold text-ink-900 num">
                      <OfferPriceInline v={v} />
                    </p>
                  </div>
                </Link>
              ))}
              {matches.length === 0 && (
                <p className="col-span-3 py-10 text-center text-sm text-mist-500">{tx(
                  "Nothing yet at this budget. Try a longer tenure or a bigger down payment."
                )}</p>
              )}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function Home() {
  const { state, me, role } = useStore();
  const pricing = usePricing();
  // "Sell your car": signed-in sellers go straight to their listing form; everyone else to the Sell page.
  // Address of the cars category (admins can rename it), used by the "Explore" and "See more" links.
  const carPath = typeFor(defaultCategory()).path;
  const sellHref = me && ['seller', 'agent', 'dealer'].includes(role) ? `/${role}/vehicles/new` : '/how-it-works';
  // The banner's "Sell your car" button: text, on/off and where it goes are set in Admin → Website content.
  const sellBtn = { ...DEFAULT_CONFIG.heroSellButton, ...(state.config.heroSellButton || {}) };
  const sellBtnHref = { smart: sellHref, sell: '/how-it-works', register: '/register', link: sellBtn.link }[sellBtn.action] || sellHref;

  // Banner slider: photos (and optional headline/button) managed in Admin → Website content.
  const slides = state.config.heroSlides?.length ? state.config.heroSlides : DEFAULT_HERO_SLIDES;
  const trustItems = useTrustItems(state.config);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const slideCount = slides.length;
  const current = slides[activeSlide % slideCount] || slides[0];
  // Heading: the slide's own (styled or plain) headline, else the standard heading from Admin → Website content.
  const ownHeading = hasHeading(current.heading) ? current.heading : current.title ? [{ text: current.title }] : null;
  const heading = ownHeading || (hasHeading(state.config.heroHeading) ? state.config.heroHeading : DEFAULT_HEADING);
  const go = (dir) => setActiveSlide((c) => (c + dir + slideCount) % slideCount);
  useEffect(() => {
    if (slideCount < 2 || paused) return undefined;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => setActiveSlide((c) => (c + 1) % slideCount), 6000);
    return () => clearInterval(timer);
  }, [slideCount, paused]);

  const live = useMemo(() => state.vehicles.filter(isPublic), [state.vehicles]);
  const featured = live.filter(isFeatured).slice(0, 4);

  const recent = [...live]
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 8);


  const typeCounts = Object.fromEntries(
    TYPE_KEYS.map((k) => [k, live.filter((v) => categoryOf(v) === k).length]),
  );
  const verifiedCount = live.filter(
    (v) => v.verification === "verified",
  ).length;
  return (
    <>
      {/* Hero */}
      {/* <section className="relative overflow-hidden bg-[#13282D]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(55% 60% at 82% 28%, rgba(232,32,28,0.22), transparent 70%), radial-gradient(40% 45% at 8% 100%, rgba(248,208,0,0.10), transparent 70%)",
          }}
        />
        <div className="container-page relative grid gap-8 pb-10 pt-10 md:pt-14 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pb-16">
          <div className="min-w-0">
            <p className="eyebrow !text-accent-400">
              <CountUp value={live.length} /> cars live ·{" "}
              <CountUp value={verifiedCount} /> with verified documents
            </p>
            <h1
              className="mt-3 max-w-xl text-[38px] font-extrabold leading-[1.02] !text-white md:text-[54px]"
              style={{ fontStretch: "118%" }}
            >
              Find the car. Call the seller. Skip the middleman.
            </h1>
            <span
              className="mt-5 block h-1.5 w-24 rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, #F8D000 0 38%, #E8201C 38% 100%)",
              }}
              aria-hidden="true"
            />
            <p className="mt-5 max-w-lg text-[16px] text-ink-200">
              Browse vehicles from private sellers, agents and dealers across Tanzania. Check
              the registration on the government portal, estimate your EMI, and
              talk to the seller directly.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button to={`${carPath}`} size="lg" iconRight={ArrowRight}>
                Browse cars
              </Button>
              <Link
                to="/register"
                className="btn btn-lg border border-white/25 bg-white/5 text-white hover:bg-white/10"
              >
                Sell your car
              </Link>
            </div>
            <div className="mt-6 lg:hidden">
              <HeroSearch />
            </div>
          </div>
          <div className="relative hidden lg:block">
            <img
              src={bannerCar}
              alt="Dark green hatchback parked outdoors"
              className="aspect-[16/10] w-full rounded-2xl object-cover shadow-pop"
            />
            <div className="absolute bottom-6 left-6 flex items-center gap-3 rounded-xl bg-white/95 px-3.5 py-2.5 shadow-pop">
              <BadgeCheck className="h-5 w-5 text-ok-600" />
              <div>
                <p className="text-[13px] font-bold text-ink-900">
                  Duplicate-checked listings
                </p>
                <p className="text-[12px] text-mist-600">
                  Every reg. number & VIN appears once
                </p>
              </div>
            </div>
          </div>
          <div className="hidden lg:col-span-2 lg:block">
            <HeroSearch />
          </div>
        </div>
      </section> */}

      <section
        className="relative isolate overflow-visible lg:mb-48"
        aria-roledescription="carousel"
        aria-label={tx("Featured")}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = touchX.current == null ? 0 : e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {/* Full-width background slides */}
        <div className="absolute inset-0 -z-10 overflow-hidden rounded-b-3xl bg-[#13282D]">
          {slides.map((slide, i) => (
            <img
              key={slide.id || i}
              src={slide.image}
              alt={i === activeSlide % slideCount ? tx(slide.alt) || "" : ""}
              aria-hidden={i !== activeSlide % slideCount}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${i === activeSlide % slideCount ? "opacity-100" : "opacity-0"}`}
            />
          ))}

          {/* Cinematic overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B191D]/70 via-[#13282D]/25 to-[#13282D]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#13282D]/25 via-transparent to-[#13282D]/10" />

          {/* Accent lighting */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 85% 20%, rgba(232,32,28,0.22), transparent 45%), radial-gradient(ellipse at 10% 90%, rgba(248,208,0,0.12), transparent 40%)",
            }}
          />
        </div>

        {/* Hero content */}
        <div className="container-page relative pb-20 pt-8 sm:pb-24 sm:pt-16 lg:pb-40 lg:pt-24">
          <div className="max-w-3xl">
            {/* Live listing indicator */}
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 backdrop-blur-md sm:px-4 sm:py-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>

              <p className="text-[11.5px] font-semibold tracking-wide text-white sm:text-sm">
                <CountUp value={live.length} />{tx(" vehicles live")}<span className="mx-2 text-white/40">•</span>
                <CountUp value={verifiedCount} />{tx(" with verified documents")}</p>
            </div>

            {/* Main heading: the slide's own headline, or the standard one (coloured words and line breaks
                set in Admin → Website content). Same size and weight on every slide. */}
            <h1 key={ownHeading ? current.id : 'standard'} className={`mt-5 max-w-3xl text-[34px] font-extrabold leading-[1.08] tracking-tight text-white sm:mt-7 sm:text-5xl md:text-6xl ${ownHeading ? 'animate-fade-up' : ''}`}>
              <HeadingPieces segments={heading} />
            </h1>

            {/* Accent divider */}
            <div className="mt-5 flex h-1.5 w-28 overflow-hidden rounded-full sm:mt-6">
              <span className="w-[38%] bg-[#F8D000]" />
              <span className="flex-1 bg-[#E8201C]" />
            </div>

            {/* Description */}
            {current.subtitle ? (
              <p key={`${current.id}-sub`} className="mt-5 max-w-xl animate-fade-up text-[15px] leading-7 text-white/85 sm:mt-6 sm:text-lg sm:leading-8">{tx(current.subtitle)}</p>
            ) : (
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-white/80 sm:mt-6 sm:text-lg sm:leading-8">{tx(
              "Discover cars, motorcycles, buses, trucks and machinery from private sellers, agents and trusted dealers."
            )}<span className="hidden sm:inline">
                {" "}{tx(
                "Check registration details, estimate your EMI and connect directly with the seller. No middleman."
              )}</span>
            </p>
            )}

            {/* CTA buttons: side by side on phones too, so "Sell your car" is always visible */}
            <div className={`mt-7 grid gap-3 sm:mt-8 sm:flex sm:flex-wrap sm:items-center ${sellBtn.enabled ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {current.ctaLabel && current.ctaLink ? (
                current.ctaLink.startsWith("/") ? (
                  <Button to={current.ctaLink} size="lg" iconRight={ArrowRight} className="px-4 sm:px-6">
                    {tx(current.ctaLabel)}
                  </Button>
                ) : (
                  <a href={current.ctaLink} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-primary px-4 sm:px-6">
                    {tx(current.ctaLabel)} <ArrowRight className="h-[18px] w-[18px]" />
                  </a>
                )
              ) : (
              <Button to={`${carPath}`} size="lg" iconRight={ArrowRight} className="px-4 sm:px-6">{tx("Explore cars")}</Button>
              )}

              {sellBtn.enabled &&
                (/^https:\/\//.test(sellBtnHref) ? (
                  <a href={sellBtnHref} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-sun px-4 capitalize tracking-wide shadow-[0_10px_28px_-10px_rgba(248,208,0,0.75)] sm:px-6">
                    <Tag className="h-[18px] w-[18px] max-[399px]:hidden" /> {tx(sellBtn.label)}
                  </a>
                ) : (
                  <Link to={sellBtnHref || sellHref} className="btn btn-lg btn-sun px-4 capitalize tracking-wide shadow-[0_10px_28px_-10px_rgba(248,208,0,0.75)] sm:px-6">
                    <Tag className="h-[18px] w-[18px] max-[399px]:hidden" /> {tx(sellBtn.label)}
                  </Link>
                ))}
            </div>

            {/* Trust indicators (Admin → Website content → Trust indicators) */}
            <TrustIndicators items={trustItems} className="mt-6 sm:mt-8" />
          </div>

        </div>

        {/* Slide controls */}
        {slideCount > 1 && (
          <div className="absolute bottom-16 right-4 z-20 flex items-center gap-2 sm:bottom-20 sm:right-8 lg:bottom-28">
            <button type="button" onClick={() => go(-1)} aria-label={tx("Previous slide")} className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/25 sm:flex">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-2 backdrop-blur-md">
              {slides.map((slide, i) => (
                <button
                  key={slide.id || i}
                  type="button"
                  onClick={() => setActiveSlide(i)}
                  aria-label={tx("Show slide {v0} of {slideCount}", {
                    v0: i + 1,
                    slideCount
                  })}
                  aria-current={i === activeSlide % slideCount}
                  className={`h-2 rounded-full transition-all ${i === activeSlide % slideCount ? "w-6 bg-[#F8D000]" : "w-2 bg-white/60 hover:bg-white"}`}
                />
              ))}
            </div>
            <button type="button" onClick={() => go(1)} aria-label={tx("Next slide")} className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/25 sm:flex">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Desktop search overlapping the banner */}
        <div className="container-page absolute inset-x-0 bottom-0 z-10 hidden translate-y-2/3 lg:block">
          <HeroSearch />
        </div>
      </section>

      {/* Phone and tablet search: below the banner (overlapping its edge), so it never covers the buttons */}
      <div className="container-page relative z-10 -mt-12 mb-10 sm:-mt-14 lg:hidden">
        <HeroSearch />
      </div>

      {/* Background image slider + hero content */}
      {/* <section className="relative isolate mb-28 overflow-visible">

  <div className="absolute inset-0 -z-10 overflow-hidden rounded-b-3xl bg-[#13282D]">
    {heroSlides.map((slide, index) => (
      <img
        key={slide.label}
        src={slide.image}
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
          activeSlide === index ? "opacity-100" : "opacity-0"
        }`}
      />
    ))}

    <div className="absolute inset-0 bg-gradient-to-r from-[#0B191D]/90 via-[#13282D]/65 to-[#13282D]/30" />
    <div className="absolute inset-0 bg-gradient-to-t from-[#13282D]/80 via-transparent to-[#13282D]/20" />
  </div>

  <div className="container-page relative pb-32 pt-14 sm:pb-36 sm:pt-20 lg:pb-40 lg:pt-24">
    <div className="max-w-3xl">
      <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 backdrop-blur-md">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        <p className="text-xs font-semibold text-white sm:text-sm">
          <CountUp value={live.length} /> cars live
          <span className="mx-2 text-white/50">•</span>
          <CountUp value={verifiedCount} /> with verified documents
        </p>
      </div>

      <h1 className="mt-7 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl">
        Your next car.
        <br />
        <span className="text-[#F8D000]">Your deal.</span>{" "}
        Your way.
      </h1>

      <div className="mt-6 flex h-1.5 w-28 overflow-hidden rounded-full">
        <span className="w-[38%] bg-[#F8D000]" />
        <span className="flex-1 bg-[#E8201C]" />
      </div>

      <p className="mt-6 max-w-xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">
        Discover vehicles from trusted private sellers, agents and dealers across Tanzania.
        Check registration details, estimate your EMI and connect directly
        with the seller. No middleman. Just smarter car buying.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button to={`${carPath}`} size="lg" iconRight={ArrowRight}>
          Explore cars
        </Button>

        <Link
          to="/register"
          className="btn btn-lg border border-white/30 bg-white/10 text-white backdrop-blur-md hover:bg-white/20"
        >
          Sell your car
        </Link>
      </div>

      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/85">
        <span className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 text-[#F8D000]" />
          Direct seller contact
        </span>
        <span className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 text-[#F8D000]" />
          Verified documents
        </span>
        <span className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 text-[#F8D000]" />
          No middleman
        </span>
      </div>
    </div>


    <div className="absolute inset-x-0 bottom-0 px-4 translate-y-1/2 lg:hidden">
      <HeroSearch />
    </div>
  </div>


  <div className="absolute right-4 top-5 z-20 flex items-center gap-2 sm:right-8 sm:top-8">
    <button
      type="button"
      onClick={() =>
        setActiveSlide(
          (current) =>
            (current - 1 + heroSlides.length) % heroSlides.length
        )
      }
      aria-label="Previous slide"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xl text-white backdrop-blur-xl transition hover:bg-white/25"
    >
      &#8592;
    </button>

    <div className="flex max-w-[65vw] items-center gap-1 overflow-x-auto rounded-full border border-white/20 bg-white/10 p-1.5 shadow-xl backdrop-blur-xl">
      {heroSlides.map((slide, index) => (
        <button
          key={slide.label}
          type="button"
          onClick={() => setActiveSlide(index)}
          aria-label={`Show ${slide.label}`}
          aria-pressed={activeSlide === index}
          className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-all duration-300 sm:px-4 sm:text-sm ${
            activeSlide === index
              ? "bg-white text-[#13282D] shadow-md"
              : "text-white hover:bg-white/15"
          }`}
        >
          {slide.label}
        </button>
      ))}
    </div>

    <button
      type="button"
      onClick={() =>
        setActiveSlide(
          (current) => (current + 1) % heroSlides.length
        )
      }
      aria-label="Next slide"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xl text-white backdrop-blur-xl transition hover:bg-white/25"
    >
      &#8594;
    </button>
  </div>

  <div className="container-page absolute inset-x-0 bottom-0 z-10 hidden translate-y-1/2 lg:block">
    <HeroSearch />
  </div>
</section> */}

      {/* <AffordabilityBand live={live} /> */}
      {/* Vehicle types */}
      <section className="container-page pt-4 md:pt-12" aria-labelledby="types-title">
        <div className="mb-5">
          <p className="eyebrow">{tx("Buy & sell")}</p>
          <h2 id="types-title" className="mt-1 text-2xl font-bold">{tx("Every kind of vehicle, one marketplace")}</h2>
        </div>
        {/* <div className="grid gap-4 md:grid-cols-3">
          {TYPE_KEYS.map((k) => {
            const Ty = VEHICLE_TYPES[k];
            const sample = { category: k, bodyType: { car: "SUV", motorcycle: "Sport", lorry: "Tipper" }[k], colorHex: { car: "#2E5744", motorcycle: "#A8262E", lorry: "#2C5AA3" }[k] };
            return (
              <Link key={k} to={Ty.path} className="card group overflow-hidden transition-shadow hover:shadow-lift">
                <CarArt vehicle={sample} className="aspect-[16/8] w-full transition-transform duration-500 group-hover:scale-[1.04]" />
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-display text-lg font-bold text-ink-900 group-hover:text-accent-700">
                      <Ty.icon className="h-5 w-5" /> {Ty.plural}
                    </p>
                    <p className="mt-0.5 text-[13.5px] text-mist-600">{Ty.tagline}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-mist-100 px-2.5 py-1 text-[12.5px] font-semibold text-ink-800 num">{typeCounts[k]} for sale</span>
                </div>
                <div className="flex flex-wrap gap-1.5 border-t border-mist-100 px-4 py-3">
                  {Ty.bodies.slice(0, 4).map((b) => (
                    <span key={b} className="rounded-md bg-mist-100 px-2 py-0.5 text-[12px] font-semibold text-mist-700">
                      {b}
                    </span>
                  ))}
                </div>
              </Link>
            );
          })}
        </div> */}

        <div className="grid gap-4 md:grid-cols-3">
          {TYPE_KEYS.map((k) => {
            const Ty = VEHICLE_TYPES[k];
            // Tile picture: the image uploaded in Admin → Categories, a stock photo, or the category's illustration.
            const image = Ty.image ? { src: Ty.image, alt: Ty.plural } : vehicleTypeImages[k];

            return (
              <Link
                key={k}
                to={Ty.path}
                className="card group overflow-hidden transition-shadow hover:shadow-lift"
              >
                {/* Real vehicle image */}
                <div className="aspect-[16/8] w-full overflow-hidden bg-mist-100">
                  {image ? (
                    <img
                      src={image.src}
                      alt={tx(image.alt)}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <CarArt
                      vehicle={{ category: k, bodyType: Ty.bodies[0], colorHex: ["#2E5744", "#A8262E", "#2C5AA3", "#C2412D", "#E2A21A", "#2F7D3A"][TYPE_KEYS.indexOf(k) % 6] }}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                </div>

                {/* Vehicle information */}
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-display text-lg font-bold text-ink-900 group-hover:text-accent-700">
                      <Ty.icon className="h-5 w-5" />
                      {tx(Ty.plural)}
                    </p>

                    <p className="mt-0.5 text-[13.5px] text-mist-600">
                      {tx(Ty.tagline)}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full bg-mist-100 px-2.5 py-1 text-[12.5px] font-semibold text-ink-800 num">
                    {tx("{n} for sale", { n: typeCounts[k] })}</span>
                </div>

                {/* Vehicle body types */}
                <div className="flex flex-wrap gap-1.5 border-t border-mist-100 px-4 py-3">
                  {Ty.bodies.slice(0, 4).map((b) => (
                    <span
                      key={b}
                      className="rounded-md bg-mist-100 px-2 py-0.5 text-[12px] font-semibold text-mist-700"
                    >
                      {tx(b)}
                    </span>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      {/* Popular categories (Admin → Website content → Popular categories) */}
      <PopularCategories live={live} />
      {/* Featured */}
      <section className="bg-white py-12">
        <div className="container-page">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{tx("Featured")}</p>
              <h2 className="mt-1 text-2xl font-bold">{tx("Hand-picked this week")}</h2>
            </div>
            <Link
              to={`${carPath}?sort=relevance`}
              className="text-sm font-semibold text-accent-700 hover:underline"
            >{tx("See more →")}</Link>
          </div>
          {/* <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((v, i) => (
              <Reveal key={v.id} delay={i * 80}>
                <VehicleCard vehicle={v} />
              </Reveal>
            ))}
          </div> */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((v, i) => {
              const vehicleWithPhoto = {
                ...v,
                photos: featuredImages[v.id] || v.photos,
              };

              return (
                <Reveal key={v.id} delay={i * 80}>
                  <VehicleCard vehicle={vehicleWithPhoto} />
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      {/* Brands, per vehicle category */}
      <PopularBrands live={live} />
      {/* Recently added */}
      <section className="bg-white py-12">
        <div className="container-page">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{tx("Just listed")}</p>
              <h2 className="mt-1 text-2xl font-bold">{tx("Recently added")}</h2>
            </div>
            <Link
              to={`${carPath}?sort=newest`}
              className="text-sm font-semibold text-accent-700 hover:underline"
            >{tx("Newest first →")}</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((v, i) => (
              <Reveal key={v.id} delay={(i % 4) * 80}>
                {/* <VehicleCard vehicle={v} /> */}
                <VehicleCard
                  vehicle={{
                    ...v,
                    photos: recentVehicleImages[v.id] || v.photos,
                  }}
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      {/* How it works */}
      <section className="container-page py-14">
        <div className="max-w-2xl">
          <p className="eyebrow">{tx("How AutoDealer works")}</p>
          <h2 className="mt-1 text-[28px] font-bold">{tx("Buying a car in four steps")}</h2>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            [
              Search,
              "Search & shortlist",
              "Filter by budget, fuel, kilometres and city. Save cars and compare up to three side by side.",
            ],
            [
              FileSearch,
              "Check the paperwork",
              "Check the registration number with the Tanzania Revenue Authority (TRA) to confirm the owner and registration status.",
            ],
            [
              Calculator,
              "Estimate your EMI",
              "Plan your down payment and tenure. Ask for loan help if you need it.",
            ],
            [
              PhoneCall,
              "Contact the seller",
              "Call, message or send an enquiry. You pay the seller directly — no platform fee for buyers.",
            ],
          ].map(([Icon, t, d], i) => (
            <li key={t} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-900 text-white">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="font-mono text-[12px] text-mist-400">{tx("Step ")}{i + 1}
                </span>
              </div>
              <h3 className="mt-4 text-[16px] font-bold">{tx(t)}</h3>
              <p className="mt-1.5 text-sm text-mist-600">{tx(d)}</p>
            </li>
          ))}
        </ol>
      </section>
      {/* Benefits */}
      <section className="bg-white py-14">
        <div className="container-page grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-mist-200 p-6 md:p-8">
            <UserRound className="h-7 w-7 text-accent-600" />
            <h2 className="mt-4 text-[22px] font-bold">{tx("For buyers")}</h2>
            <ul className="mt-4 space-y-3 text-[15px] text-mist-700">
              {[
                "Free to browse, save and compare — no sign-up needed",
                "Talk to the seller directly; no commission on the price",
                "Clear badges: live is not the same as document-verified",
                "Every registration number and VIN appears in only one listing",
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-ok-600" />
                  {tx(t)}
                </li>
              ))}
            </ul>
            <Button to={`${carPath}`} className="mt-6" iconRight={ArrowRight}>{tx("Start browsing")}</Button>
          </div>
          <div className="rounded-2xl bg-ink-950 p-6 text-white md:p-8">
            <Zap className="h-7 w-7 text-accent-300" />
            <h2 className="mt-4 text-[22px] font-bold text-white">{tx("For sellers")}</h2>
            <ul className="mt-4 space-y-3 text-[15px] text-ink-200">
              {[
                "Listing goes live the moment payment succeeds — no waiting for approval",
                "Phone sign-in with OTP, no passwords to remember",
                "Lead inbox with enquiry status tracking",
                "Agents track handovers; dealers manage stock in bulk",
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-300" />
                  {tx(t)}
                </li>
              ))}
            </ul>
            <Button to="/register" className="mt-6" iconRight={ArrowRight}>{tx("List your car")}</Button>
          </div>
        </div>
      </section>
      {/* Registration CTAs */}
      <section className="container-page py-14">
        <h2 className="text-[28px] font-bold">{tx("Choose how you sell")}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            [
              Car,
              "Private seller",
              "Selling your own car? One active listing per account, with your ID verified.",
              "/register/seller",
              "Sell my car",
            ],
            [
              Handshake,
              "Agent",
              "List cars on behalf of owners with their authorisation and track each handover.",
              "/register/agent",
              "Join as agent",
            ],
            [
              Building2,
              "Dealer",
              "Showrooms and used-car dealers with a business registration. List as many cars as you stock.",
              "/register/dealer",
              "Register as dealer",
            ],
          ].map(([Icon, t, d, to, cta]) => (
            <div key={t} className="card flex flex-col p-6">
              <Icon className="h-7 w-7 text-ink-900" />
              <h3 className="mt-4 text-lg font-bold">{tx(t)}</h3>
              <p className="mt-1.5 flex-1 text-sm text-mist-600">{tx(d)}</p>
              <Button to={to} variant="secondary" className="mt-5 w-full">
                {tx(cta)}
              </Button>
            </div>
          ))}
        </div>
      </section>
      {/* Plans + support */}
      <section className="bg-white py-14">
        <div className="container-page grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow">{tx("Listing plans")}</p>
            <h2 className="mt-1 text-[26px] font-bold">{tx("Pay once per listing. No commission.")}</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {["seller", "agent", "dealer"].map((role) => {
                // Each seller type's first package on sale (Admin → Configuration → Packages & prices)
                const p = pricing.active(role)[0];
                if (!p) return null;
                return (
                  <div
                    key={role}
                    className="rounded-xl border border-mist-200 p-4"
                  >
                    <p className="text-[13px] font-semibold text-mist-600">
                      {tx(p.name)}
                    </p>
                    <p
                      className="mt-1 font-display text-2xl font-bold num"
                      style={{ fontStretch: "110%" }}
                    >
                      {tzs(p.price)}
                    </p>
                    <p className="text-[12px] text-mist-500">{tx("+ VAT ·")}{" "}
                      {p.vehicles > 1 ? tx("{vehicles} cars", {
                        vehicles: p.vehicles
                      }) : tx("per car")} ·{" "}
                      {tx(p.validityDays)}{tx(" days")}</p>
                  </div>
                );
              })}
            </div>
            <Link
              to="/how-it-works#plans"
              className="mt-4 inline-block text-sm font-semibold text-accent-700 hover:underline"
            >{tx("Compare all plans →")}</Link>
          </div>
          <div className="rounded-2xl bg-mist-50 p-6">
            <LifeBuoy className="h-7 w-7 text-accent-600" />
            <h2 className="mt-3 text-xl font-bold">{tx("Need help?")}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to="/support"
                  className="flex items-center gap-2 font-semibold text-ink-800 hover:text-accent-700"
                >
                  <MessageSquare className="h-4 w-4" />{tx(" Contact support & FAQs")}</Link>
              </li>
              <li>
                <Link
                  to="/verify-vehicle"
                  className="flex items-center gap-2 font-semibold text-ink-800 hover:text-accent-700"
                >
                  <FileSearch className="h-4 w-4" />{tx(" How to verify a vehicle")}</Link>
              </li>
              <li>
                <Link
                  to="/loan-calculator"
                  className="flex items-center gap-2 font-semibold text-ink-800 hover:text-accent-700"
                >
                  <CreditCard className="h-4 w-4" />{tx(" Loan & EMI calculator")}</Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
