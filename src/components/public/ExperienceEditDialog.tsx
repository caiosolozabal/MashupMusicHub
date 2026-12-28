'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { db, storage } from '@/lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Loader2, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { ExperiencePackage } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

const schema = z.object({
  title: z.string().min(1, 'Título é obrigatório'),
  subtitle: z.string().min(1, 'Subtítulo é obrigatório'),
  description: z.string().min(1, 'Descrição é obrigatória'),
  fotoUrl: z.union([z.literal(''), z.string().url('URL de imagem inválida')]),
  highlights: z.array(z.string()).min(1, 'Adicione pelo menos um diferencial'),
  includes: z.array(z.string()).min(1, 'Adicione pelo menos um item incluído'),
});

type FormData = z.infer<typeof schema>;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pkg: ExperiencePackage | null;
}

export default function ExperienceEditDialog({ isOpen, onClose, pkg }: Props) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const highlights = watch('highlights') || [];
  const includes = watch('includes') || [];
  const fotoUrl = watch('fotoUrl');

  useEffect(() => {
    if (pkg && isOpen) {
      reset({
        title: pkg.title,
        subtitle: pkg.subtitle,
        description: pkg.description,
        fotoUrl: pkg.fotoUrl,
        highlights: pkg.highlights || [],
        includes: pkg.includes || [],
      });
    }
  }, [pkg, isOpen, reset]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pkg) return;

    if (!file.type.startsWith('image/') || file.size >= 10 * 1024 * 1024) {
      toast({variant: 'destructive', title: 'Escolha uma imagem com menos de 10 MB.'});
      return;
    }
    setIsUploading(true);
    const path = `showcase/packages/${pkg.slug}/${Date.now()}-${file.name}`;
    const fileRef = storageRef(storage, path);

    try {
      const uploadTask = uploadBytesResumable(fileRef, file);
      const snapshot = await uploadTask;
      const url = await getDownloadURL(snapshot.ref);
      setValue('fotoUrl', url);
      toast({ title: 'Imagem enviada!' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro no upload', description: error.message });
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    if (!pkg) return;
    setIsSubmitting(true);

    try {
      const pkgRef = doc(db, 'experience_packages', pkg.slug);
      const updateData = {
        ...data,
        slug: pkg.slug,
        updatedAt: serverTimestamp(),
      };

      await setDoc(pkgRef, updateData, { merge: true });

      toast({ title: 'Pacote atualizado com sucesso!' });
      onClose();
    } catch (e: any) {
      const permissionError = new FirestorePermissionError({
        path: `experience_packages/${pkg.slug}`,
        operation: 'write',
        requestResourceData: data,
      });
      errorEmitter.emit('permission-error', permissionError);
      toast({variant: 'destructive', title: 'Não foi possível salvar o pacote.'});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl uppercase italic tracking-tighter">
            Editar Plano: {pkg?.title}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Título do Plano</Label>
                <Input {...register('title')} />
                {errors.title && <p className="text-[10px] text-destructive font-bold uppercase">{errors.title.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Subtítulo</Label>
                <Input {...register('subtitle')} />
                {errors.subtitle && <p className="text-[10px] text-destructive font-bold uppercase">{errors.subtitle.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Texto de Apresentação (Página Interna)</Label>
                <Textarea {...register('description')} className="min-h-[120px]" />
                {errors.description && <p className="text-[10px] text-destructive font-bold uppercase">{errors.description.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Imagem de Capa</Label>
                <div className="flex items-center gap-4">
                  {fotoUrl && (
                    <div className="h-16 w-16 rounded-lg overflow-hidden border bg-muted">
                      <img src={fotoUrl} alt="Preview" className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 relative">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                      className="cursor-pointer"
                    />
                    {isUploading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/50">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-primary">
                    Diferenciais (Highlights)
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[9px] font-black uppercase tracking-widest"
                    onClick={() => setValue('highlights', [...highlights, ''])}
                  >
                    <Plus className="h-3 w-3 mr-1" /> ADICIONAR
                  </Button>
                </div>
                <div className="space-y-2">
                  {highlights.map((h, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={h}
                        onChange={(e) => {
                          const newH = [...highlights];
                          newH[i] = e.target.value;
                          setValue('highlights', newH);
                        }}
                        className="text-xs h-8"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => {
                          const newH = highlights.filter((_, idx) => idx !== i);
                          setValue('highlights', newH);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {errors.highlights && <p className="text-[10px] text-destructive font-bold uppercase">{errors.highlights.message}</p>}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-primary">
                    Itens Incluídos
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[9px] font-black uppercase tracking-widest"
                    onClick={() => setValue('includes', [...includes, ''])}
                  >
                    <Plus className="h-3 w-3 mr-1" /> ADICIONAR
                  </Button>
                </div>
                <div className="space-y-2">
                  {includes.map((inc, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={inc}
                        onChange={(e) => {
                          const newI = [...includes];
                          newI[i] = e.target.value;
                          setValue('includes', newI);
                        }}
                        className="text-xs h-8"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => {
                          const newI = includes.filter((_, idx) => idx !== i);
                          setValue('includes', newI);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {errors.includes && <p className="text-[10px] text-destructive font-bold uppercase">{errors.includes.message}</p>}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-6 border-t gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploading} className="min-w-[140px] bg-primary text-black font-black uppercase text-[10px] tracking-widest">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
