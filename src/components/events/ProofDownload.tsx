'use client';

import { getBlob, ref } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import type { EventFile } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

export function ProofDownload({proof}: {proof: EventFile}) {
  const {toast} = useToast();
  const download = async () => {
    try {
      const file = ref(storage, proof.storagePath || proof.url);
      if (file.bucket !== storage.app.options.storageBucket) throw Error();
      const url = URL.createObjectURL(await getBlob(file));
      const link = document.createElement('a');
      link.href = url;
      link.download = proof.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast({variant: 'destructive', title: 'Falha ao baixar o comprovante. Confira seu acesso.'});
    }
  };
  return <button type="button" onClick={download} className="text-sm text-primary hover:underline truncate">{proof.name}</button>;
}
