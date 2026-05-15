import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, GraduationCap, TrendingUp, UserPlus, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { useAsyncData } from '@/src/hooks/useAsyncData';
import { fetchDashboardMetrics, fetchDashboardMonthlyRevenue, fetchDashboardTopTrainings } from '@/src/services/astaService';

function monthLabel(value: Date, language: string) {
  return value.toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR', { month: 'short' }).replace('.', '');
}

export const DashboardLiveView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [chartReady, setChartReady] = useState(false);

  const loader = useCallback(async () => {
    const [metrics, monthlyRevenue, topTrainings] = await Promise.all([
      fetchDashboardMetrics(),
      fetchDashboardMonthlyRevenue(6),
      fetchDashboardTopTrainings(6),
    ]);
    return { metrics, monthlyRevenue, topTrainings };
  }, []);

  const { data, loading, error } = useAsyncData(loader);

  const chartData = useMemo(() => {
    if (!data) {
      return [];
    }
    return data.monthlyRevenue.map((point) => {
      const date = new Date(point.monthStart);
      return {
        name: monthLabel(date, i18n.language),
        income: point.income,
      };
    });
  }, [data, i18n.language]);

  const topTrainings = useMemo(() => {
    if (!data) {
      return [];
    }
    const max = Math.max(1, ...data.topTrainings.map((item) => item.studentsCount));
    return data.topTrainings.map((item) => ({
      id: item.trainingId,
      name: item.trainingTitle,
      studentsCount: item.studentsCount,
      progress: Math.round((item.studentsCount / max) * 100),
    }));
  }, [data]);

  const stats = useMemo(() => {
    if (!data) {
      return [];
    }
    return [
      { 
        title: t('dashboard.stats.prereg'), 
        value: t('dashboard.stats.prereg_weekly', { count: data.metrics.newPreRegistrationsThisWeek }), 
        subtitle: t('dashboard.stats.prereg_pending', { count: data.metrics.pendingPreRegistrations }),
        icon: UserPlus, 
        color: 'text-indigo-600', 
        bg: 'bg-indigo-50' 
      },
      { title: t('dashboard.stats.active_students'), value: data.metrics.totalStudents, icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-50' },
      { title: t('dashboard.stats.revenue'), value: `${Math.round(data.metrics.totalPayments).toLocaleString()} F`, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
      { title: t('dashboard.stats.staff'), value: data.metrics.totalStaff, icon: Users, color: 'text-slate-600', bg: 'bg-slate-50' },
      { title: t('dashboard.stats.sessions'), value: data.metrics.openSessions, icon: CalendarDays, color: 'text-amber-600', bg: 'bg-amber-50' },
    ];
  }, [data, t]);

  useEffect(() => {
    const element = chartContainerRef.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      setChartReady(true);
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const width = entry?.contentRect.width || 0;
      const height = entry?.contentRect.height || 0;
      setChartReady(width > 0 && height > 0);
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">{t('common.app_name')}</h2>
          <p className="text-slate-500">{t('dashboard.hero_subtitle')}</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-5">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08 }}
          >
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                    <h3 className="mt-1 text-2xl font-bold">{loading ? '...' : stat.value}</h3>
                    {stat.subtitle && (
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">{stat.subtitle}</p>
                    )}
                  </div>
                  <div className={`${stat.bg} rounded-xl p-3`}>
                    <stat.icon className={stat.color} size={24} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.charts.finance_title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div ref={chartContainerRef} className="h-[300px] min-h-[300px] w-full">
              {chartReady ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="dashboard-income" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.12} />
                        <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" vertical={false} />
                    <XAxis axisLine={false} dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} />
                    <YAxis axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Area dataKey="income" fill="url(#dashboard-income)" fillOpacity={1} stroke="#1d4ed8" strokeWidth={3} type="monotone" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
                  {t('dashboard.charts.loading')}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.charts.trainings_title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {topTrainings.map((course) => (
                <div key={course.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 font-bold text-slate-700">
                      {course.name[0]}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{course.name}</p>
                      <p className="text-xs text-slate-500">{t('dashboard.charts.students_count', { count: course.studentsCount })}</p>
                    </div>
                  </div>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${course.progress}%` }} />
                  </div>
                </div>
              ))}
              {!loading && topTrainings.length === 0 ? (
                <p className="text-sm text-slate-500">{t('dashboard.charts.no_enrollments')}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
