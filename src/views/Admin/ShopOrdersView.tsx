import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { formatFCFA } from '@/src/lib/utils';
import { fetchEnrollmentsForFinance } from '@/src/services/astaService';
import { EnrollmentRecord } from '@/src/types/asta';

type OrdersTab = 'pending' | 'validated';

function getPaymentStatusTone(status: EnrollmentRecord['paymentStatus']) {
  if (status === 'paid') {
    return 'bg-emerald-100 text-emerald-700';
  }
  if (status === 'partial') {
    return 'bg-amber-100 text-amber-700';
  }
  return 'bg-slate-100 text-slate-700';
}

function getPaymentStatusLabel(
  t: ReturnType<typeof useTranslation>['t'],
  status: EnrollmentRecord['paymentStatus']
) {
  return t(`enrollments.payment_status.${status}`, {
    defaultValue: status === 'paid' ? 'Paye' : status === 'partial' ? 'Partiel' : 'Impayé',
  });
}

export const ShopOrdersView: React.FC = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<OrdersTab>('pending');
  const [orders, setOrders] = useState<EnrollmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEnrollmentsForFinance();
      setOrders(data);
    } catch (cause) {
      console.error('Failed to load orders', cause);
      setError(
        cause instanceof Error
          ? cause.message
          : t('shop_orders.errors.load_failed', {
              defaultValue: 'Impossible de charger les commandes.',
            })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (activeTab === 'pending') {
        return order.paymentStatus === 'unpaid' || order.paymentStatus === 'partial';
      }
      return order.paymentStatus === 'paid';
    });
  }, [activeTab, orders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-black text-slate-900">
            {t('shop_orders.title', { defaultValue: 'Gestion des Commandes' })}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t('shop_orders.subtitle', {
              defaultValue: 'Suivi des inscriptions financieres et des commandes payantes.',
            })}
          </p>
        </div>
        <Button onClick={loadOrders} variant="outline" size="sm" className="gap-2 self-start md:self-auto">
          <RefreshCw size={16} />
          {t('shop_orders.refresh', { defaultValue: 'Actualiser' })}
        </Button>
      </div>

      <div className="flex gap-2">
        <Button
          onClick={() => setActiveTab('pending')}
          className={activeTab === 'pending' ? '' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}
        >
          {t('shop_orders.tabs.pending', { defaultValue: 'En cours' })}
        </Button>
        <Button
          onClick={() => setActiveTab('validated')}
          className={activeTab === 'validated' ? '' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}
        >
          {t('shop_orders.tabs.validated', { defaultValue: 'Valide' })}
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center p-20">
          <Loader2 className="animate-spin text-blue-600" size={32} />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {activeTab === 'pending'
                ? t('shop_orders.card_titles.pending', { defaultValue: 'Commandes en cours' })
                : t('shop_orders.card_titles.validated', { defaultValue: 'Commandes validees' })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b">
                    <th className="p-3">{t('shop_orders.table.reference', { defaultValue: 'Reference' })}</th>
                    <th className="p-3">{t('shop_orders.table.student_name', { defaultValue: 'Eleve' })}</th>
                    <th className="p-3">{t('shop_orders.table.session_name', { defaultValue: 'Session' })}</th>
                    <th className="p-3">{t('shop_orders.table.training_name', { defaultValue: 'Formation' })}</th>
                    <th className="p-3 text-right">{t('shop_orders.table.total', { defaultValue: 'Total' })}</th>
                    <th className="p-3 text-right">{t('shop_orders.table.balance', { defaultValue: 'Reste' })}</th>
                    <th className="p-3">{t('shop_orders.table.status', { defaultValue: 'Statut' })}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="p-3 text-sm font-mono">{order.id.slice(0, 8)}</td>
                      <td className="p-3 text-sm">
                        <div className="font-semibold text-slate-800">
                          {order.studentName || t('shop_orders.table.na', { defaultValue: 'N/A' })}
                        </div>
                        <div className="text-xs text-slate-500">{order.studentCode || order.studentEmail || ''}</div>
                      </td>
                      <td className="p-3 text-sm">
                        {order.sessionName || t('shop_orders.table.na', { defaultValue: 'N/A' })}
                      </td>
                      <td className="p-3 text-sm">
                        {order.trainingTitle || t('shop_orders.table.na', { defaultValue: 'N/A' })}
                      </td>
                      <td className="p-3 text-right text-sm">{formatFCFA(order.finalAmount)}</td>
                      <td className="p-3 text-right text-sm">{formatFCFA(order.balanceDue)}</td>
                      <td className="p-3 text-sm">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getPaymentStatusTone(order.paymentStatus)}`}>
                          {getPaymentStatusLabel(t, order.paymentStatus)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center text-slate-500">
                        {t('shop_orders.table.no_orders', { defaultValue: 'Aucune commande trouvee.' })}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
