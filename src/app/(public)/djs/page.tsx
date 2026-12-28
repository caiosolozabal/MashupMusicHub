'use client';

import Link from 'next/link';
import Image from 'next/image';
import { AuthContext } from '@/context/AuthContext';
import DjEditor from '@/components/public/DjEditor';
import { useContext, useRef, useState, useEffect, useMemo } from 'react';
import { db } from '@/lib/firebase';
import { collection, getDocsFromServer } from 'firebase/firestore';
import { resolveDj, type PublicDj } from '@/lib/public-djs';
import { useExperiencePackage } from '@/hooks/useExperiencePackage';
import { PackageCard } from '@/components/public/PackageCard';
import { cn } from '@/lib/utils';
import { Pencil, Plus, ArrowUpRight, Star } from 'lucide-react';

function DjImage({ dj }: { dj: PublicDj }) {
  const [error, setError] = useState(!dj.fotoUrl);

  if (error) {
    const initials = dj.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    return (
      <div className="flex h-full w-full items-center justify-center bg-secondary">
        <span className="text-2xl font-bold text-primary font-headline">{initials}</span>
      </div>
    );
  }

  return (
    <Image
      src={dj.fotoUrl}
      alt={dj.nome}
      fill
      className="object-cover"
      style={{objectPosition:(dj.focusX ?? 50)+'% '+(dj.focusY ?? 50)+'%'}}
      unoptimized={true}
      onError={() => setError(true)}
    />
  );
}

export default function DjsGridPage() {
  const audioPackage = useExperiencePackage('audio-experience');
  const [isMounted, setIsMounted] = useState(false);
  const { user, role, loading } = useContext(AuthContext);
  const manage = !loading && user && (role === 'admin' || role === 'partner');
  const [editor, setEditor] = useState<PublicDj | null>();
  const [publicDjs,setPublicDjs] = useState<PublicDj[]>([]);
  const savedSlug = useRef('');
  useEffect(() => {
    if (!savedSlug.current) return;
    document.getElementById('dj-' + savedSlug.current)?.scrollIntoView({
      block: 'nearest', inline: 'center',
    });
    savedSlug.current = '';
  }, [publicDjs]);

  const [failed,setFailed] = useState(false);
  const [revision,refresh] = useState(0);
  useEffect(()=>{
    let cancelled = false;
    setFailed(false);
    getDocsFromServer(collection(db, 'showcase_djs')).then(snapshot => {
      if (cancelled) return;
      setPublicDjs(snapshot.docs
        .map(item => resolveDj(item.id, item.data()))
        .filter((dj): dj is PublicDj => !!dj)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  },[revision]);
  const [activeSlug, setActiveSlug] = useState('djingrid');
  const [selectedStyle, setSelectedStyle] = useState('Todos');

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Extrair todos os estilos únicos para os filtros
  const allStyles = useMemo(() => {
    const styles = new Set<string>();
    publicDjs.forEach(dj => dj.estilos.forEach(s => styles.add(s)));
    return ['Todos', ...Array.from(styles).sort()];
  }, [publicDjs]);

  // Filtrar DJs baseados na seleção
  const filteredDjs = useMemo(() => {
    if (selectedStyle === 'Todos') return publicDjs;
    return publicDjs.filter(dj => dj.estilos.includes(selectedStyle));
  }, [selectedStyle,publicDjs]);

  const active = filteredDjs.find(dj => dj.slug === activeSlug) ?? filteredDjs[0];
  if (!isMounted) return null;

  return (
    <div className="container mx-auto max-w-7xl px-4 py-16 sm:py-24">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-[0.2em] mb-4">
            <Star className="h-3 w-3 fill-primary" /> Curadoria Exclusiva
          </div>
          <h1 className="text-5xl font-black tracking-tighter text-foreground sm:text-7xl font-headline leading-[0.9]">
            Nosso <span className="text-primary">Elenco</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground font-body leading-relaxed">
            DJs que dominam a técnica e a leitura de pista. Do corporativo sofisticado aos festivais mais intensos.
          </p>
        </div>

        {/* Filtros Interativos */}
        <div className="flex flex-wrap gap-2">
          {allStyles.map((style) => (
            <button
              key={style}
              onClick={() => setSelectedStyle(style)}
              className={cn(
                "px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all duration-300 border",
                selectedStyle === style
                  ? "bg-primary text-black border-primary shadow-[0_0_15px_rgba(132,255,30,0.4)]"
                  : "bg-transparent text-muted-foreground border-white/10 hover:border-primary/50 hover:text-primary"
              )}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      {manage && <button type="button" onClick={()=>setEditor(null)} className="mb-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-bold text-black"><Plus size={18}/>Adicionar DJ</button>}
      {manage && editor !== undefined && <DjEditor dj={editor} onClose={()=>setEditor(undefined)} onSaved={slug=>{
        setEditor(undefined);
        savedSlug.current = slug;
        setActiveSlug(slug);
        setSelectedStyle('Todos');
        refresh(n=>n+1);
      }}/>}
      {failed && <button onClick={()=>refresh(n=>n+1)}>Falha ao carregar o elenco. Tentar novamente</button>}
      <section aria-label="Galeria de DJs" key={selectedStyle}>
        {filteredDjs.length > 1 && (
          <p className="mb-4 text-sm text-muted-foreground">
            <span className="lg:hidden">Deslize para conhecer os DJs</span>
            <span className="hidden lg:inline">Selecione um DJ para conhecer</span>
          </p>
        )}
        <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-3 lg:gap-1.5">
          {filteredDjs.map(dj => {
            const selected = active === dj;
            return (
              <article
                id={'dj-' + dj.slug}
                key={dj.slug}
                onMouseEnter={() => setActiveSlug(dj.slug)}
                className={cn(
                  'relative isolate h-[min(68svh,36rem)] min-h-[25rem] shrink-0 snap-start overflow-hidden bg-card motion-safe:transition-[flex-grow] motion-safe:duration-500 lg:basis-0',
                  filteredDjs.length === 1 ? 'w-full' : 'w-[88%] sm:w-[60%]',
                  selected ? 'lg:min-w-28 lg:grow-[4]' : 'lg:min-w-28 lg:grow'
                )}
              >
                <div className={cn('absolute inset-0 -z-10 motion-safe:transition-[filter] motion-safe:duration-500', !selected && 'lg:grayscale')}>
                  <DjImage key={dj.fotoUrl} dj={dj} />
                </div>
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <button
                  type="button"
                  aria-label={`Destacar ${dj.nome}`}
                  aria-pressed={selected}
                  onFocus={() => setActiveSlug(dj.slug)}
                  onClick={() => setActiveSlug(dj.slug)}
                  className="absolute inset-0 hidden w-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary lg:block"
                >
                  {!selected && <Plus className="absolute right-3 top-4 text-white" />}
                </button>
                {manage && (
                  <button type="button" aria-label={'Editar '+dj.nome} onClick={()=>setEditor(dj)}
                    className="absolute left-2 top-3 flex items-center gap-1 rounded-full bg-black/80 p-2 text-sm text-white hover:text-primary">
                    <Pencil size={16}/>{selected && 'Editar'}
                  </button>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-white lg:p-3">
                  <h2 className={cn('font-headline font-black tracking-tight text-4xl', selected ? 'lg:text-5xl' : 'lg:text-lg')}>
                    {dj.nome}
                  </h2>
                  <div className={cn('mt-2', !selected && 'lg:hidden')}>
                    <p className="text-sm font-semibold">{dj.estilos.join(' · ')}</p>
                    <p className="mt-2 line-clamp-3 max-w-md text-sm text-white/85">{dj.resumoBooking}</p>
                    <Link href={`/djs/${dj.slug}`} className="pointer-events-auto mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 font-bold text-black hover:bg-white">
                      Ver perfil <ArrowUpRight size={18} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      {(selectedStyle === 'Todos' || selectedStyle === 'Open Format') && (
        <div className="mt-10 max-w-sm">
          <PackageCard pkg={{ ...audioPackage, images: [audioPackage.fotoUrl] }} />
        </div>
      )}
    </div>
  );
}
