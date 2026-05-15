import { formatSupabaseError, supabase } from '@/src/lib/supabase';

export interface SubmitPreInscriptionInput {
  full_name: string;
  email?: string;
  phone: string;
  status?: 'pending' | 'accepted' | 'rejected';
  city?: string;
  district?: string;
  pack_id: string;
}

export async function submitPreInscription(formData: SubmitPreInscriptionInput) {
  // PRIORITÉ : Sync to Google Sheet first
  const gsheetUrl = import.meta.env.VITE_GOOGLE_SHEET_WEBAPP_URL;
  if (gsheetUrl) {
    fetch(gsheetUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: formData.full_name,
        email: formData.email,
        phone: formData.phone,
        city: formData.city,
        district: formData.district,
        pack: formData.pack_id,
        source: 'direct_form_priority',
      }),
    }).catch((err) => console.error('[GSheet Sync Error]', err));
  }

  const generatedId = crypto.randomUUID();
  const payload = {
    id: generatedId,
    full_name: formData.full_name,
    email: formData.email || null,
    phone: formData.phone,
    status: formData.status || 'pending',
    city: formData.city || null,
    district: formData.district || null,
    pack_id: formData.pack_id,
  };

  const { error } = await supabase.from('pre_inscriptions').insert([payload]);

  if (error) {
    throw new Error(formatSupabaseError(error, "Erreur lors de l'envoi de la pre-inscription."));
  }

  return { id: generatedId };
}
