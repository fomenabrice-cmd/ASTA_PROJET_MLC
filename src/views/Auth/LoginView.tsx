import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/src/components/ui/Card';
import { ArrowRight, Lock, User, Eye, EyeOff, ShieldCheck, Database, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { User as UserType } from './types';
import { loginWithPassword } from '@/src/services/authService';
import { testSupabaseConnection, type SupabaseConnectionTestResult } from '@/src/lib/supabase';
import { ConnectivityBadge } from '@/src/components/ui/ConnectivityBadge';
import { LanguageSwitcher } from '@/src/components/ui/LanguageSwitcher';

interface LoginViewProps {
  onLogin: (user: UserType) => void;
  onPublicRegistration: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, onPublicRegistration }) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingConnection, setIsCheckingConnection] = useState(false);
  const [connectionCheck, setConnectionCheck] = useState<SupabaseConnectionTestResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const user = await loginWithPassword(email.trim(), password);
      onLogin(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Identifiants incorrects. Veuillez reessayer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTestConnection = async () => {
    setError('');
    setConnectionCheck(null);
    setIsCheckingConnection(true);

    try {
      const result = await testSupabaseConnection();
      setConnectionCheck(result);
    } catch (err) {
      setConnectionCheck({
        ok: false,
        message: 'Test de connexion impossible.',
        details: err instanceof Error ? err.message : 'Une erreur inconnue est survenue.',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setIsCheckingConnection(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(30,64,175,0.16),_transparent_38%),linear-gradient(180deg,_#f8fbff_0%,_#eef4fb_100%)] p-4 font-sans">
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/blueprint.png')]" />
      </div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-16 h-56 w-56 rounded-full bg-blue-400/15 blur-3xl" />
        <div className="absolute bottom-10 right-10 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]"
      >
        <section className="space-y-8 text-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-3 rounded-full border border-blue-200 bg-white/80 px-4 py-2 text-[11px] font-black uppercase tracking-[0.25em] text-blue-700 shadow-lg shadow-blue-100/60 backdrop-blur">
              <ShieldCheck size={16} />
              {t('common.app_name')}
            </div>
            <div className="flex items-center gap-4">
              <LanguageSwitcher />
              <ConnectivityBadge />
            </div>
          </div>

          <div className="space-y-5">
            <div className="flex h-[100px] w-[100px] items-center justify-center overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-blue-900/30">
              <img src="/images/logo/photo_2026-05-03_07-38-05.jpg" alt="ASTA Logo" className="h-full w-full object-cover" />
            </div>
            <h1 className="max-w-2xl text-5xl font-black tracking-tight sm:text-6xl">
              {t('login.hero_title')}
            </h1>
            <p className="max-w-xl text-base font-medium leading-relaxed text-slate-600 sm:text-lg">
              {t('login.hero_subtitle')}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              [t('login.features.admissions.title'), t('login.features.admissions.desc')],
              [t('login.features.pedagogy.title'), t('login.features.pedagogy.desc')],
              [t('login.features.internships.title'), t('login.features.internships.desc')],
            ].map(([title, description]) => (
              <div key={title} className="rounded-[1.75rem] border border-white/70 bg-white/75 p-5 shadow-xl shadow-slate-200/50 backdrop-blur">
                <p className="text-sm font-black uppercase tracking-[0.18em] text-slate-900">{title}</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </section>

        <Card className="overflow-hidden rounded-[2rem] border-none shadow-2xl">
          <CardHeader className="space-y-2 bg-white p-8 pb-4">
            <div className="mb-2 flex items-center gap-2 text-[#1e40af]">
              <ShieldCheck size={20} />
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">{t('login.secure_badge')}</span>
            </div>
            <CardTitle className="text-3xl font-black text-slate-900">{t('login.title')}</CardTitle>
            <CardDescription className="font-medium text-slate-500">{t('login.desc')}</CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-6 p-8 pt-4">
              {error ? (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-xs font-bold text-red-600"
                >
                  <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  {error}
                </motion.div>
              ) : null}

              {connectionCheck ? (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-xs font-bold ${
                    connectionCheck.ok
                      ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                      : 'border-amber-100 bg-amber-50 text-amber-700'
                  }`}
                >
                  {connectionCheck.ok ? <CheckCircle2 className="mt-0.5 shrink-0" size={18} /> : <AlertCircle className="mt-0.5 shrink-0" size={18} />}
                  <div className="space-y-1">
                    <p>{connectionCheck.message}</p>
                    {connectionCheck.details ? <p className="font-semibold opacity-80">{connectionCheck.details}</p> : null}
                  </div>
                </motion.div>
              ) : null}

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <User size={14} />
                  {t('login.email_label')}
                </label>
                <input
                  type="email"
                  placeholder="votre@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm font-medium outline-none transition-all focus:border-transparent focus:ring-2 focus:ring-[#1e40af]"
                  required
                />
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <Lock size={14} />
                  {t('login.password_label')}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="********"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm font-medium outline-none transition-all focus:border-transparent focus:ring-2 focus:ring-[#1e40af]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-[#1e40af]"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 p-8 pt-0">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isCheckingConnection || isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-white px-5 py-4 text-xs font-black uppercase tracking-widest text-blue-700 shadow-sm transition-all hover:bg-blue-50 disabled:pointer-events-none disabled:opacity-60"
              >
                {isCheckingConnection ? <Loader2 className="animate-spin" size={18} /> : <Database size={18} />}
                {isCheckingConnection ? 'TEST EN COURS...' : 'TESTE DE CONNEXION'}
              </button>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#1e40af] py-8 text-sm font-black uppercase tracking-widest shadow-xl shadow-blue-900/20 transition-all hover:bg-blue-900"
              >
                {isSubmitting ? t('login.submitting') : t('login.submit')}
              </Button>

              <button
                type="button"
                onClick={onPublicRegistration}
                className="group relative w-full overflow-hidden rounded-[1.75rem] border border-blue-200 bg-[linear-gradient(135deg,#1e40af_0%,#2563eb_55%,#38bdf8_100%)] px-6 py-6 text-left text-white shadow-2xl shadow-blue-900/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-blue-900/35"
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.28),transparent_34%)] opacity-90" />
                <div className="relative flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.25em] text-blue-100">{t('login.public_reg.label')}</p>
                    <p className="mt-2 text-lg font-black tracking-tight sm:text-xl">{t('login.public_reg.title')}</p>
                    <p className="mt-1 text-sm font-medium text-blue-50/90">
                      {t('login.public_reg.desc')}
                    </p>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur transition-transform duration-300 group-hover:translate-x-1">
                    <ArrowRight size={22} />
                  </div>
                </div>
              </button>
            </CardFooter>
          </form>
        </Card>
      </motion.div>
    </div>
  );
};
