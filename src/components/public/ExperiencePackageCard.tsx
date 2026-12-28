
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowRight, Edit } from 'lucide-react';
import type { ExperiencePackage } from '@/lib/types';

interface ExperiencePackageCardProps {
  pkg: ExperiencePackage;
  isAdmin?: boolean;
  onEdit?: (pkg: ExperiencePackage) => void;
}

export default function ExperiencePackageCard({ pkg, isAdmin, onEdit }: ExperiencePackageCardProps) {
  return (
    <div className="group relative flex flex-col h-full bg-card rounded-[32px] border border-white/5 overflow-hidden transition-all duration-500 hover:border-primary/50 hover:shadow-[0_0_40px_rgba(132,255,30,0.1)]">

      {isAdmin && onEdit && (
        <button
          onClick={(e) => {
            e.preventDefault();
            onEdit(pkg);
          }}
          className="absolute top-4 right-4 z-20 h-10 w-10 rounded-full bg-primary text-black flex items-center justify-center shadow-xl hover:scale-110 transition-transform"
        >
          <Edit className="h-5 w-5" />
        </button>
      )}

      <div className="relative aspect-[4/5] w-full overflow-hidden">
        {pkg.fotoUrl && <Image
          src={pkg.fotoUrl}
          alt={pkg.title}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-110"
          unoptimized
        />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/20 to-transparent" />

        <div className="absolute bottom-6 left-6 right-6">
          <h3 className="text-3xl font-black font-headline text-white uppercase italic tracking-tighter leading-none mb-2">
            {pkg.title}
          </h3>
          <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">
            {pkg.subtitle}
          </p>
        </div>
      </div>

      <div className="p-8 flex flex-col flex-1">
        <p className="text-sm text-muted-foreground font-body leading-relaxed line-clamp-3 mb-8">
          {pkg.description}
        </p>

        <div className="mt-auto pt-6 border-t border-white/5">
          <Button asChild className="w-full bg-primary text-black font-black uppercase text-[10px] tracking-widest py-6 rounded-full hover:bg-primary/90 transition-all">
            <Link href={`/equipamentos/${pkg.slug}`}>
              Ver Detalhes <ArrowRight className="ml-2 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
