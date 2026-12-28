
'use client';

import { useState, useEffect, useMemo } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { useAuth } from '@/hooks/useAuth';
import { EXPERIENCE_PACKAGES } from '@/lib/experience-packages';
import type { ExperiencePackage } from '@/lib/types';
import ExperiencePackageCard from '@/components/public/ExperiencePackageCard';
import ExperienceEditDialog from '@/components/public/ExperienceEditDialog';
import { Star, Loader2 } from 'lucide-react';

export default function ExperienceGridPage() {
  const { userDetails } = useAuth();
  const [isMounted, setIsMounted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [packagesFromDB, setPackagesFromDB] = useState<ExperiencePackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [editingPkg, setEditingPkg] = useState<ExperiencePackage | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const isAdmin = !failed && (userDetails?.role === 'admin' || userDetails?.role === 'partner');

  useEffect(() => {
    setIsMounted(true);

    // Listener em tempo real para os pacotes na vitrine
    const q = query(collection(db, 'experience_packages'), orderBy('title', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ ...doc.data(), slug: doc.id } as ExperiencePackage));
      setPackagesFromDB(list);
      setIsLoading(false);
    }, (err) => {
      setFailed(true);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Mescla os dados do banco com os estáticos
  const displayPackages = useMemo(() => {
    return EXPERIENCE_PACKAGES.map(staticPkg => {
      const dbPkg = packagesFromDB.find(p => p.slug === staticPkg.slug);
      return dbPkg ? { ...staticPkg, ...dbPkg } : staticPkg;
    });
  }, [packagesFromDB]);

  if (!isMounted) return null;

  return (
    <div className="container mx-auto max-w-7xl px-4 py-16 sm:py-24">
      <div className="mb-16 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-[0.2em] mb-4">
            <Star className="h-3 w-3 fill-primary" /> Mashup Audio Experience
          </div>
          <h1 className="text-5xl font-black tracking-tighter text-foreground sm:text-7xl font-headline leading-[0.9]">
            Som, Luz e <span className="text-primary">Impacto</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground font-body leading-relaxed">
            Soluções completas de sonorização e estruturas visuais para transformar seu evento em uma experiência inesquecível.
          </p>
        </div>
      </div>

      {failed && <p role="alert">Não foi possível carregar os pacotes atualizados. Exibindo o catálogo padrão.</p>}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Carregando vitrine...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {displayPackages.map((pkg, index) => (
            <div
              key={pkg.slug}
              className="animate-in fade-in slide-in-from-bottom-4 duration-500"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <ExperiencePackageCard
                pkg={pkg}
                isAdmin={isAdmin}
                onEdit={(p) => { setEditingPkg(p); setIsEditDialogOpen(true); }}
              />
            </div>
          ))}
        </div>
      )}

      <ExperienceEditDialog
        isOpen={isEditDialogOpen}
        onClose={() => { setEditingPkg(null); setIsEditDialogOpen(false); }}
        pkg={editingPkg}
      />
    </div>
  );
}
