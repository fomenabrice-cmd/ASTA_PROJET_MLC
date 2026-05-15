import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/src/components/ui/Button';
import { Building2, ArrowRight, CheckCircle2, Star, Users, GraduationCap, ShieldCheck, Zap, Globe, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

import { ConnectivityBadge } from '@/src/components/ui/ConnectivityBadge';
import { LanguageSwitcher } from '@/src/components/ui/LanguageSwitcher';
import { AboutView } from './AboutView';
import { ContactView } from './ContactView';
import { LegalView } from './LegalView';

interface Slide {
  id: string;
  title: string;
  description: string;
  image: string;
  category: string;
}

const getSlides = (t: any): Slide[] => [
  {
    id: 'arch',
    title: t('landing.hero.courses'),
    category: t('common.categories.architecture'),
    description: t('landing.hero.courses_desc'),
    image: "/images/carousel/carousel_1_architecture_1777532734682.png"
  },
  {
    id: 'design',
    title: t('landing.hero.design'),
    category: t('common.categories.design'),
    description: t('landing.hero.design_desc'),
    image: "/images/carousel/carousel_2_design_1777532752795.png"
  },
  {
    id: 'cyber',
    title: t('landing.hero.cyber'),
    category: t('common.categories.it'),
    description: t('landing.hero.cyber_desc'),
    image: "/images/carousel/carousel_3_cybersecurity_1_1777532770617.png"
  },
  {
    id: 'sec',
    title: t('landing.hero.management'),
    category: t('common.categories.management'),
    description: t('landing.hero.management_desc'),
    image: "/images/carousel/carousel_4_secretary_1777532790589.png"
  },
  {
    id: 'civil',
    title: t('landing.hero.civil'),
    category: t('common.categories.engineering'),
    description: t('landing.hero.civil_desc'),
    image: "/images/carousel/carousel_5_civil_engineering_1777532810139.png"
  },
  {
    id: 'calc',
    title: t('landing.hero.structure'),
    category: t('common.categories.engineering'),
    description: t('landing.hero.structure_desc'),
    image: "/images/carousel/carousel_6_structural_calc_1777532826740.png"
  },
  {
    id: 'ai',
    title: t('landing.hero.ai'),
    category: t('common.categories.technology'),
    description: t('landing.hero.ai_desc'),
    image: "/images/carousel/carousel_7_ai_1777532865414.png"
  },
  {
    id: 'web',
    title: t('landing.hero.web'),
    category: t('common.categories.it'),
    description: t('landing.hero.web_desc'),
    image: "/images/carousel/carousel_8_web_dev_1777532881349.png"
  },
  {
    id: 'bim',
    title: t('landing.hero.bim'),
    category: t('common.categories.architecture'),
    description: t('landing.hero.bim_desc'),
    image: "/images/carousel/carousel_9_bim_1777532898398.png"
  },
  {
    id: 'domo',
    title: t('landing.hero.domotics'),
    category: t('common.categories.technology'),
    description: t('landing.hero.domotics_desc'),
    image: "/images/carousel/carousel_10_domotics_1777532917294.png"
  },
  {
    id: 'nrj',
    title: t('landing.hero.energy'),
    category: t('common.categories.environment'),
    description: t('landing.hero.energy_desc'),
    image: "/images/carousel/carousel_11_renewable_energy_1777532941456.png"
  },
  {
    id: 'maint',
    title: t('landing.hero.maintenance'),
    category: t('common.categories.industry'),
    description: t('landing.hero.maintenance_desc'),
    image: "/images/carousel/carousel_12_industrial_maintenance_1777532959298.png"
  },
  {
    id: 'mkt',
    title: t('landing.hero.mkt', { defaultValue: 'Marketing Digital' }),
    category: t('common.categories.marketing'),
    description: t('landing.hero.mkt_desc'),
    image: "/images/carousel/carousel_13_digital_marketing_1777532979839.png"
  },
  {
    id: 'compta',
    title: t('landing.hero.accounting', { defaultValue: 'Comptabilité & Finance' }),
    category: t('common.categories.finance'),
    description: t('landing.hero.accounting_desc'),
    image: "/images/carousel/carousel_14_accounting_1777532995078.png"
  },
  {
    id: 'net',
    title: t('landing.hero.networks', { defaultValue: 'Réseaux & Télécoms' }),
    category: t('common.categories.it'),
    description: t('landing.hero.networks_desc'),
    image: "/images/carousel/carousel_15_networks_1777533011379.png"
  },
  {
    id: 'inter',
    title: t('landing.hero.interior', { defaultValue: "Design d'Intérieur" }),
    category: t('common.categories.design'),
    description: t('landing.hero.interior_desc'),
    image: "/images/carousel/carousel_16_interior_design_1777533030818.png"
  },
  {
    id: 'urba',
    title: t('landing.hero.urbanism', { defaultValue: 'Urbanisme & Aménagement' }),
    category: t('common.categories.architecture'),
    description: t('landing.hero.urbanism_desc'),
    image: "/images/carousel/carousel_17_urbanism_1777533051127.png"
  }
];

const getFixedFinalSlide = (t: any) => ({
  id: 'cta',
  title: t('landing.hero.cta_title'),
  category: t('common.app_name'),
  description: t('landing.hero.cta_desc'),
  image: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?q=80&w=2071&auto=format&fit=crop"
});

interface LandingViewProps {
  onStartAuth: () => void;
  onStartRegistration: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onStartAuth, onStartRegistration }) => {
  const { t } = useTranslation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [publicView, setPublicView] = useState<'landing' | 'about' | 'contact' | 'legal'>('landing');
  
  // Randomly pick 3 unique slides from getSlides(t)
  const selectedSlides = useMemo(() => {
    const slides = getSlides(t);
    const shuffled = [...slides].sort(() => 0.5 - Math.random());
    return [...shuffled.slice(0, 3), getFixedFinalSlide(t)];
  }, [t]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % 4);
    }, 8000); // Increased to 8s for better readability
    return () => clearInterval(timer);
  }, [currentSlide]); // Re-run when currentSlide changes to reset timer

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Header / Navbar */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/20 bg-white/70 backdrop-blur-xl transition-all overflow-x-auto custom-scrollbar">
        <div className="flex min-w-max items-center justify-between px-6 py-4 md:px-12 lg:mx-auto lg:max-w-7xl">
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex h-[80px] w-[80px] items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg shadow-blue-900/20 md:h-[100px] md:w-[100px]">
              <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-900">
              {t('common.app_name_parts.asta')} <span className="text-blue-600">{t('common.app_name_parts.academy')}</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-6 ml-8">
            <LanguageSwitcher />
            <ConnectivityBadge />
            <div className="flex items-center gap-4 border-l border-slate-200 pl-6">
              <button 
                onClick={onStartAuth}
                className="text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                {t('landing.nav.login')}
              </button>
              <Button 
                onClick={onStartRegistration}
                className="rounded-full bg-blue-600 px-6 font-black uppercase tracking-widest text-white shadow-xl shadow-blue-900/20 hover:bg-blue-700 whitespace-nowrap"
              >
                {t('landing.nav.register')}
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {publicView === 'about' && <AboutView onBack={() => setPublicView('landing')} />}
      {publicView === 'contact' && <ContactView onBack={() => setPublicView('landing')} />}
      {publicView === 'legal' && <LegalView onBack={() => setPublicView('landing')} />}

      {publicView === 'landing' && (
        <>
          {/* Hero Carousel Section */}
      <section className="relative h-[85vh] w-full overflow-hidden pt-20 md:h-[90vh]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              const swipe = info.offset.x;
              const swipeThreshold = 50;
              if (swipe < -swipeThreshold) {
                // Swipe left -> Next
                setCurrentSlide((prev) => (prev + 1) % 4);
              } else if (swipe > swipeThreshold) {
                // Swipe right -> Prev
                setCurrentSlide((prev) => (prev - 1 + 4) % 4);
              }
            }}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
          >
            {/* Background Image with Overlay */}
            <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-[10000ms] scale-110"
              style={{ 
                backgroundImage: `url('${selectedSlides[currentSlide].image}')`,
                transform: `scale(${1.1 - (currentSlide * 0.01)})`
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-transparent" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.2),transparent_50%)]" />

            {/* Content */}
            <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-6 md:px-12">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="max-w-2xl space-y-6"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-black uppercase tracking-[0.2em] text-blue-400 backdrop-blur-md">
                  <Sparkles size={14} className="animate-pulse" />
                  {selectedSlides[currentSlide].category}
                </div>
                
                <h1 className="text-5xl font-black leading-tight text-white sm:text-6xl lg:text-7xl">
                  {selectedSlides[currentSlide].title.split(' ').map((word, i) => (
                    <span key={i} className={i % 3 === 2 ? "text-blue-500" : ""}>
                      {word}{' '}
                    </span>
                  ))}
                </h1>
                
                <p className="text-lg font-medium leading-relaxed text-slate-300 sm:text-xl">
                  {selectedSlides[currentSlide].description}
                </p>

                <div className="flex flex-wrap gap-4 pt-4">
                  {currentSlide === 3 ? (
                    <Button 
                      onClick={onStartRegistration}
                      className="group relative h-16 overflow-hidden rounded-2xl bg-blue-600 px-10 text-lg font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 hover:shadow-2xl hover:shadow-blue-500/40"
                    >
                      <span className="relative z-10 flex items-center gap-3">
                        {t('landing.hero.cta_start')}
                        <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
                      </span>
                    </Button>
                  ) : (
                    <Button 
                      onClick={onStartRegistration}
                      className="h-16 rounded-2xl bg-white px-10 text-lg font-black uppercase tracking-widest text-slate-900 transition-all hover:bg-slate-100 hover:shadow-2xl hover:shadow-white/20"
                    >
                      {t('landing.hero.learn_more')}
                    </Button>
                  )}
                </div>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Carousel Navigation Arrows */}
        <div className="absolute inset-y-0 left-4 z-20 flex items-center md:left-8">
          <button
            onClick={() => setCurrentSlide((prev) => (prev - 1 + 4) % 4)}
            className="group flex h-12 w-12 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md transition-all hover:bg-blue-600 md:h-14 md:w-14"
          >
            <ChevronLeft size={28} className="transition-transform group-hover:-translate-x-0.5" />
          </button>
        </div>
        <div className="absolute inset-y-0 right-4 z-20 flex items-center md:right-8">
          <button
            onClick={() => setCurrentSlide((prev) => (prev + 1) % 4)}
            className="group flex h-12 w-12 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md transition-all hover:bg-blue-600 md:h-14 md:w-14"
          >
            <ChevronRight size={28} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Carousel Indicators */}
        <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 gap-3 md:left-12 md:translate-x-0">
          {[0, 1, 2, 3].map((idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              className={`h-1.5 transition-all duration-500 rounded-full ${
                currentSlide === idx ? 'w-12 bg-blue-500' : 'w-4 bg-white/30 hover:bg-white/50'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Bento Grid Features Section */}
      <section className="mx-auto max-w-7xl px-6 py-24 md:px-12">
        <div className="mb-16 text-center">
          <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl md:text-5xl">
            {t('landing.features.main_title')}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg font-medium text-slate-600">
            {t('landing.features.main_subtitle')}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 md:grid-rows-2">
          {/* Feature 1: Big Card */}
          <div className="group relative overflow-hidden rounded-[2.5rem] bg-slate-900 p-8 text-white md:col-span-2">
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl transition-transform group-hover:scale-150" />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div>
                <div className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 shadow-xl shadow-blue-900/50">
                  <GraduationCap size={32} />
                </div>
                <h3 className="text-3xl font-black">{t('landing.features.pedagogy.title')}</h3>
                <p className="mt-4 text-lg text-slate-400">
                  {t('landing.features.pedagogy.desc')}
                </p>
              </div>
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {[
                  t('landing.features.pedagogy.item1'),
                  t('landing.features.pedagogy.item2'),
                  t('landing.features.pedagogy.item3'),
                  t('landing.features.pedagogy.item4')
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm font-bold text-slate-300">
                    <CheckCircle2 size={18} className="text-blue-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Feature 2: Small Card */}
          <div className="group relative overflow-hidden rounded-[2.5rem] bg-blue-600 p-8 text-white">
            <div className="relative z-10 space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-2xl font-black">{t('landing.features.admissions.title')}</h3>
              <p className="text-blue-100 font-medium">
                {t('landing.features.admissions.desc')}
              </p>
            </div>
            <div className="absolute -bottom-8 -right-8 opacity-20 transition-transform group-hover:scale-110">
              <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-[160px] w-[160px] object-cover" />
            </div>
          </div>

          {/* Feature 3: Small Card */}
          <div className="group relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white p-8">
            <div className="relative z-10 space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Globe size={24} />
              </div>
              <h3 className="text-2xl font-black text-slate-900">{t('landing.features.network.title')}</h3>
              <p className="text-slate-600 font-medium">
                {t('landing.features.network.desc')}
              </p>
            </div>
          </div>

          {/* Feature 4: Big Card */}
          <div className="group relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white p-8 md:col-span-2">
            <div className="relative z-10 flex h-full flex-col justify-between md:flex-row md:items-center">
              <div className="max-w-md space-y-4">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Star size={24} />
                </div>
                <h3 className="text-2xl font-black text-slate-900">{t('landing.features.evaluation.title')}</h3>
                <p className="text-slate-600 font-medium">
                  {t('landing.features.evaluation.desc')}
                </p>
              </div>
              <div className="mt-8 flex gap-4 md:mt-0">
                <div className="flex flex-col items-center gap-2 rounded-3xl bg-slate-50 p-6 text-center shadow-sm">
                  <span className="text-3xl font-black text-blue-600">95%</span>
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('landing.features.stats.insertion')}</span>
                </div>
                <div className="flex flex-col items-center gap-2 rounded-3xl bg-slate-50 p-6 text-center shadow-sm">
                  <span className="text-3xl font-black text-blue-600">1000+</span>
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('landing.features.stats.students')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      </>
      )}

      {/* Simple Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 px-6 md:px-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
          <div className="flex items-center gap-3">
            <div className="flex h-[100px] w-[100px] items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg">
              <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-900">
              {t('common.app_name_parts.asta')} <span className="text-blue-600">{t('common.app_name_parts.academy')}</span>
            </span>
          </div>
          
          <div className="flex gap-8 text-sm font-bold text-slate-500">
            <button onClick={() => setPublicView('landing')} className="hover:text-blue-600 transition-colors">{t('landing.footer.formations')}</button>
            <button onClick={() => { window.scrollTo(0, 0); setPublicView('about'); }} className="hover:text-blue-600 transition-colors">{t('landing.footer.about')}</button>
            <button onClick={() => { window.scrollTo(0, 0); setPublicView('contact'); }} className="hover:text-blue-600 transition-colors">{t('landing.footer.contact')}</button>
            <button onClick={() => { window.scrollTo(0, 0); setPublicView('legal'); }} className="hover:text-blue-600 transition-colors">{t('landing.footer.legal')}</button>
          </div>

          <p className="text-xs font-medium text-slate-400">
            {t('landing.footer.rights')}
          </p>
        </div>
      </footer>
    </div>
  );
};
