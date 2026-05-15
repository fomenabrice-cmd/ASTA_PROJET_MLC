import { formatSupabaseError, supabase } from '@/src/lib/supabase';

export interface FormationPack {
  id: string;
  name: string;
  description: string | null;
  duration: string | null;
  price: number | null;
  inscription_fee: number | null;
  created_at: string;
}

interface PublicPackRow {
  id: string;
  name: string;
  description: string | null;
  duration: string | null;
  price: number | null;
  inscription_fee: number | null;
  created_at: string;
}

function mapPublicPack(row: PublicPackRow): FormationPack {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    duration: row.duration,
    price: row.price,
    inscription_fee: row.inscription_fee,
    created_at: row.created_at,
  };
}

export async function getPacks(): Promise<FormationPack[]> {
  const rpc = await supabase.rpc('get_public_formation_packs');
  if (!rpc.error && Array.isArray(rpc.data)) {
    return (rpc.data as PublicPackRow[]).map(mapPublicPack);
  }

  const { data, error } = await supabase
    .from('formation_packs')
    .select('*')
    .order('created_at', { ascending: false });

  if (!error) {
    return (data || []) as FormationPack[];
  }

  throw new Error(formatSupabaseError(error, 'Impossible de charger les packs de formation.'));
}
