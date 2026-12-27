import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sendMentionNotifications } from '../lib/mentions';
import type { EventKind, PlannerEvent } from '../types';
import { MentionInput } from './MentionField';
import { MentionText } from './MentionText';

interface PlannerViewProps {
  events: PlannerEvent[];
  loading: boolean;
}

const KIND_LABELS: Record<EventKind, { label: string; color: string }> = {
  cita: { label: 'Cita', color: 'bg-[#FDEBF2] text-[#C44675]' },
  aniversario: { label: 'Aniversario', color: 'bg-[#F2EFFE] text-[#5B4EA0]' },
  plan: { label: 'Plan', color: 'bg-[#EAF4FD] text-[#356C9E]' },
  tarea: { label: 'Tarea', color: 'bg-[#E9F7F1] text-[#2F7C5D]' },
};

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PlannerView({ events, loading }: PlannerViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedKey, setSelectedKey] = useState(toDateKey(today));

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [kind, setKind] = useState<EventKind>('cita');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const calendarCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        key: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [cursor]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, PlannerEvent[]>();
    for (const ev of events) {
      const arr = map.get(ev.dateKey) ?? [];
      arr.push(ev);
      map.set(ev.dateKey, arr);
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedKey) ?? [];

  async function addEvent(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    const cleanTitle = title.trim().slice(0, 120);
    const cleanNotes = notes.trim().slice(0, 1000);
    try {
      const ref = await addDoc(collection(db, 'plannerEvents'), {
        visibility: 'workspace',
        authorId: user.uid,
        title: cleanTitle,
        dateKey: selectedKey,
        time: time.trim().slice(0, 10),
        kind,
        notes: cleanNotes,
        done: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await sendMentionNotifications({
        text: `${cleanTitle} ${cleanNotes}`.trim(),
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'planner',
        sourceLabel: `Planner: ${cleanTitle.slice(0, 35)}`,
        targetId: ref.id,
      });
      setTitle('');
      setTime('');
      setNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'plannerEvents');
    } finally {
      setSaving(false);
    }
  }

  async function toggleDone(ev: PlannerEvent) {
    try {
      await updateDoc(doc(db, 'plannerEvents', ev.id), {
        done: !ev.done,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `plannerEvents/${ev.id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#F2DCE5]">
        <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
          Agenda compartida
        </p>
        <h1 className="font-display text-3xl font-bold text-[#2A1F26]">Calendario y Planner</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <section className="lg:col-span-7 bg-white border border-[#F2DCE5] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-[#2A1F26]">
              {MONTHS_ES[cursor.getMonth()]} {cursor.getFullYear()}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                aria-label="Mes anterior"
                className="p-1.5 hover:bg-[#FFF0F5] rounded-lg cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}
                className="px-2.5 py-1 text-xs font-medium text-[#B84872] hover:bg-[#FFF0F5] rounded-lg cursor-pointer"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                aria-label="Mes siguiente"
                className="p-1.5 hover:bg-[#FFF0F5] rounded-lg cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-mono text-[#8C6A7B] mb-2">
            {DAYS_ES.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty_${idx}`} className="aspect-square" />;
              const count = eventsByDate.get(cell.key)?.length ?? 0;
              const isSelected = cell.key === selectedKey;
              const isToday = cell.key === toDateKey(today);
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedKey(cell.key)}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E86F9A] border-[#E86F9A] text-white font-bold'
                      : isToday
                        ? 'bg-[#FFF0F5] border-[#E86F9A]/50 text-[#B84872] font-semibold'
                        : 'bg-[#FFFDFB] border-[#F7E8EE] text-[#3C2D36] hover:bg-[#FFF5F8]'
                  }`}
                >
                  <span className="text-xs tabular-nums">{cell.day}</span>
                  {count > 0 && (
                    <span className={`text-[9px] font-mono ${isSelected ? 'text-white/90' : 'text-[#E86F9A]'}`}>
                      {count} plan{count > 1 ? 'es' : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Daily Agenda */}
        <section className="lg:col-span-5 bg-[#FFF9FB] border border-[#F2DCE5] rounded-2xl p-5 space-y-4">
          <div>
            <p className="text-[11px] font-mono text-[#8C6A7B]">{selectedKey}</p>
            <h2 className="font-display font-bold text-lg text-[#2A1F26]">
              Planes del día
            </h2>
          </div>

          {loading ? (
            <p className="text-xs text-[#8C6A7B]">Cargando agenda...</p>
          ) : selectedEvents.length === 0 ? (
            <p className="text-xs text-[#7D6472] py-4">
              No hay eventos guardados para esta fecha.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {selectedEvents.map((ev) => (
                <li key={ev.id} className="bg-white border border-[#F2DCE5] rounded-xl p-3 flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => void toggleDone(ev)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      ev.done ? 'bg-[#E86F9A] border-[#E86F9A] text-white' : 'border-[#D6BFC9]'
                    }`}
                  >
                    {ev.done && <Check className="w-3 h-3" strokeWidth={2.5} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${KIND_LABELS[ev.kind].color}`}>
                        {KIND_LABELS[ev.kind].label}
                      </span>
                      {ev.time && <span className="text-[11px] font-mono text-[#8C6A7B]">{ev.time}</span>}
                    </div>
                    <p className={`text-sm font-semibold mt-1 ${ev.done ? 'line-through text-[#9A8490]' : 'text-[#2A1F26]'}`}>
                      <MentionText text={ev.title} />
                    </p>
                    {ev.notes && (
                      <p className="text-xs text-[#6E5A65] mt-0.5">
                        <MentionText text={ev.notes} />
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => openProfilePreview(ev.authorId)}
                      className="mt-1 text-[10.5px] font-medium text-[#9A7F8D] hover:text-[#D94D81] hover:underline cursor-pointer"
                    >
                      por {profiles.find((p) => p.uid === ev.authorId)?.displayName || 'Integrante'}
                    </button>
                  </div>
                  {ev.authorId === user?.uid && (
                    <button
                      type="button"
                      onClick={() => void deleteDoc(doc(db, 'plannerEvents', ev.id))}
                      className="text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                      aria-label="Borrar evento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={(e) => void addEvent(e)} className="pt-3 border-t border-[#F2DCE5] space-y-2.5">
            <MentionInput
              required
              maxLength={120}
              value={title}
              onValueChange={setTitle}
              placeholder="Añadir plan o fecha especial... (usa @ para mencionar)"
              className="w-full px-3 py-2 text-sm bg-white border border-[#F2DCE5] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
              />
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as EventKind)}
                className="px-3 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
              >
                <option value="cita">Cita</option>
                <option value="aniversario">Aniversario</option>
                <option value="plan">Plan</option>
                <option value="tarea">Tarea</option>
              </select>
            </div>
            <MentionInput
              maxLength={1000}
              value={notes}
              onValueChange={setNotes}
              placeholder="Notas opcionales... (usa @ para mencionar)"
              className="w-full px-3 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Guardar en {selectedKey}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
