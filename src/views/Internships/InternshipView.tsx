import React, { useEffect, useMemo, useState } from 'react';
import {
  BriefcaseBusiness,
  CheckCircle2,
  CircleOff,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { apiRequest } from '@/src/lib/api';
import type { Agency, AppUserRole, InternshipEligibility, InternshipValidationHistory } from '@/src/types/internship';
import { cn } from '@/src/lib/utils';

interface InternshipViewProps {
  currentUser: {
    role: AppUserRole;
    name: string;
  };
}

const emptyAgencyForm = {
  name: '',
  address: '',
  phone: '',
  email: '',
  description: '',
  availableSlots: '0',
};

const roleCanManageAgencies = (role: AppUserRole) => role === 'admin' || role === 'secretary';
const roleCanReviewStudents = (role: AppUserRole) => role === 'personnel';
const roleCanFinalizeInterns = (role: AppUserRole) => role === 'admin' || role === 'secretary';

export const InternshipView: React.FC<InternshipViewProps> = ({ currentUser }) => {
  const { t, i18n } = useTranslation();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [eligibilities, setEligibilities] = useState<InternshipEligibility[]>([]);
  const [history, setHistory] = useState<InternshipValidationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'full'>('all');
  const [agencyModalOpen, setAgencyModalOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState<Agency | null>(null);
  const [agencyForm, setAgencyForm] = useState(emptyAgencyForm);
  const [isSavingAgency, setIsSavingAgency] = useState(false);
  const [agencyFormError, setAgencyFormError] = useState<string | null>(null);
  const [trainerComment, setTrainerComment] = useState<Record<string, string>>({});
  const [adminComment, setAdminComment] = useState<Record<string, string>>({});
  const [selectedAgencyByUser, setSelectedAgencyByUser] = useState<Record<string, string>>({});

  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      const [agencyData, eligibilityData, historyData] = await Promise.all([
        apiRequest<Agency[]>('/api/agencies', { role: currentUser.role }),
        apiRequest<InternshipEligibility[]>('/api/internships/eligibility', { role: currentUser.role }),
        apiRequest<InternshipValidationHistory[]>('/api/internships/history', { role: currentUser.role }),
      ]);

      const safeAgencies = Array.isArray(agencyData) ? agencyData : [];
      const safeEligibilities = Array.isArray(eligibilityData) ? eligibilityData : [];
      const safeHistory = Array.isArray(historyData) ? historyData : [];

      setAgencies(safeAgencies);
      setEligibilities(safeEligibilities);
      setHistory(safeHistory);
      setSelectedAgencyByUser(
        safeEligibilities.reduce<Record<string, string>>((accumulator, item) => {
          accumulator[item.userId] = item.recommendedAgencyId ? String(item.recommendedAgencyId) : '';
          return accumulator;
        }, {})
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('internships.loading_error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser.role]);

  const filteredAgencies = useMemo(() => {
    if (statusFilter === 'all') {
      return agencies;
    }

    return agencies.filter((agency) => (statusFilter === 'available' ? agency.availableSlots > 0 : agency.availableSlots === 0));
  }, [agencies, statusFilter]);

  const openAgencyModal = (agency?: Agency) => {
    setEditingAgency(agency || null);
    setAgencyFormError(null);
    setAgencyForm(
      agency
        ? {
            name: agency.name,
            address: agency.address,
            phone: agency.phone,
            email: agency.email,
            description: agency.description,
            availableSlots: String(agency.availableSlots),
          }
        : emptyAgencyForm
    );
    setAgencyModalOpen(true);
  };

  const closeAgencyModal = () => {
    setEditingAgency(null);
    setAgencyForm(emptyAgencyForm);
    setAgencyFormError(null);
    setIsSavingAgency(false);
    setAgencyModalOpen(false);
  };

  const saveAgency = async () => {
    const trimmedName = agencyForm.name.trim();
    const trimmedAddress = agencyForm.address.trim();
    const trimmedPhone = agencyForm.phone.trim();
    const trimmedEmail = agencyForm.email.trim();
    const trimmedDescription = agencyForm.description.trim();
    const numericSlots = Number(agencyForm.availableSlots);

    if (!trimmedName || !trimmedAddress || !trimmedPhone || !trimmedEmail) {
      setAgencyFormError(t('internships.modals.form_error'));
      return;
    }

    if (!Number.isInteger(numericSlots) || numericSlots < 0) {
      setAgencyFormError(t('internships.modals.slots_error'));
      return;
    }

    setAgencyFormError(null);
    setIsSavingAgency(true);
    try {
      const payload = {
        name: trimmedName,
        address: trimmedAddress,
        phone: trimmedPhone,
        email: trimmedEmail,
        description: trimmedDescription,
        availableSlots: numericSlots,
        available_slots: numericSlots,
      };

      if (editingAgency) {
        await apiRequest(`/api/agencies/${editingAgency.id}`, {
          method: 'PUT',
          role: currentUser.role,
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/agencies', {
          method: 'POST',
          role: currentUser.role,
          body: JSON.stringify(payload),
        });
      }

      closeAgencyModal();
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : t('internships.modals.save_error');
      setAgencyFormError(message);
      setError(message);
    } finally {
      setIsSavingAgency(false);
    }
  };

  const deleteAgency = async (agencyId: number) => {
    try {
      await apiRequest(`/api/agencies/${agencyId}`, {
        method: 'DELETE',
        role: currentUser.role,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('internships.agencies_card.delete_confirm'));
    }
  };

  const reviewByTrainer = async (userId: string, approved: boolean) => {
    try {
      await apiRequest(`/api/internships/eligibility/${userId}/trainer-review`, {
        method: 'PATCH',
        role: currentUser.role,
        body: JSON.stringify({
          approved,
          actionByName: currentUser.name,
          comment: trainerComment[userId] || '',
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('internships.validation_card.aptitude_error'));
    }
  };

  const reviewByAdmin = async (userId: string, approved: boolean) => {
    try {
      await apiRequest(`/api/internships/eligibility/${userId}/admin-review`, {
        method: 'PATCH',
        role: currentUser.role,
        body: JSON.stringify({
          approved,
          actionByName: currentUser.name,
          comment: adminComment[userId] || '',
          recommendedAgencyId: selectedAgencyByUser[userId] ? Number(selectedAgencyByUser[userId]) : null,
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('internships.validation_card.finalize_error'));
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900">
            <BriefcaseBusiness className="text-[#1e40af]" size={32} />
            {t('internships.title')}
          </h1>
          <p className="mt-1 font-medium text-slate-500">
            {t('internships.subtitle')}
          </p>
        </div>

        {roleCanManageAgencies(currentUser.role) ? (
          <Button className="flex gap-2" onClick={() => openAgencyModal()}>
            <Plus size={18} />
            {t('internships.add_agency')}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-black">{t('internships.agencies_card.title')}</CardTitle>
              <CardDescription>{t('internships.agencies_card.subtitle')}</CardDescription>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1">
              {(['all', 'available', 'full'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={cn(
                    'rounded-lg px-3 py-2 text-xs font-black uppercase tracking-widest transition-all',
                    statusFilter === filter ? 'bg-white text-[#1e40af] shadow-sm' : 'text-slate-500'
                  )}
                >
                  {t(`internships.agencies_card.filters.${filter}`)}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {loading ? (
              <div className="col-span-full rounded-2xl border border-slate-100 bg-slate-50 p-8 text-center text-slate-400">
                {t('internships.agencies_card.loading')}
              </div>
            ) : filteredAgencies.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-slate-400">
                {t('internships.agencies_card.no_agencies')}
              </div>
            ) : (
              filteredAgencies.map((agency) => (
                <motion.div
                  key={agency.id}
                  layout
                  className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-black text-slate-900">{agency.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">{agency.description}</p>
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest',
                        agency.availableSlots > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      )}
                    >
                      {agency.availableSlots > 0 ? t('internships.agencies_card.places', { count: agency.availableSlots }) : t('internships.agencies_card.full')}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <MapPin size={14} /> {agency.address}
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone size={14} /> {agency.phone}
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail size={14} /> {agency.email}
                    </p>
                  </div>

                  {roleCanManageAgencies(currentUser.role) ? (
                    <div className="mt-5 flex gap-2">
                      <Button variant="outline" className="flex-1 gap-2" onClick={() => openAgencyModal(agency)}>
                        <Pencil size={14} />
                        {t('internships.agencies_card.edit')}
                      </Button>
                      <Button
                        variant="outline"
                        className="flex-1 gap-2 border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => deleteAgency(agency.id)}
                      >
                        <Trash2 size={14} />
                        {t('internships.agencies_card.delete')}
                      </Button>
                    </div>
                  ) : null}
                </motion.div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-black">{t('internships.history_card.title')}</CardTitle>
            <CardDescription>{t('internships.history_card.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {history.slice(0, 8).map((entry) => (
              <div key={entry.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">{entry.actionByName}</p>
                <p className="text-[11px] font-black uppercase tracking-widest text-[#1e40af]">
                  {entry.actionByRole} • {entry.actionType}
                </p>
                {entry.comment ? <p className="mt-2 text-sm text-slate-500">{entry.comment}</p> : null}
                <p className="mt-2 text-[10px] text-slate-400">
                  {entry.createdAt ? new Date(entry.createdAt).toLocaleString(i18n.language === 'en' ? 'en-US' : 'fr-FR') : '-'}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-black">{t('internships.validation_card.title')}</CardTitle>
          <CardDescription>
            {t('internships.validation_card.subtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-8 text-center text-slate-400">
              {t('internships.validation_card.loading')}
            </div>
          ) : (
            eligibilities.map((item) => {
              const availableAgencies = agencies.filter((agency) => agency.availableSlots > 0 || agency.id === item.recommendedAgencyId);

              return (
                <div key={item.userId} className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-black text-slate-900">{item.studentName}</h3>
                        <StatusBadge status={item.status} t={t} />
                      </div>
                      <p className="text-sm text-slate-500">{item.formation}</p>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        {t('internships.validation_card.current_role', { role: item.currentRole === 'intern' ? t('internships.validation_card.intern') : t('internships.validation_card.student') })}
                      </p>
                      {item.recommendedAgencyName ? (
                        <p className="text-sm font-medium text-[#1e40af]">{t('internships.validation_card.recommended_agency', { name: item.recommendedAgencyName })}</p>
                      ) : null}
                    </div>

                    <div className="grid gap-3 md:grid-cols-2 lg:min-w-[460px]">
                      <ApprovalBox
                        title={t('internships.validation_card.step1_title')}
                        approved={item.approvedByTrainer}
                        rejected={item.status === 'rejected' && !item.approvedByTrainer}
                        actionLabel={t('internships.validation_card.aptitude_label')}
                        denyLabel={t('internships.validation_card.unfit_label')}
                        canAct={roleCanReviewStudents(currentUser.role)}
                        comment={trainerComment[item.userId] || item.trainerComment || ''}
                        onCommentChange={(value) => setTrainerComment((prev) => ({ ...prev, [item.userId]: value }))}
                        onApprove={() => reviewByTrainer(item.userId, true)}
                        onReject={() => reviewByTrainer(item.userId, false)}
                        t={t}
                      />

                      <ApprovalBox
                        title={t('internships.validation_card.step2_title')}
                        approved={item.approvedByAdmin}
                        rejected={item.status === 'rejected' && item.approvedByTrainer}
                        actionLabel={t('internships.validation_card.validate_label')}
                        denyLabel={t('internships.validation_card.reject_label')}
                        canAct={roleCanFinalizeInterns(currentUser.role) && item.approvedByTrainer}
                        comment={adminComment[item.userId] || item.adminComment || ''}
                        agencies={availableAgencies}
                        selectedAgencyId={selectedAgencyByUser[item.userId] || ''}
                        onAgencyChange={(value) => setSelectedAgencyByUser((prev) => ({ ...prev, [item.userId]: value }))}
                        onCommentChange={(value) => setAdminComment((prev) => ({ ...prev, [item.userId]: value }))}
                        onApprove={() => reviewByAdmin(item.userId, true)}
                        onReject={() => reviewByAdmin(item.userId, false)}
                        t={t}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <AnimatePresence>
        {agencyModalOpen ? (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={closeAgencyModal}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl rounded-[2rem] bg-white shadow-2xl"
            >
              <div className="border-b border-slate-100 p-6">
                <h3 className="text-2xl font-black text-slate-900">{editingAgency ? t('internships.modals.edit_agency_title') : t('internships.modals.new_agency_title')}</h3>
                <p className="mt-1 text-sm text-slate-500">{t('internships.modals.subtitle')}</p>
              </div>
              <div className="grid gap-4 p-6 md:grid-cols-2">
                {agencyFormError ? (
                  <div className="md:col-span-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm font-medium text-red-700">
                    {agencyFormError}
                  </div>
                ) : null}
                <Field label={t('internships.modals.name_label')}>
                  <Input value={agencyForm.name} onChange={(e) => setAgencyForm((prev) => ({ ...prev, name: e.target.value }))} />
                </Field>
                <Field label={t('internships.modals.phone_label')}>
                  <Input value={agencyForm.phone} onChange={(e) => setAgencyForm((prev) => ({ ...prev, phone: e.target.value }))} />
                </Field>
                <Field label={t('internships.modals.address_label')}>
                  <Input value={agencyForm.address} onChange={(e) => setAgencyForm((prev) => ({ ...prev, address: e.target.value }))} />
                </Field>
                <Field label={t('internships.modals.email_label')}>
                  <Input type="email" value={agencyForm.email} onChange={(e) => setAgencyForm((prev) => ({ ...prev, email: e.target.value }))} />
                </Field>
                <Field label={t('internships.modals.description_label')} className="md:col-span-2">
                  <textarea
                    value={agencyForm.description}
                    onChange={(e) => setAgencyForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="min-h-28 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
                  />
                </Field>
                <Field label={t('internships.modals.slots_label')}>
                  <Input
                    type="number"
                    min={0}
                    value={agencyForm.availableSlots}
                    onChange={(e) => setAgencyForm((prev) => ({ ...prev, availableSlots: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-6">
                <Button variant="outline" onClick={closeAgencyModal}>
                  {t('internships.modals.cancel')}
                </Button>
                <Button onClick={saveAgency} disabled={isSavingAgency}>
                  {isSavingAgency ? t('internships.modals.saving') : t('internships.modals.save')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const StatusBadge: React.FC<{ status: InternshipEligibility['status']; t: any }> = ({ status, t }) => {
  const config = ({
    pending: { label: t('internships.statuses.pending'), className: 'bg-amber-50 text-amber-700' },
    approved: { label: t('internships.statuses.approved'), className: 'bg-emerald-50 text-emerald-700' },
    rejected: { label: t('internships.statuses.rejected'), className: 'bg-red-50 text-red-700' },
  } as const)[status] || { label: t('internships.statuses.unknown'), className: 'bg-slate-100 text-slate-600' };

  return (
    <span className={cn('rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest', config.className)}>
      {config.label}
    </span>
  );
};

const ApprovalBox: React.FC<{
  title: string;
  approved: boolean;
  rejected: boolean;
  actionLabel: string;
  denyLabel: string;
  canAct: boolean;
  comment: string;
  agencies?: Agency[];
  selectedAgencyId?: string;
  onAgencyChange?: (value: string) => void;
  onCommentChange: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
  t: any;
}> = ({
  title,
  approved,
  rejected,
  actionLabel,
  denyLabel,
  canAct,
  comment,
  agencies = [],
  selectedAgencyId = '',
  onAgencyChange,
  onCommentChange,
  onApprove,
  onReject,
  t,
}) => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <div className="flex items-center justify-between">
      <p className="text-xs font-black uppercase tracking-widest text-slate-500">{title}</p>
      {approved ? (
        <ShieldCheck size={18} className="text-emerald-600" />
      ) : rejected ? (
        <CircleOff size={18} className="text-red-500" />
      ) : (
        <UserCheck size={18} className="text-amber-500" />
      )}
    </div>
    {onAgencyChange ? (
      <div className="mt-3 space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('internships.validation_card.recommended_agency_label')}</label>
        <select
          value={selectedAgencyId}
          onChange={(e) => onAgencyChange(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
          disabled={!canAct}
        >
          <option value="">{t('internships.validation_card.no_agency_option')}</option>
          {agencies.map((agency) => (
            <option key={agency.id} value={agency.id}>
              {agency.name} ({t('internships.agencies_card.places', { count: agency.availableSlots })})
            </option>
          ))}
        </select>
      </div>
    ) : null}
    <textarea
      value={comment}
      onChange={(e) => onCommentChange(e.target.value)}
      placeholder={t('internships.validation_card.comment_placeholder')}
      className="mt-3 min-h-24 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1e40af]"
      disabled={!canAct}
    />
    <div className="mt-3 flex gap-2">
      <Button className="flex-1 gap-2" disabled={!canAct} onClick={onApprove}>
        <CheckCircle2 size={14} />
        {actionLabel}
      </Button>
      <Button
        variant="outline"
        className="flex-1 gap-2 border-red-200 text-red-600 hover:bg-red-50"
        disabled={!canAct}
        onClick={onReject}
      >
        <XCircle size={14} />
        {denyLabel}
      </Button>
    </div>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({ label, children, className }) => (
  <div className={cn('space-y-2', className)}>
    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</label>
    {children}
  </div>
);
