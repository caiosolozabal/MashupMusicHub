'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { EXPERIENCE_PACKAGES } from '@/lib/experience-packages';
import type { ExperiencePackage } from '@/lib/types';
import { Loader2, CheckCircle2, ChevronRight, ArrowLeft, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import Link from 'next/link';
import Image from 'next/image';

export default function ExperienceDetailPage() {
  const { slug } = useParams();
  const router = useRouter();
  const [pkg, setPkg] = useState<ExperiencePackage | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;

    // Listener em tempo real para os detalhes do plano
    const docRef = doc(db, 'experience_packages', slug as string);
    const unsubscribe = onSnapshot(docRef, (snap) => {
      const staticPkg = EXPERIENCE_PACKAGES.find((p) => p.slug === slug);

      if (snap.exists()) {
        setPkg({ ...staticPkg, ...snap.data() } as ExperiencePackage);
      } else if (staticPkg) {
        setPkg(staticPkg);
      } else {
        router.push('/equipamentos');
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Error loading detail:", error);
      const staticPkg = EXPERIENCE_PACKAGES.find((p) => p.slug === slug);
      if (staticPkg) setPkg(staticPkg);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [slug, router]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Carregando detalhes...</p>
      </div>
    );
  }

  if (!pkg) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative h-[40vh] md:h-[60vh] w-full overflow-hidden bg-black">
        {pkg.fotoUrl && <Image
          src={pkg.fotoUrl}
          alt={pkg.title}
          fill
          className="object-cover opacity-60"
          unoptimized
        />}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        <div className="absolute bottom-12 left-0 w-full">
          <div className="container mx-auto px-4 max-w-7xl">
            <Link href="/equipamentos" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary hover:underline mb-6">
               <ArrowLeft className="h-3.5 w-3.5" /> Voltar para pacotes
            </Link>
            <h1 className="text-5xl md:text-8xl font-black font-headline uppercase tracking-tighter italic leading-none drop-shadow-2xl text-white">
              {pkg.title}
            </h1>
            <p className="text-sm md:text-xl font-bold uppercase tracking-widest text-muted-foreground mt-4 max-w-2xl">
              {pkg.subtitle}
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-20 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">

          <div className="lg:col-span-2 space-y-12">
            <div className="space-y-6">
              <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Apresentação do Plano</h2>
              <Separator className="bg-white/10" />
              <p className="text-xl md:text-2xl font-medium leading-relaxed text-white/90 font-body italic whitespace-pre-wrap">
                {pkg.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8">
              <div className="bg-[#0f0f0f] border border-white/5 p-8 rounded-3xl space-y-6">
                <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                  <Star className="h-4 w-4 fill-primary" /> Diferenciais
                </h3>
                <div className="space-y-4">
                  {pkg.highlights.map((h, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <p className="text-sm font-bold text-white/80">{h}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#0f0f0f] border border-white/5 p-8 rounded-3xl space-y-6">
                <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                  <ChevronRight className="h-4 w-4" /> Itens Incluídos
                </h3>
                <ul className="space-y-3">
                  {pkg.includes.map((inc, i) => (
                    <li key={i} className="text-sm font-medium text-white/60 border-l-2 border-primary/30 pl-4 py-0.5">
                      {inc}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-primary p-10 rounded-[40px] text-black space-y-8 shadow-[0_0_50px_rgba(132,255,30,0.2)]">
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Consultoria Técnica</p>
                <h3 className="text-4xl font-black font-headline uppercase leading-none tracking-tighter italic">
                  Vamos levar esse setup pro seu show?
                </h3>
              </div>
              <p className="text-sm font-bold leading-relaxed">
                Nossa equipe técnica cuida de tudo: da especificação perfeita ao suporte em tempo real no dia do evento.
              </p>
              <Button asChild className="w-full bg-black text-white hover:bg-black/90 font-black uppercase text-xs tracking-widest py-8 rounded-full">
                <Link href={`/equipamentos/orcamento?estrutura=${pkg.slug}`}>Solicitar orçamento</Link>
              </Button>
              <Button asChild variant="outline" className="w-full text-black">
                <Link href="https://wa.me/5521976950231" target="_blank">
                  Falar com Especialista
                </Link>
              </Button>
              <div className="pt-4 border-t border-black/10 flex flex-col gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest opacity-40">#MASHUPAUDIOEXPERIENCE</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
