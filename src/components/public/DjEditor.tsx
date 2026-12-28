'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { resolveDj, type PublicDj } from '@/lib/public-djs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Props = {
  dj: PublicDj | null;
  onClose: () => void;
  onSaved: (slug: string) => void;
};

export default function DjEditor({ dj, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [x, setX] = useState(dj?.focusX ?? 50);
  const [y, setY] = useState(dj?.focusY ?? 50);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState(dj?.fotoUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remove, setRemove] = useState(false);
  const [slug, setSlug] = useState(dj?.slug ?? '');
  const [custom, setCustom] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!file) { setPreview(dj?.fotoUrl); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, dj]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const destination = doc(db, 'showcase_djs', slug);
      const field = (key: string) => String(data[key] ?? '').trim();
      const profile: PublicDj = {
        slug, nome: field('name'), resumoBooking: field('summary'), bioLonga: field('bio'),
        estilos: field('styles').split(',').map(s => s.trim()).filter(Boolean),
        instagramHandle: field('instagram').replace(/^@/, ''), presskitUrl: field('presskit'),
        fotoUrl: dj?.fotoUrl ?? '', focusX: x, focusY: y,
      };
      if (!remove) {
        if (!profile.nome || !profile.estilos.length || !profile.resumoBooking || !profile.bioLonga)
          throw Error('Preencha nome, estilos, resumo e biografia.');
        if (profile.presskitUrl && new URL(profile.presskitUrl).protocol !== 'https:')
          throw Error('Use um link HTTPS para o presskit.');
        if (file) {
          const target = ref(storage, 'showcase/djs/' + slug + '/' + crypto.randomUUID());
          await uploadBytes(target, file);
          profile.fotoUrl = await getDownloadURL(target);
        }
      }
      await runTransaction(db, async transaction => {
        const current = resolveDj(slug, (await transaction.get(destination)).data());
        if (!dj && current) throw Error('Este endereço já está em uso.');
        if (dj && !current) throw Error('Este DJ já foi excluído.');
        if (remove) {
          transaction.update(destination, { archived: true, updatedAt: serverTimestamp() });
        } else {
          transaction.set(destination, { ...profile, archived: false, updatedAt: serverTimestamp() }, { merge: true });
        }
      });
      onSaved(remove ? '' : slug);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="editor-title" onCancel={e => busy ? e.preventDefault() : onClose()}
      className="theme-neon m-auto w-[94vw] max-w-3xl rounded-2xl border border-white/15 bg-background p-5 text-foreground backdrop:bg-black/80">
      <h2 id="editor-title" className="mb-5 text-2xl font-bold">{dj ? 'Editar DJ' : 'Adicionar DJ'}</h2>
      <form onSubmit={submit} noValidate={remove}>
        <fieldset disabled={busy} hidden={remove} className={remove ? 'hidden' : 'grid gap-5 text-sm sm:grid-cols-2'}>
          <div className="space-y-3">
            <div className="aspect-[4/5] overflow-hidden rounded-lg bg-muted">
              {preview && <img src={preview} alt="Prévia do enquadramento" className="h-full w-full object-cover" style={{objectPosition:x+'% '+y+'%'}} />}
            </div>
            <label className="block">Foto até 5 MB
              <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                const next = e.target.files?.[0];
                const invalid = next && (next.size > 5242880 || !['image/jpeg','image/png','image/webp'].includes(next.type));
                e.target.setCustomValidity(invalid ? 'Escolha JPG, PNG ou WebP de até 5 MB.' : '');
                e.target.reportValidity();
                setFile(invalid ? undefined : next);
              }}/>
            </label>
            <label className="block">Horizontal
              <input className="block w-full accent-primary" type="range" value={x} onChange={e=>setX(+e.target.value)}/>
            </label>
            <label className="block">Vertical
              <input className="block w-full accent-primary" type="range" value={y} onChange={e=>setY(+e.target.value)}/>
            </label>
            <Button type="button" variant="outline" onClick={()=>{setX(50);setY(50);}}>Centralizar foto</Button>
            <p className="text-xs text-muted-foreground">O ajuste aparece no eixo em que a foto é recortada. O recorte varia com a largura da tela.</p>
          </div>
          <div className="space-y-3 [&>label]:block">
            <label>Nome artístico<Input required maxLength={160} name="name" defaultValue={dj?.nome} onChange={e=>{
              if (!dj && !custom) setSlug(e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100));
            }}/></label>
            <label>Endereço em /djs/<Input required readOnly={!!dj} pattern="[a-zA-Z0-9_\-]+" maxLength={128} value={slug} onChange={e=>{setCustom(true);setSlug(e.target.value);}}/></label>
            <label>Estilos separados por vírgula<Input required name="styles" defaultValue={dj?.estilos.join(', ')}/></label>
            <label>Resumo para a galeria<Textarea required maxLength={1000} name="summary" defaultValue={dj?.resumoBooking}/></label>
            <label>Biografia<Textarea required maxLength={10000} name="bio" defaultValue={dj?.bioLonga}/></label>
            <label>Instagram<Input name="instagram" maxLength={100} defaultValue={dj?.instagramHandle}/></label>
            <label>Presskit<Input type="url" name="presskit" defaultValue={dj?.presskitUrl}/></label>
          </div>
        </fieldset>
        {remove && <p>Excluir {dj?.nome} do elenco e retirar o perfil público? A conta e os eventos serão preservados.</p>}
        {error && <p role="alert" className="mt-3 text-red-400">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {dj && !remove && <Button disabled={busy} type="button" variant="destructive" className="mr-auto" onClick={()=>{setError('');setRemove(true);}}>Excluir DJ</Button>}
          <Button type="button" disabled={busy} variant="outline" onClick={()=>remove ? setRemove(false) : onClose()}>Cancelar</Button>
          <Button disabled={busy} variant={remove?'destructive':'default'} type="submit">{busy?'Aguarde…':remove?'Confirmar exclusão':'Salvar e publicar'}</Button>
        </div>
      </form>
    </dialog>
  );
}
