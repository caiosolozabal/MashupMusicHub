'use client';

import { useEffect, useState, useMemo, useCallback, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { CalendarDays, List, Loader2, PlusCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, orderBy, addDoc, doc, updateDoc, runTransaction, deleteDoc, Timestamp, serverTimestamp } from 'firebase/firestore';
import type { Event, UserDetails } from '@/lib/types';
import { useAuth } from '@/hooks/useAuth';
import ScheduleCalendarView from '@/components/schedule/ScheduleCalendarView';
import ScheduleListView from '@/components/schedule/ScheduleListView';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, startOfDay, getYear, getMonth, startOfMonth, endOfMonth, isEqual } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import EventForm, { type EventFormValues } from '@/components/events/EventForm';
import EventView from '@/components/events/EventView';
import { getEventOperationalState } from '@/lib/utils';
import { useSearchParams } from 'next/navigation';


type ViewMode = 'month' | 'list';

const months = [
  { value: '0', label: 'Janeiro' }, { value: '1', label: 'Fevereiro' }, { value: '2', label: 'Março' },
  { value: '3', label: 'Abril' }, { value: '4', label: 'Maio' }, { value: '5', label: 'Junho' },
  { value: '6', label: 'Julho' }, { value: '7', label: 'Agosto' }, { value: '8', label: 'Setembro' },
  { value: '9', label: 'Outubro' }, { value: '10', label: 'Novembro' }, { value: '11', label: 'Dezembro' }
];

function ScheduleContent() {
  const { user, userDetails, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  
  const [events, setEvents] = useState<Event[]>([]);
  const [allDjs, setAllDjs] = useState<UserDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  const [selectedDjId, setSelectedDjId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date } | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(undefined);
  const [selectedYear, setSelectedYear] = useState<string | undefined>(undefined);

  const isStaff = userDetails?.role === 'admin' || userDetails?.role === 'partner';

  const VALID_YEARS = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => current - 2 + i);
  }, []);

  // Sincronizar estados iniciais com Query Params
  useEffect(() => {
    const djId = searchParams.get('djId');
    const month = searchParams.get('month');
    const year = searchParams.get('year');

    const now = new Date();
    const initialMonth = month || getMonth(now).toString();
    const initialYear = year || getYear(now).toString();
    
    setSelectedMonth(initialMonth);
    setSelectedYear(initialYear);
    setSelectedDjId(djId || 'all');
    
    const start = startOfMonth(new Date(parseInt(initialYear), parseInt(initialMonth)));
    const end = endOfMonth(new Date(parseInt(initialYear), parseInt(initialMonth)));
    
    setDateRange({ from: start, to: end });
  }, [searchParams]);

  const fetchAllData = useCallback(async () => {
    if (authLoading || !user || !userDetails) return;
    setIsLoading(true);
    try {
      let eventsQuery;
      if (userDetails.role === 'admin' || userDetails.role === 'partner') {
        eventsQuery = query(collection(db, 'events'), orderBy('data_evento', 'asc'));
      } else {
        eventsQuery = query(collection(db, 'events'), where('dj_id', '==', user.uid), orderBy('data_evento', 'asc'));
      }
      
      const eventsSnapshot = await getDocs(eventsQuery);
      const eventsList = eventsSnapshot.docs.map(docSnap => {
        const data = docSnap.data();
        if (!data.data_evento) return null;
        return {
          id: docSnap.id,
          path: docSnap.ref.path,
          ...data,
          data_evento: data.data_evento.toDate(),
          created_at: data.created_at?.toDate() || new Date(),
        } as Event;
      }).filter(Boolean) as Event[];
      setEvents(eventsList);

      if (userDetails.role === 'admin' || userDetails.role === 'partner') {
        const djsSnapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'dj'), orderBy('displayName')));
        setAllDjs(djsSnapshot.docs.map(d => ({ ...d.data(), uid: d.id } as UserDetails)));
      }
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'Erro ao carregar dados' });
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, user, userDetails, toast]);

  useEffect(() => { fetchAllData(); }, [authLoading, user, userDetails, fetchAllData]);

  useEffect(() => {
    if (selectedYear && selectedMonth) {
      const year = parseInt(selectedYear, 10);
      const month = parseInt(selectedMonth, 10);
      if (isNaN(year) || isNaN(month)) return;

      const newFrom = startOfMonth(new Date(year, month));
      const newTo = endOfMonth(new Date(year, month));

      if (!dateRange || !isEqual(dateRange.from, newFrom) || !isEqual(dateRange.to, newTo)) {
        setDateRange({ from: newFrom, to: newTo });
      }
    }
  }, [selectedMonth, selectedYear, dateRange]);

  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchesDj = selectedDjId === 'all' || e.dj_id === selectedDjId;
      const matchesSearch = !searchTerm || e.nome_evento.toLowerCase().includes(searchTerm.toLowerCase()) || (e.contratante_nome && e.contratante_nome.toLowerCase().includes(searchTerm.toLowerCase()));
      let matchesDate = true;
      if (dateRange?.from && e.data_evento) {
        matchesDate = e.data_evento >= startOfDay(dateRange.from) && (!dateRange.to || e.data_evento <= endOfMonth(dateRange.to));
      }
      return matchesDj && matchesSearch && matchesDate;
    });
  }, [events, selectedDjId, searchTerm, dateRange]);

  const handlePrevMonth = () => {
    const m = parseInt(selectedMonth || '0');
    const y = parseInt(selectedYear || '0');
    if (m === 0) {
      setSelectedMonth('11');
      setSelectedYear((y - 1).toString());
    } else {
      setSelectedMonth((m - 1).toString());
    }
  };

  const handleNextMonth = () => {
    const m = parseInt(selectedMonth || '0');
    const y = parseInt(selectedYear || '0');
    if (m === 11) {
      setSelectedMonth('0');
      setSelectedYear((y + 1).toString());
    } else {
      setSelectedMonth((m + 1).toString());
    }
  };

  const handlePaymentSubmit = async (
    payment: Pick<EventFormValues, 'status_pagamento' | 'conta_que_recebeu'>
  ) => {
    if (!selectedEvent?.id || !user || userDetails?.role !== 'dj' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ref = doc(db, 'events', selectedEvent.id);
      await runTransaction(db, async transaction => {
        const current = (await transaction.get(ref)).data();
        if (!current || current.dj_id !== user.uid || current.settlementId ||
            current.status_pagamento === 'cancelado' ||
            current.status_pagamento !== selectedEvent.status_pagamento ||
            current.conta_que_recebeu !== selectedEvent.conta_que_recebeu) {
          throw new Error('payment-conflict');
        }
        transaction.update(ref, {
          status_pagamento: payment.status_pagamento,
          conta_que_recebeu: payment.conta_que_recebeu,
          updated_at: serverTimestamp(),
        });
      });
      setIsFormOpen(false);
      toast({ title: 'Pagamento atualizado' });
      await fetchAllData();
    } catch (error) {
      const conflict = error instanceof Error && error.message === 'payment-conflict';
      toast({
        variant: 'destructive',
        title: 'Pagamento não atualizado',
        description: conflict
          ? 'Evento alterado, cancelado ou vinculado a um fechamento. Atualize a agenda e confira com a agência.'
          : 'Verifique a conexão e tente novamente. Se persistir, avise a agência.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = async (values: EventFormValues) => {
    setIsSubmitting(true);
    try {
      const data = { ...values, data_evento: Timestamp.fromDate(values.data_evento), updated_at: serverTimestamp() };
      if (selectedEvent?.id) {
        await updateDoc(doc(db, 'events', selectedEvent.id), isStaff ? data : {
          nome_evento: data.nome_evento, local: data.local, data_evento: data.data_evento,
          horario_inicio: data.horario_inicio ?? null, horario_fim: data.horario_fim ?? null,
          contratante_nome: data.contratante_nome, contratante_contato: data.contratante_contato ?? null,
          notes: data.notes ?? '', updated_at: data.updated_at,
        });
      } else {
        await addDoc(collection(db, 'events'), {
          ...data, created_at: serverTimestamp(),
          ...(!isStaff && {
            dj_id: user!.uid, dj_nome: userDetails!.displayName, valor_sinal: 0,
            conta_que_recebeu: 'agencia', status_pagamento: 'pendente', dj_costs: 0,
            costs_list: [], linkedEventId: null, linkedEventName: null,
          }),
        });
      }
      setIsFormOpen(false);
      fetchAllData();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erro ao salvar' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || !selectedMonth) return <div className="flex justify-center p-10"><Loader2 className="animate-spin h-8 w-8" /></div>;

  return (
    <div className="space-y-4">
      <Card className="shadow-lg overflow-hidden">
        <CardHeader className="p-4 sm:p-6 flex flex-row justify-between items-center">
          <div>
            <CardTitle className="text-xl sm:text-2xl">Agenda</CardTitle>
            <CardDescription className="hidden sm:block">Gestão operacional mensal.</CardDescription>
          </div>
          <div className="flex gap-1 sm:gap-2">
            <Button variant={viewMode === 'list' ? 'default' : 'outline'} onClick={() => setViewMode('list')} size="sm" className="h-8 px-2 text-xs"><List className="h-3 w-3 mr-1" />Lista</Button>
            <Button variant={viewMode === 'month' ? 'default' : 'outline'} onClick={() => setViewMode('month')} size="sm" className="h-8 px-2 text-xs"><CalendarDays className="h-3 w-3 mr-1" />Mês</Button>
            <Button onClick={() => { setSelectedEvent(null); setIsFormOpen(true); }} size="sm" className="h-8 px-2 text-xs bg-primary"><PlusCircle className="h-3 w-3 mr-1" />Novo</Button>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
              <Input 
                placeholder="Buscar evento..." 
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)} 
                className="h-9 text-xs w-full sm:w-64" 
              />
              {isStaff && (
                <Select value={selectedDjId} onValueChange={setSelectedDjId}>
                  <SelectTrigger className="h-9 text-xs w-full sm:w-48">
                    <SelectValue placeholder="Filtrar por DJ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos DJs</SelectItem>
                    {allDjs.map(dj => <SelectItem key={dj.uid} value={dj.uid}>{dj.displayName}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            <div className="flex items-center gap-2 bg-card p-1 rounded-lg border shadow-sm self-end md:self-auto">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrevMonth} disabled={isLoading}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 px-2">
                <Select value={selectedMonth} onValueChange={setSelectedMonth} disabled={isLoading}>
                  <SelectTrigger className="h-8 border-0 bg-transparent font-bold focus:ring-0 w-[110px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedYear} onValueChange={setSelectedYear} disabled={isLoading}>
                  <SelectTrigger className="h-8 border-0 bg-transparent font-bold focus:ring-0 w-[70px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VALID_YEARS.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNextMonth} disabled={isLoading}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative">
            {viewMode === 'list' ? (
              <ScheduleListView 
                events={filteredEvents} 
                allDjs={allDjs} 
                onView={e => { setSelectedEvent(e); setIsViewOpen(true); }}
                onEdit={e => { setSelectedEvent(e); setIsFormOpen(true); }}
                onDelete={e => { setSelectedEvent(e); setIsDeleteConfirmOpen(true); }}
                isDjView={userDetails?.role === 'dj'}
              />
            ) : (
              <ScheduleCalendarView events={filteredEvents} allDjs={allDjs} />
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{selectedEvent ? 'Editar Evento' : 'Novo Evento'}</DialogTitle></DialogHeader>
          {selectedEvent && getEventOperationalState(selectedEvent) === 'closed' ? (
            <div className="p-4 bg-muted rounded-md text-sm border-l-4 border-primary">
              Este evento está <strong>Encerrado</strong> operacionalmente e financeiramente. Edições estão desabilitadas para preservar o histórico.
            </div>
          ) : (
            <EventForm key={selectedEvent?.id ?? "new"} event={selectedEvent} onSubmit={handleFormSubmit} onPaymentSubmit={handlePaymentSubmit} onSuccessfulProofUpload={updated => {
              setSelectedEvent(updated);
              setEvents(previous => previous.map(item => item.id === updated.id ? updated : item));
            }} onCancel={() => setIsFormOpen(false)} isLoading={isSubmitting} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-xl"><EventView event={selectedEvent} /></DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Excluir Evento?</AlertDialogTitle><AlertDialogDescription>Ação irreversível.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction className="bg-destructive" onClick={async () => { await deleteDoc(doc(db, 'events', selectedEvent!.id)); fetchAllData(); setIsDeleteConfirmOpen(false); }}>Excluir</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10"><Loader2 className="animate-spin h-8 w-8" /></div>}>
      <ScheduleContent />
    </Suspense>
  );
}
