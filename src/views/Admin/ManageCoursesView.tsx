import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Eye,
  EyeOff,
  ToggleLeft,
  ToggleRight,
  Loader2,
  Filter,
  MoreVertical,
  CheckCircle2,
  XCircle,
  BookOpen,
  Tag,
  Clock,
  Layers,
  DollarSign,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { cn, formatFCFA } from '@/src/lib/utils';
import {
  fetchShopCourses,
  saveShopCourse,
  toggleShopCourseVisibility,
  toggleShopCourseStatus,
} from '@/src/services/astaService';
import { ShopCourse } from '@/src/types/asta';
import { useNotifications } from '@/src/context/NotificationContext';

export const ManageCoursesView: React.FC = () => {
  const { t } = useTranslation();
  const [courses, setCourses] = useState<ShopCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ShopCourse | null>(null);
  const { addNotification } = useNotifications();

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    shortDescription: '',
    fullDescription: '',
    priceFcfa: 0,
    category: '',
    durationLabel: '',
    levelLabel: '',
    thumbnailUrl: '',
    isActive: true,
    isVisibleInShop: true,
  });

  const loadCourses = async () => {
    setLoading(true);
    try {
      const data = await fetchShopCourses();
      setCourses(data);
    } catch (error) {
      addNotification({
        title: t('manage_courses.notifications.error_title'),
        message: t('manage_courses.notifications.load_error'),
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const handleOpenModal = (course?: ShopCourse) => {
    if (course) {
      setEditingCourse(course);
      setFormData({
        title: course.title,
        slug: course.slug || '',
        shortDescription: course.shortDescription || '',
        fullDescription: course.fullDescription || '',
        priceFcfa: course.priceFcfa,
        category: course.category || '',
        durationLabel: course.durationLabel || '',
        levelLabel: course.levelLabel || '',
        thumbnailUrl: course.thumbnailUrl || '',
        isActive: course.isActive,
        isVisibleInShop: course.isVisibleInShop,
      });
    } else {
      setEditingCourse(null);
      setFormData({
        title: '',
        slug: '',
        shortDescription: '',
        fullDescription: '',
        priceFcfa: 0,
        category: '',
        durationLabel: '',
        levelLabel: '',
        thumbnailUrl: '',
        isActive: true,
        isVisibleInShop: true,
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || formData.priceFcfa <= 0) {
      addNotification({
        title: t('manage_courses.notifications.validation_title'),
        message: t('manage_courses.notifications.validation_message'),
        type: 'warning',
      });
      return;
    }

    try {
      await saveShopCourse({
        id: editingCourse?.id,
        ...formData,
      });
      addNotification({
        title: t('manage_courses.notifications.success_title'),
        message: editingCourse ? t('manage_courses.notifications.update_success') : t('manage_courses.notifications.create_success'),
        type: 'success',
      });
      setIsModalOpen(false);
      loadCourses();
    } catch (error) {
      addNotification({
        title: t('manage_courses.notifications.error_title'),
        message: t('manage_courses.notifications.save_error'),
        type: 'error',
      });
    }
  };

  const handleToggleVisibility = async (course: ShopCourse) => {
    try {
      await toggleShopCourseVisibility(course.id, !course.isVisibleInShop);
      setCourses(courses.map(c => c.id === course.id ? { ...c, isVisibleInShop: !c.isVisibleInShop } : c));
      addNotification({
        title: t('manage_courses.notifications.visibility_title'),
        message: t('manage_courses.notifications.visibility_message', { status: !course.isVisibleInShop ? t('manage_courses.filters.visible') : t('manage_courses.filters.hidden') }),
        type: 'info',
      });
    } catch (error) {
      addNotification({
        title: t('manage_courses.notifications.error_title'),
        message: t('manage_courses.notifications.visibility_error'),
        type: 'error',
      });
    }
  };

  const handleToggleStatus = async (course: ShopCourse) => {
    try {
      await toggleShopCourseStatus(course.id, !course.isActive);
      setCourses(courses.map(c => c.id === course.id ? { ...c, isActive: !c.isActive } : c));
      addNotification({
        title: t('manage_courses.notifications.status_title'),
        message: t('manage_courses.notifications.status_message', { status: !course.isActive ? t('users.filters.active') : t('users.filters.inactive') }),
        type: 'info',
      });
    } catch (error) {
      addNotification({
        title: t('manage_courses.notifications.error_title'),
        message: t('manage_courses.notifications.status_error'),
        type: 'error',
      });
    }
  };

  const filteredCourses = courses.filter(course =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    course.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('manage_courses.title')}</h2>
          <p className="font-medium text-slate-500">{t('manage_courses.subtitle')}</p>
        </div>

        <Button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-6 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-blue-200 hover:bg-blue-700"
        >
          <Plus size={20} />
          {t('manage_courses.actions.add_course')}
        </Button>
      </div>

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-white p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                placeholder={t('manage_courses.filters.search_placeholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="rounded-xl border-slate-200 text-slate-600">
                <Filter size={18} className="mr-2" />
                {t('users.filters.label')}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-20">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="p-20 text-center">
              <BookOpen className="mx-auto mb-4 h-12 w-12 text-slate-200" />
              <p className="text-slate-500">{t('manage_courses.no_courses')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.course')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.price')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.category')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.status')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.visibility')}</th>
                    <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-500 text-right">{t('users.table.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.map((course) => (
                    <tr key={course.id} className="group border-b border-slate-50 transition-colors hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                            <img
                              src={course.thumbnailUrl || `https://picsum.photos/seed/${course.id}/100/100`}
                              alt={course.title}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{course.title}</p>
                            <p className="text-xs text-slate-500 line-clamp-1">{course.shortDescription || t('manage_courses.details.no_short_desc')}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-black text-slate-900">{formatFCFA(course.priceFcfa)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          {course.category || t('manage_courses.filters.general')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleToggleStatus(course)}
                          className={cn(
                            "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-widest transition-all",
                            course.isActive 
                              ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100" 
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          )}
                        >
                          {course.isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {course.isActive ? t('users.filters.active') : t('users.filters.inactive')}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleToggleVisibility(course)}
                          className={cn(
                            "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-widest transition-all",
                            course.isVisibleInShop 
                              ? "bg-blue-50 text-blue-600 hover:bg-blue-100" 
                              : "bg-amber-50 text-amber-600 hover:bg-amber-100"
                          )}
                        >
                          {course.isVisibleInShop ? <Eye size={12} /> : <EyeOff size={12} />}
                          {course.isVisibleInShop ? t('manage_courses.filters.visible') : t('manage_courses.filters.hidden')}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenModal(course)}
                            className="h-8 w-8 rounded-lg p-0 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Edit2 size={16} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 rounded-lg p-0 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          >
                            <MoreVertical size={16} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Ajout/Modif */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-6">
                <h3 className="text-xl font-black text-slate-900">
                  {editingCourse ? t('manage_courses.modals.edit_title') : t('manage_courses.modals.add_title')}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                >
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="max-h-[70vh] overflow-y-auto p-8">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_title')} *</label>
                    <div className="relative">
                      <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        required
                        type="text"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                        placeholder={t('manage_courses.modals.placeholder_title')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_slug')}</label>
                    <input
                      type="text"
                      value={formData.slug}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                      className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 px-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                      placeholder={t('manage_courses.modals.placeholder_slug')}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_price')} *</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        required
                        type="number"
                        min="0"
                        value={formData.priceFcfa}
                        onChange={(e) => setFormData({ ...formData, priceFcfa: Number(e.target.value) })}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.table.category')}</label>
                    <div className="relative">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="text"
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                        placeholder={t('manage_courses.modals.placeholder_category')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_duration')}</label>
                    <div className="relative">
                      <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="text"
                        value={formData.durationLabel}
                        onChange={(e) => setFormData({ ...formData, durationLabel: e.target.value })}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                        placeholder={t('manage_courses.modals.placeholder_duration')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_level')}</label>
                    <div className="relative">
                      <Layers className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="text"
                        value={formData.levelLabel}
                        onChange={(e) => setFormData({ ...formData, levelLabel: e.target.value })}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                        placeholder={t('manage_courses.modals.placeholder_level')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_short_desc')}</label>
                    <textarea
                      value={formData.shortDescription}
                      onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                      className="w-full rounded-xl border-slate-200 bg-slate-50 p-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                      rows={2}
                      placeholder={t('manage_courses.modals.placeholder_short_desc')}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_full_desc')}</label>
                    <textarea
                      value={formData.fullDescription}
                      onChange={(e) => setFormData({ ...formData, fullDescription: e.target.value })}
                      className="w-full rounded-xl border-slate-200 bg-slate-50 p-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                      rows={4}
                      placeholder={t('manage_courses.modals.placeholder_full_desc')}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-500">{t('manage_courses.modals.label_thumbnail')}</label>
                    <input
                      type="url"
                      value={formData.thumbnailUrl}
                      onChange={(e) => setFormData({ ...formData, thumbnailUrl: e.target.value })}
                      className="w-full rounded-xl border-slate-200 bg-slate-50 py-3 px-4 text-sm transition-all focus:ring-2 focus:ring-blue-500"
                      placeholder="https://..."
                    />
                  </div>

                  <div className="flex items-center gap-8 md:col-span-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                        className="text-blue-600 transition-colors"
                      >
                        {formData.isActive ? <ToggleRight size={32} /> : <ToggleLeft size={32} className="text-slate-300" />}
                      </button>
                      <span className="text-sm font-bold text-slate-700">{t('manage_courses.modals.is_active')}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, isVisibleInShop: !formData.isVisibleInShop })}
                        className="text-blue-600 transition-colors"
                      >
                        {formData.isVisibleInShop ? <ToggleRight size={32} /> : <ToggleLeft size={32} className="text-slate-300" />}
                      </button>
                      <span className="text-sm font-bold text-slate-700">{t('manage_courses.modals.is_visible')}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-10 flex items-center justify-end gap-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-xl px-8 font-bold text-slate-500"
                  >
                    {t('manage_courses.actions.cancel')}
                  </Button>
                  <Button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-10 py-6 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-blue-200 hover:bg-blue-700"
                  >
                    {editingCourse ? t('manage_courses.actions.update') : t('manage_courses.actions.create')}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
