import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '@/src/lib/utils';
import { LanguageSwitcher } from '@/src/components/ui/LanguageSwitcher';
import { usePreRegistration } from '@/src/context/PreRegistrationContext';
import { FormationPack, getPacks } from '@/src/services/packService';

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cn('overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl', className)}>
    {children}
  </div>
);

const InputField: React.FC<{
  label: string;
  icon: React.ElementType;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  name: string;
  options?: string[];
}> = ({ label, icon: Icon, type = 'text', placeholder, value, onChange, name, options }) => (
  <div className="space-y-2">
    <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</label>
    <div className="group relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-[#1e40af]">
        <Icon size={18} />
      </div>
      {options ? (
        <select
          name={name}
          value={value}
          onChange={onChange}
          className="w-full appearance-none rounded-2xl border-2 border-transparent bg-slate-50 py-4 pl-12 pr-4 font-medium text-slate-900 outline-none transition-all focus:border-[#1e40af] focus:bg-white"
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          name={name}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className="w-full rounded-2xl border-2 border-transparent bg-slate-50 py-4 pl-12 pr-4 font-medium text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#1e40af] focus:bg-white"
          required
        />
      )}
    </div>
  </div>
);

const SOFTWARE_OPTIONS = [
  'ARCHICAD (v19 ou inf)',
  'ARCHICAD (v20 ou sup)',
  'ARTLANTIS',
  'LUMION',
  'TWINMOTION',
  'AUTOCAD',
  'ROBOT - CBS',
  'AUTRE',
  'AUCUN',
];

const SCHEDULE_OPTIONS = [
  'COURS DU JOUR (09H30 - 11H30)',
  'COURS DU SOIR (17H30 - 20H30)',
  'SUIVRE EN LIGNE',
  'FORMATION A DOMICILE',
];

const HERO_SLIDES = [
  { id: 'architecture', tags: ['ARCHITECTURE', 'ARCHICAD', 'TWINMOTION', 'LUMION', 'REVIT', 'BIM'] },
  { id: 'it', tags: ['INFORMATIQUE', 'REACT', 'NODE.JS', 'PYTHON', 'CYBERSÉCURITÉ', 'CLOUD'] },
  { id: 'management', tags: ['MANAGEMENT', 'MARKETING', 'RH', 'COMPTABILITÉ', 'SECRÉTARIAT', 'EXCEL'] },
  { id: 'engineering', tags: ['INGÉNIERIE', 'GÉNIE CIVIL', 'ÉNERGIE SOLAIRE', 'ÉLECTRICITÉ', 'MAINTENANCE', 'ROBOTIQUE'] }
];

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  socialStatus: '',
  city: '',
  neighborhood: '',
  packId: '',
  pack: '',
  softwareUsed: [] as string[],
  preferredSchedule: '',
};

export const PublicRegistration: React.FC<{ onBackToLogin: () => void }> = ({ onBackToLogin }) => {
  const { t, i18n } = useTranslation();
  const { submitApplication } = usePreRegistration();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedName, setSubmittedName] = useState('');
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [otherSoftware, setOtherSoftware] = useState('');
  const [packs, setPacks] = useState<FormationPack[]>([]);
  const [packsLoading, setPacksLoading] = useState(true);
  const [packsError, setPacksError] = useState<string | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitWarning, setSubmitWarning] = useState<string | null>(null);

  const loadPacks = useCallback(async () => {
    setPacksLoading(true);
    setPacksError(null);
    try {
      const rows = await getPacks();
      setPacks(rows);
    } catch (error) {
      console.error('[public-registration] failed to load packs', error);
      setPacksError(t('public_registration.form.errors.packs_load'));
    } finally {
      setPacksLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadPacks();
  }, [loadPacks]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSoftwareChange = (software: string) => {
    setFormData((prev) => ({
      ...prev,
      softwareUsed: prev.softwareUsed.includes(software)
        ? prev.softwareUsed.filter((item) => item !== software)
        : [...prev.softwareUsed, software],
    }));

    if (software === 'AUTRE' && formData.softwareUsed.includes('AUTRE')) {
      setOtherSoftware('');
    }
  };

  const formatMoney = (value: number | null) =>
    Number(value || 0).toLocaleString(i18n.language === 'en' ? 'en-US' : 'fr-FR', { maximumFractionDigits: 0 });

  const selectedPack = useMemo(() => packs.find((pack) => pack.id === formData.packId), [packs, formData.packId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitWarning(null);

    if (!formData.fullName || !formData.phone || !formData.packId) {
      setSubmitError(t('public_registration.form.errors.required_fields'));
      return;
    }

    setSubmitLoading(true);
    try {
      const softwareUsedPayload =
        formData.softwareUsed.includes('AUTRE') && otherSoftware.trim()
          ? [...formData.softwareUsed.filter((item) => item !== 'AUTRE'), `AUTRE: ${otherSoftware.trim()}`]
          : formData.softwareUsed;

      const result = await submitApplication({
        ...formData,
        softwareUsed: softwareUsedPayload,
        session: '',
      });
      setSubmitWarning(result.warningMessage);
      setSubmittedName(formData.fullName);
      setFormData(EMPTY_FORM);
      setOtherSoftware('');
      setIsSubmitted(true);
    } catch (error) {
      console.error('[public-registration] submit failed', error);
      setSubmitError(error instanceof Error ? error.message : t('public_registration.form.errors.submit_failed'));
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <nav className="mx-auto flex w-full max-w-7xl items-center justify-between p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-[100px] w-[100px] items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg shadow-blue-900/20">
            <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#1e40af]">{t('common.app_name_parts.asta')} {t('common.app_name_parts.archisoft', { defaultValue: 'ARCHISOFT' })}</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('common.app_name_parts.training_academy', { defaultValue: 'Training Academy' })}</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <button
            onClick={() => {
              loadPacks();
            }}
            disabled={packsLoading}
            className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-slate-400 transition-colors hover:text-[#1e40af] disabled:opacity-50"
            title={t('common.refresh')}
          >
            <RefreshCw size={18} className={cn(packsLoading && 'animate-spin')} />
          </button>
          <LanguageSwitcher />
          <button
            onClick={onBackToLogin}
            className="text-sm font-black uppercase tracking-widest text-slate-400 transition-colors hover:text-[#1e40af]"
          >
            {t('public_registration.nav.already_have_account')}
          </button>
        </div>
      </nav>

      <main className="flex items-center justify-center p-6 pb-20">
        <div className="grid w-full max-w-4xl grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div className="space-y-8">
            <div className="relative">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlideIndex}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, { offset }) => {
                    if (offset.x < -50) {
                      setCurrentSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
                    } else if (offset.x > 50) {
                      setCurrentSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
                    }
                  }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-4 cursor-grab active:cursor-grabbing"
                >
                  <Badge>{t('public_registration.hero.start_date')}</Badge>
                  <h2 
                    className="text-4xl font-black uppercase leading-[1.1] tracking-tight text-slate-900" 
                    dangerouslySetInnerHTML={{ __html: t(`public_registration.hero.slides.${HERO_SLIDES[currentSlideIndex].id}.title`) }} 
                  />
                  <div className="flex flex-wrap gap-2 pt-2">
                    {HERO_SLIDES[currentSlideIndex].tags.map((item) => (
                      <span key={item} className="rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-600">
                        {item}
                      </span>
                    ))}
                  </div>
                  <p className="text-base font-medium leading-relaxed text-slate-500">
                    {t(`public_registration.hero.slides.${HERO_SLIDES[currentSlideIndex].id}.subtitle`)}
                  </p>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 pt-4">
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('public_registration.hero.objectives_title')}</h4>
                      <ul className="space-y-2">
                        {[1, 2, 3, 4].map((num) => (
                          <li key={`obj-${num}`} className="flex items-center gap-2 text-xs font-bold text-slate-700">
                            <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                            {t(`public_registration.hero.slides.${HERO_SLIDES[currentSlideIndex].id}.obj${num}`)}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('public_registration.hero.outcomes_title')}</h4>
                      <ul className="space-y-2">
                        {[1, 2, 3, 4].map((num) => (
                          <li key={`out-${num}`} className="flex items-center gap-2 text-xs font-bold text-slate-700">
                            <ArrowRight size={14} className="text-[#1e40af] shrink-0" />
                            {t(`public_registration.hero.slides.${HERO_SLIDES[currentSlideIndex].id}.out${num}`)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 flex gap-2">
                {HERO_SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentSlideIndex(idx)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300",
                      idx === currentSlideIndex ? "w-8 bg-blue-600" : "w-4 bg-slate-200 hover:bg-slate-300"
                    )}
                    title={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-3xl border-2 border-amber-200 bg-amber-50 p-6">
              <ShieldAlert className="shrink-0 text-amber-600" size={32} />
              <p className="text-sm font-bold leading-relaxed text-amber-900" dangerouslySetInnerHTML={{ __html: t('public_registration.hero.registration_note') }} />
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!isSubmitted ? (
              <motion.div
                key="form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <Card className="space-y-6 p-8">
                  <div className="space-y-1">
                    <h3 className="text-2xl font-black tracking-tight text-slate-900">{t('public_registration.form.title')}</h3>
                    <p className="text-sm font-medium text-slate-500">{t('public_registration.form.subtitle')}</p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <InputField
                      label={t('public_registration.form.labels.full_name')}
                      name="fullName"
                      icon={User}
                      placeholder={t('public_registration.form.placeholders.full_name')}
                      value={formData.fullName}
                      onChange={handleChange}
                    />

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <InputField
                        label={t('public_registration.form.labels.email')}
                        name="email"
                        type="email"
                        icon={Mail}
                        placeholder={t('public_registration.form.placeholders.email')}
                        value={formData.email}
                        onChange={handleChange}
                      />
                      <InputField
                        label={t('public_registration.form.labels.phone')}
                        name="phone"
                        icon={Phone}
                        placeholder={t('public_registration.form.placeholders.phone')}
                        value={formData.phone}
                        onChange={handleChange}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <InputField
                        label={t('public_registration.form.labels.social_status')}
                        name="socialStatus"
                        icon={User}
                        placeholder={t('public_registration.form.placeholders.social_status')}
                        value={formData.socialStatus}
                        onChange={handleChange}
                        options={[t('common.roles.student_alt_1', { defaultValue: 'ELEVE' }), t('common.roles.student_alt_2', { defaultValue: 'ETUDIANT' }), t('common.roles.worker', { defaultValue: 'TRAVAILLEUR' }), t('common.roles.other', { defaultValue: 'Autre' })]}
                      />
                      <InputField
                        label={t('public_registration.form.labels.city')}
                        name="city"
                        icon={MapPin}
                        placeholder={t('public_registration.form.placeholders.city')}
                        value={formData.city}
                        onChange={handleChange}
                      />
                    </div>

                    <InputField
                      label={t('public_registration.form.labels.neighborhood')}
                      name="neighborhood"
                      icon={MapPin}
                      placeholder={t('public_registration.form.placeholders.neighborhood')}
                      value={formData.neighborhood}
                      onChange={handleChange}
                    />

                    <div className="space-y-4">
                      <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('public_registration.form.labels.packs')}</label>
                      {packsLoading ? (
                        <div className="rounded-2xl border-2 border-slate-100 bg-slate-50 p-4 text-xs font-bold text-slate-500">
                          {t('public_registration.form.loading.packs')}
                        </div>
                      ) : null}
                      {packsError ? (
                        <div className="rounded-2xl border-2 border-red-100 bg-red-50 p-4 text-xs font-bold text-red-600">{packsError}</div>
                      ) : null}
                      <div className="grid grid-cols-1 gap-3">
                        {packs.map((pack) => (
                          <button
                            key={pack.id}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                packId: pack.id,
                                pack: pack.name,
                              }))
                            }
                            className={cn(
                              'space-y-2 rounded-2xl border-2 p-4 text-left transition-all',
                              formData.packId === pack.id ? 'border-[#1e40af] bg-blue-50/50' : 'border-slate-100 bg-slate-50 hover:border-slate-200'
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-black text-slate-900">{pack.name}</p>
                              {formData.packId === pack.id ? <CheckCircle2 size={16} className="text-[#1e40af]" /> : null}
                            </div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1e40af]">{t('public_registration.form.pack_card.type')}</p>
                            <p className="text-xs italic leading-relaxed text-slate-500">{pack.description || t('public_registration.form.pack_card.no_description')}</p>
                            <div className="flex gap-4 pt-1">
                              <p className="text-[10px] font-black uppercase text-slate-400">
                                <span className="text-slate-900">{t('public_registration.form.pack_card.duration')}</span> {pack.duration || '-'}
                              </p>
                              <p className="text-[10px] font-black uppercase text-slate-400">
                                <span className="text-slate-900">{t('public_registration.form.pack_card.fees')}</span> {formatMoney(pack.inscription_fee)} F {t('common.labels.registration').toLowerCase()} + {formatMoney(pack.price)} F {t('common.labels.formation').toLowerCase()}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{t('public_registration.form.labels.software_used')}</label>
                      <div className="flex flex-wrap gap-2">
                        {SOFTWARE_OPTIONS.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => handleSoftwareChange(option)}
                            className={cn(
                              'rounded-xl border-2 px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-all',
                              formData.softwareUsed.includes(option)
                                ? 'border-[#1e40af] bg-[#1e40af] text-white'
                                : 'border-transparent bg-slate-50 text-slate-500 hover:border-slate-200'
                            )}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                      {formData.softwareUsed.includes('AUTRE') ? (
                        <input
                          type="text"
                          value={otherSoftware}
                          onChange={(event) => setOtherSoftware(event.target.value)}
                          placeholder={t('public_registration.form.labels.other_software')}
                          className="w-full rounded-2xl border-2 border-transparent bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#1e40af] focus:bg-white"
                        />
                      ) : null}
                    </div>

                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <InputField
                        label={t('public_registration.form.labels.preferred_schedule')}
                        name="preferredSchedule"
                        icon={Calendar}
                        placeholder={t('public_registration.form.placeholders.schedule')}
                        value={formData.preferredSchedule}
                        onChange={handleChange}
                        options={SCHEDULE_OPTIONS}
                      />
                      <p className="px-1 text-xs font-medium leading-relaxed text-slate-500">
                        {t('public_registration.form.schedule_note', {
                          defaultValue:
                            "L'horaire souhaite est recueilli a titre indicatif. La session sera desormais attribuee plus tard dans l'application.",
                        })}
                      </p>
                    </div>

                    {submitError ? (
                      <div className="rounded-2xl border-2 border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600">{submitError}</div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={submitLoading || packsLoading}
                      className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-[#1e40af] py-5 font-black uppercase tracking-widest text-white shadow-xl shadow-blue-900/20 transition-all hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {submitLoading ? t('public_registration.form.submitting') : t('public_registration.form.submit')}
                      {!submitLoading ? <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" /> : null}
                    </button>
                  </form>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
                <Card className="space-y-8 border-emerald-200 bg-emerald-50/30 p-12">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-emerald-500 text-white shadow-2xl shadow-emerald-500/30">
                    <CheckCircle2 size={48} />
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-3xl font-black tracking-tight text-slate-900">{t('public_registration.success.title')}</h3>
                    <p className="font-medium leading-relaxed text-slate-600" dangerouslySetInnerHTML={{ __html: t('public_registration.success.message', { name: submittedName || selectedPack?.name || 'candidat(e)' }) }} />
                    {submitWarning ? (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
                        {submitWarning}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-6 text-left shadow-sm">
                    <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-emerald-800">
                      <ShieldCheck size={16} />
                      {t('public_registration.success.next_step')}
                    </h4>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {t('public_registration.success.next_step_desc')}
                    </p>
                    <p className="text-sm font-bold leading-relaxed text-slate-700">{t('public_registration.success.academy_name')}</p>
                    
                    <div className="space-y-3 pt-2">
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-1 shrink-0 text-[#1e40af]" size={16} />
                        <p className="text-sm leading-relaxed text-slate-600">{t('public_registration.success.address')}</p>
                      </div>
                      <div className="flex items-start gap-3">
                        <Mail className="mt-1 shrink-0 text-[#1e40af]" size={16} />
                        <p className="text-sm leading-relaxed text-slate-600">
                          {t('public_registration.success.email_label')} {t('public_registration.success.email_value')}
                        </p>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-emerald-500 text-white">
                          <span className="text-[10px]">W</span>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-600">{t('public_registration.success.whatsapp')}</p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setIsSubmitted(false);
                      setSubmitError(null);
                      setSubmitWarning(null);
                    }}
                    className="text-sm font-black uppercase tracking-widest text-slate-400 transition-colors hover:text-[#1e40af]"
                  >
                    {t('public_registration.success.new_registration')}
                  </button>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <footer className="space-y-2 border-t border-slate-200 p-8 text-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-900">{t('common.app_name')}</p>
        <p className="text-[10px] font-bold italic text-slate-400">{t('public_registration.footer.quote')}</p>
      </footer>
    </div>
  );
};

const Badge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[#1e40af]">{children}</span>
);
