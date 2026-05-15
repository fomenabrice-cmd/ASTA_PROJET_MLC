import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Monitor,
  BookOpen,
  CreditCard,
  CheckCircle2,
  Star,
  Clock,
  ShieldCheck,
  ShoppingCart,
  X,
  Plus,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { cn, formatPrice } from '@/src/lib/utils';
import { fetchVisibleShopCourses } from '@/src/services/astaService';
import type { ShopCourse } from '@/src/types/asta';

export const CoursePurchaseView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<string>('all');
  const [courses, setCourses] = useState<ShopCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [cart, setCart] = useState<ShopCourse[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadCourses = async () => {
      setLoadingCourses(true);
      setLoadingError(null);
      try {
        const data = await fetchVisibleShopCourses();
        if (!cancelled) {
          setCourses(data);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadingError(error instanceof Error ? error.message : t('courses.no_courses'));
        }
      } finally {
        if (!cancelled) {
          setLoadingCourses(false);
        }
      }
    };

    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const cats = new Set(courses.map(c => c.category).filter(Boolean));
    return ['all', ...Array.from(cats)];
  }, [courses]);

  const filteredCourses = useMemo(
    () => courses.filter((course) => filter === 'all' || course.category === filter),
    [courses, filter]
  );

  const addToCart = (course: ShopCourse) => {
    if (!cart.find((item) => item.id === course.id)) {
      setCart((prev) => [...prev, course]);
    }
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const totalPrice = cart.reduce((sum, item) => sum + item.priceFcfa, 0);

  const handlePayment = () => {
    setTimeout(() => {
      setPaymentSuccess(true);
      setCart([]);
      setTimeout(() => {
        setPaymentSuccess(false);
        setIsCheckoutOpen(false);
      }, 3000);
    }, 1200);
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('courses.title')}</h2>
          <p className="font-medium text-slate-500">{t('courses.subtitle')}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-1 shadow-sm overflow-x-auto flex max-w-[300px] md:max-w-none">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={cn(
                  'rounded-lg px-4 py-2 text-xs font-bold transition-all whitespace-nowrap',
                  filter === cat ? 'bg-[#1e40af] text-white' : 'text-slate-500 hover:bg-slate-50'
                )}
              >
                {cat === 'all' ? t('courses.filter_all') : cat}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsCheckoutOpen(true)}
            className="relative rounded-xl border border-slate-200 bg-white p-3 text-[#1e40af] shadow-sm transition-all hover:bg-blue-50"
          >
            <ShoppingCart size={20} />
            {cart.length > 0 ? (
              <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-red-500 text-[10px] font-bold text-white">
                {cart.length}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {loadingCourses ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          {t('courses.loading')}
        </div>
      ) : loadingError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-600">{loadingError}</div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          {t('courses.no_courses')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
          {filteredCourses.map((course) => (
            <motion.div
              layout
              key={course.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="group"
            >
              <Card className="flex h-full flex-col overflow-hidden border-slate-200 transition-all duration-300 hover:border-[#1e40af] hover:shadow-xl">
                <div className="relative h-48 overflow-hidden bg-slate-100">
                  <img
                    src={course.thumbnailUrl || `https://picsum.photos/seed/${course.id}/600/400`}
                    alt={course.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute left-4 top-4">
                    <span
                      className="rounded-full border border-blue-500 bg-blue-600 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white"
                    >
                      {course.category || t('courses.category_training')}
                    </span>
                  </div>
                  <div className="absolute bottom-4 right-4 flex items-center gap-1 rounded-lg bg-white/90 px-3 py-1 font-black text-[#1e40af] backdrop-blur-sm">
                    <Star size={14} className="fill-current" />
                    <span className="text-sm">5.0</span>
                  </div>
                </div>

                <CardHeader className="p-6">
                  <div className="mb-2 flex items-center gap-2 text-[#1e40af]">
                    <Monitor size={16} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{course.levelLabel || t('courses.all_levels')}</span>
                  </div>
                  <CardTitle className="text-xl font-black leading-tight text-slate-900 transition-colors group-hover:text-[#1e40af]">
                    {course.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col p-6 pt-0">
                  <p className="mb-6 line-clamp-2 text-sm text-slate-500">
                    {course.shortDescription || t('courses.description_unavailable')}
                  </p>

                  <div className="mb-6 flex items-center gap-4 text-xs font-bold text-slate-400">
                    <div className="flex items-center gap-1">
                      <Clock size={14} />
                      <span>{course.durationLabel || '-'}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <BookOpen size={14} />
                      <span>{course.levelLabel || t('courses.standard_level')}</span>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-6">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase tracking-tighter text-slate-400">{t('courses.unique_price')}</span>
                      <span className="text-xl font-black text-slate-900">{formatPrice(course.priceFcfa, i18n.language)}</span>
                    </div>
                    <Button
                      onClick={() => addToCart(course)}
                      disabled={cart.some((item) => item.id === course.id)}
                      className={cn(
                        'rounded-xl px-6 text-[10px] font-bold uppercase tracking-widest',
                        cart.some((item) => item.id === course.id)
                          ? 'bg-emerald-500 hover:bg-emerald-600'
                          : 'bg-[#1e40af] hover:bg-blue-900'
                      )}
                    >
                      {cart.some((item) => item.id === course.id) ? (
                        <span className="flex items-center gap-2">
                          <CheckCircle2 size={14} /> {t('courses.added')}
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <Plus size={14} /> {t('courses.buy')}
                        </span>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {isCheckoutOpen ? (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCheckoutOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#1e40af] p-8 text-white">
                <div>
                  <h3 className="text-2xl font-black">{t('courses.cart_title')}</h3>
                  <p className="text-sm opacity-80">{t('courses.cart_items_selected', { count: cart.length })}</p>
                </div>
                <button onClick={() => setIsCheckoutOpen(false)} className="rounded-full p-2 transition-colors hover:bg-white/10">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto p-8">
                {cart.length === 0 ? (
                  <div className="py-20 text-center">
                    <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-slate-50 text-slate-300">
                      <ShoppingCart size={40} />
                    </div>
                    <h4 className="text-xl font-bold text-slate-900">{t('courses.cart_empty')}</h4>
                    <p className="mt-2 text-sm text-slate-500">{t('courses.cart_empty_hint')}</p>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div key={item.id} className="group flex gap-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                      <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl">
                        <img
                          src={`https://picsum.photos/seed/${item.id}/100/100`}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex-1">
                        <h5 className="mb-1 text-sm font-bold leading-tight text-slate-900">{item.title}</h5>
                        <p className="text-[10px] font-bold uppercase text-[#1e40af]">{item.software || 'General'}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-lg font-black text-slate-900">{formatPrice(item.priceFcfa, i18n.language)}</span>
                          <button onClick={() => removeFromCart(item.id)} className="text-xs font-bold text-red-500 hover:underline">
                            {t('courses.remove')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 ? (
                <div className="space-y-6 border-t border-slate-100 bg-slate-50 p-8">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm text-slate-500">
                      <span>{t('courses.subtotal')}</span>
                      <span>{formatPrice(totalPrice, i18n.language)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-xl font-black text-slate-900">
                      <span>{t('courses.total')}</span>
                      <span>{formatPrice(totalPrice, i18n.language)}</span>
                    </div>
                  </div>

                  <Button
                    onClick={handlePayment}
                    disabled={paymentSuccess}
                    className={cn(
                      'flex w-full items-center justify-center gap-3 rounded-2xl py-8 text-sm font-black uppercase tracking-widest',
                      paymentSuccess ? 'bg-emerald-500' : 'bg-[#1e40af] hover:bg-blue-900'
                    )}
                  >
                    {paymentSuccess ? (
                      <>
                        <CheckCircle2 size={20} />
                        {t('courses.payment_success')}
                      </>
                    ) : (
                      <>
                        <CreditCard size={20} />
                        {t('courses.pay_now')}
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <ShieldCheck size={14} />
                    {t('courses.secure_payment')}
                  </div>
                </div>
              ) : null}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

