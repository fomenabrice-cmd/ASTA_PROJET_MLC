import React, { useMemo, useState, useEffect } from 'react';
import { Check, Lock, Plus, RotateCcw, Settings2, Save, Loader2, CheckCircle2, AlertTriangle, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import {
  VIEW_CATALOG,
  createDefaultRoleAccessSettings,
  loadRoleAccessSettings,
  saveRoleAccessSettings,
  saveRoleAccessToSupabase,
  fetchRoleAccessFromSupabase,
  fetchRoleAssignableProfiles,
  assignCustomRoleToProfile,
  type RoleAccessSettings,
  type RoleAssignableProfile,
} from '@/src/lib/roleAccess';
import { motion, AnimatePresence } from 'framer-motion';

interface AssignmentTarget {
  profile: RoleAssignableProfile;
  nextRoleKey: string | null;
}

export const RoleSettingsView: React.FC = () => {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<RoleAccessSettings>(() => loadRoleAccessSettings());
  const [selectedRole, setSelectedRole] = useState<string>(settings.roles[0]?.key || 'superadmin');
  const [newRoleLabel, setNewRoleLabel] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showConfirmSave, setShowConfirmSave] = useState(false);
  const [profiles, setProfiles] = useState<RoleAssignableProfile[]>([]);
  const [assignmentDrafts, setAssignmentDrafts] = useState<Record<string, string>>({});
  const [isProfilesLoading, setIsProfilesLoading] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignmentTarget, setAssignmentTarget] = useState<AssignmentTarget | null>(null);

  useEffect(() => {
    const sync = async () => {
      setIsProfilesLoading(true);
      try {
        const [remoteSettings, remoteProfiles] = await Promise.all([
          fetchRoleAccessFromSupabase(),
          fetchRoleAssignableProfiles(),
        ]);

        setSettings(remoteSettings);
        setProfiles(remoteProfiles);
        setAssignmentDrafts(
          remoteProfiles.reduce<Record<string, string>>((acc, profile) => {
            acc[profile.id] = profile.customRoleKey || '';
            return acc;
          }, {})
        );
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : t('settings.errors.load_failed'));
      } finally {
        setIsProfilesLoading(false);
      }
    };

    void sync();
  }, []);

  const selectedVisibility = useMemo(() => new Set(settings.visibility[selectedRole] || []), [selectedRole, settings.visibility]);

  const persist = (next: RoleAccessSettings, message: string) => {
    setSettings(next);
    saveRoleAccessSettings(next);
    setFeedback(message);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleSaveToDatabase = async () => {
    setIsLoading(true);
    try {
      await saveRoleAccessToSupabase(settings);
      setFeedback(t('settings.notifications.save_success'));
      setShowSuccess(true);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t('settings.errors.save_failed'));
    } finally {
      setIsLoading(false);
      setShowConfirmSave(false);
    }
  };

  const toggleView = (viewId: (typeof VIEW_CATALOG)[number]['id']) => {
    const current = new Set(settings.visibility[selectedRole] || []);
    if (current.has(viewId)) {
      current.delete(viewId);
    } else {
      current.add(viewId);
    }

    persist(
      {
        ...settings,
        visibility: {
          ...settings.visibility,
          [selectedRole]: Array.from(current),
        },
      },
      t('settings.notifications.local_visibility_updated')
    );
  };

  const handleAddRole = () => {
    const trimmedLabel = newRoleLabel.trim();
    if (!trimmedLabel) {
      return;
    }

    const normalizedKey = trimmedLabel
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!normalizedKey) {
      return;
    }

    if (settings.roles.some((role) => role.key === normalizedKey)) {
      setFeedback(t('settings.errors.role_exists'));
      return;
    }

    const nextSettings: RoleAccessSettings = {
      roles: [...settings.roles, { key: normalizedKey, label: trimmedLabel, builtin: false }],
      visibility: {
        ...settings.visibility,
        [normalizedKey]: ['dashboard', 'myprofile'],
      },
    };

    persist(nextSettings, t('settings.notifications.role_added_locally'));
    setSelectedRole(normalizedKey);
    setNewRoleLabel('');
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultRoleAccessSettings();
    persist(defaults, t('settings.notifications.reset_defaults'));
    setSelectedRole(defaults.roles[0]?.key || 'superadmin');
  };

  const openAssignmentModal = (profile: RoleAssignableProfile) => {
    const nextRoleKey = assignmentDrafts[profile.id] || null;
    if ((profile.customRoleKey || null) === nextRoleKey) {
      setFeedback(t('settings.errors.no_role_change'));
      return;
    }
    setAssignmentTarget({ profile, nextRoleKey });
  };

  const handleConfirmAssignment = async () => {
    if (!assignmentTarget) {
      return;
    }

    setIsAssigning(true);
    try {
      await assignCustomRoleToProfile(assignmentTarget.profile.id, assignmentTarget.nextRoleKey);
      setProfiles((current) =>
        current.map((profile) =>
          profile.id === assignmentTarget.profile.id
            ? { ...profile, customRoleKey: assignmentTarget.nextRoleKey }
            : profile
        )
      );
      setAssignmentDrafts((current) => ({
        ...current,
        [assignmentTarget.profile.id]: assignmentTarget.nextRoleKey || '',
      }));
      setFeedback(
        assignmentTarget.nextRoleKey
          ? t('settings.notifications.role_assigned')
          : t('settings.notifications.role_reset')
      );
      setAssignmentTarget(null);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : t('settings.errors.assign_failed'));
    } finally {
      setIsAssigning(false);
    }
  };

  const availableRoleOptions = useMemo(
    () => [
      { key: '', label: t('settings.labels.default_role') },
      ...settings.roles.map((role) => ({ key: role.key, label: role.builtin ? t(`users.roles.${role.key}`) : role.label })),
    ],
    [settings.roles, t]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="flex items-center gap-3 text-3xl font-black text-slate-900">
            <Settings2 className="text-blue-600" size={30} />
            {t('settings.title')}
          </h2>
          <p className="text-slate-500">{t('settings.subtitle')}</p>
        </div>
        <Button variant="outline" onClick={handleResetDefaults} className="gap-2 border-slate-200">
          <RotateCcw size={16} />
          {t('settings.actions.reset_defaults')}
        </Button>
      </div>

      <AnimatePresence>
        {feedback ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
          >
            {feedback}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-black text-slate-900">{t('settings.sections.role_catalog')}</h3>
          <p className="mt-1 text-sm text-slate-500">{t('settings.sections.role_catalog_subtitle')}</p>

          <div className="mt-5 space-y-3">
            {settings.roles.map((role) => (
              <button
                key={role.key}
                onClick={() => setSelectedRole(role.key)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                  selectedRole === role.key ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>
                  <p className="font-bold">{role.builtin ? t(`users.roles.${role.key}`) : role.label}</p>
                  <p className="text-xs uppercase tracking-widest text-slate-400">{role.key}</p>
                </div>
                {role.builtin ? <Lock size={16} className="text-slate-400" /> : <Check size={16} className="text-emerald-500" />}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">{t('settings.actions.add_role')}</p>
            <div className="mt-3 flex gap-3">
              <Input value={newRoleLabel} onChange={(event) => setNewRoleLabel(event.target.value)} placeholder={t('settings.actions.add_role_placeholder')} />
              <Button onClick={handleAddRole} className="gap-2">
                <Plus size={16} />
                {t('common.actions.add')}
              </Button>
            </div>
          </div>
        </section>

        <section className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">{t('settings.sections.visible_pages')}</h3>
              <p className="text-sm text-slate-500">
                {t('settings.labels.active_role')}: <span className="font-bold text-blue-600">{settings.roles.find((role) => role.key === selectedRole)?.builtin ? t(`users.roles.${selectedRole}`) : (settings.roles.find((role) => role.key === selectedRole)?.label || selectedRole)}</span>
              </p>
            </div>
            <Button
              onClick={() => setShowConfirmSave(true)}
              disabled={isLoading}
              className="gap-2 bg-slate-900 text-white hover:bg-slate-800"
            >
              {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
              {t('settings.actions.save_to_db')}
            </Button>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {VIEW_CATALOG.map((view) => {
              const checked = selectedVisibility.has(view.id);
              return (
                <button
                  key={view.id}
                  onClick={() => toggleView(view.id)}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                    checked ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="font-semibold">{t(`settings.views.${view.id}`)}</p>
                    <p className="text-xs uppercase tracking-widest text-slate-400">{view.id}</p>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                      checked ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {checked ? t('common.status.online').split(' ')[0].toUpperCase() : t('common.status.offline').split(' ')[0].toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-3 text-lg font-black text-slate-900">
              <Users size={20} className="text-blue-600" />
              {t('settings.sections.role_assignment')}
            </h3>
            <p className="text-sm text-slate-500">{t('settings.sections.role_assignment_subtitle')}</p>
          </div>
          {isProfilesLoading ? <span className="text-sm font-semibold text-slate-400">{t('settings.loading_users')}</span> : null}
        </div>

        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200">
          <div className="hidden grid-cols-[1.2fr_0.8fr_1fr_auto] gap-4 bg-slate-50 px-5 py-4 text-xs font-black uppercase tracking-widest text-slate-400 md:grid">
            <span>{t('users.table.user')}</span>
            <span>{t('settings.labels.system_role')}</span>
            <span>{t('settings.labels.custom_role')}</span>
            <span>{t('users.table.actions')}</span>
          </div>

          <div className="divide-y divide-slate-100">
            {profiles.map((profile) => (
              <div key={profile.id} className="grid gap-4 px-5 py-4 md:grid-cols-[1.2fr_0.8fr_1fr_auto] md:items-center">
                <div>
                  <p className="font-bold text-slate-900">{profile.fullName}</p>
                  <p className="text-sm text-slate-500">{profile.email}</p>
                </div>

                <div>
                  <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {t(`users.roles.${profile.baseRole}`)}
                  </span>
                </div>

                <div>
                  <select
                    value={assignmentDrafts[profile.id] ?? profile.customRoleKey ?? ''}
                    onChange={(event) =>
                      setAssignmentDrafts((current) => ({
                        ...current,
                        [profile.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {availableRoleOptions.map((role) => (
                      <option key={`${profile.id}-${role.key || 'system'}`} value={role.key}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-start md:justify-end">
                  <Button
                    onClick={() => openAssignmentModal(profile)}
                    disabled={isAssigning || (assignmentDrafts[profile.id] ?? '') === (profile.customRoleKey ?? '')}
                    className="gap-2"
                  >
                    {isAssigning && assignmentTarget?.profile.id === profile.id ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                    {t('settings.actions.assign')}
                  </Button>
                </div>
              </div>
            ))}

            {!isProfilesLoading && profiles.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                {t('settings.no_users_found')}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {showConfirmSave ? (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <AlertTriangle size={26} />
              </div>
              <h4 className="text-xl font-black text-slate-900">{t('settings.modals.confirm_save_title')}</h4>
              <p className="mt-2 text-sm text-slate-500">
                {t('settings.modals.confirm_save_subtitle')}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <Button variant="outline" onClick={() => setShowConfirmSave(false)}>
                  {t('common.actions.cancel')}
                </Button>
                <Button onClick={() => void handleSaveToDatabase()} disabled={isLoading} className="gap-2 bg-slate-900 text-white hover:bg-slate-800">
                  {isLoading ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  {t('settings.actions.confirm_save')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {assignmentTarget ? (
          <div className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                <Users size={26} />
              </div>
              <h4 className="text-xl font-black text-slate-900">{t('settings.modals.confirm_assignment_title')}</h4>
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                <p>
                  {t('users.table.user')}: <span className="font-bold text-slate-900">{assignmentTarget.profile.fullName}</span>
                </p>
                <p>
                  {t('users.labels.email')}: <span className="font-medium text-slate-800">{assignmentTarget.profile.email}</span>
                </p>
                <p>
                  {t('settings.labels.new_role')}: <span className="font-bold text-blue-600">{availableRoleOptions.find((role) => role.key === (assignmentTarget.nextRoleKey || ''))?.label || t('settings.labels.default_role')}</span>
                </p>
              </div>
              <p className="mt-4 text-sm text-slate-500">
                {t('settings.modals.confirm_assignment_subtitle')}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <Button variant="outline" onClick={() => setAssignmentTarget(null)} disabled={isAssigning}>
                  {t('common.actions.cancel')}
                </Button>
                <Button onClick={() => void handleConfirmAssignment()} disabled={isAssigning} className="gap-2 bg-slate-900 text-white hover:bg-slate-800">
                  {isAssigning ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  {t('settings.actions.confirm_assignment')}
                </Button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showSuccess && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl"
            >
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-xl font-black text-slate-900">{t('settings.modals.success_title')}</h4>
              <p className="mt-2 text-slate-500">{t('settings.modals.success_subtitle')}</p>
              <Button onClick={() => setShowSuccess(false)} className="mt-6 w-full">
                {t('common.actions.close')}
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
