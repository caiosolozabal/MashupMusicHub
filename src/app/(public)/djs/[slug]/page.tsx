
import { cache } from 'react';
import { doc, getDocFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { resolveDj } from '@/lib/public-djs';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import DjProfileClient from '@/components/public/DjProfileClient';

export const dynamic = 'force-dynamic';

const loadDj = cache(async (slug: string) => {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(slug)) return undefined;
  const snapshot = await getDocFromServer(doc(db, 'showcase_djs', slug));
  return resolveDj(slug, snapshot.data());
});

interface DjProfilePageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: DjProfilePageProps): Promise<Metadata> {
  const dj = await loadDj(params.slug);
  
  if (!dj) return { title: 'DJ não encontrado' };

  return {
    title: `Mashup | ${dj.nome}`,
    description: dj.resumoBooking,
    openGraph: {
      title: dj.nome,
      description: dj.resumoBooking,
      images: dj.fotoUrl ? [{ url: dj.fotoUrl }] : [],
    },
  };
}

export default async function DjProfilePage({ params }: DjProfilePageProps) {
  const dj = await loadDj(params.slug);

  if (!dj) {
    notFound();
  }

  return <DjProfileClient dj={dj} />;
}
