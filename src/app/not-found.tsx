import Link from 'next/link';

export const metadata = { title: 'Página não encontrada | Mashup Music Hub' };

export default function NotFound() {
  return (
    <section className="theme-neon flex min-h-screen min-h-[100dvh] flex-col items-center justify-center gap-5 bg-background px-6 text-center text-foreground">
      <p className="text-sm font-bold tracking-widest text-primary">404</p>
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço pode estar incorreto ou a página pode ter sido removida.</p>
      <Link className="rounded-md bg-primary px-5 py-3 font-bold text-black" href="/djs">Ver elenco de DJs</Link>
      <Link className="underline" href="/">Ir para a página inicial</Link>
    </section>
  );
}
