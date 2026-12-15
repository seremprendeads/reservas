import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Clock, Calendar as CalendarIcon, Users, CheckCircle } from 'lucide-react';
import { supabase, AvailabilitySetting, BlockedDate, Booking, Settings } from '../lib/supabase';
import { useBooking } from '../contexts/BookingContext';
import { useBusiness } from '../contexts/BusinessContext';
import { toLocalDateString } from '../lib/calendar-utils';

const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

// ─── Formulario lista de espera ───────────────────────────────────────────────
function WaitingListForm({ selectedDate, onClose }: { selectedDate: Date; onClose: () => void }) {
  const { business } = useBusiness();
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [horario, setHorario] = useState('');
  const [servicio, setServicio] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!nombre.trim() || nombre.trim().length < 3) e.nombre = 'El nombre es obligatorio (mínimo 3 caracteres)';
    if (!telefono.trim()) e.telefono = 'El teléfono es obligatorio';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email)) e.email = 'Email inválido';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('waiting_list').insert({
        business_id: business?.id,
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        fecha_deseada: toLocalDateString(selectedDate),
        horario_deseado: horario || null,
        servicio: servicio.trim() || null,
        estado: 'pendiente',
      });
      if (error) throw error;
      setSuccess(true);
    } catch (err) {
      console.error(err);
      setErrors({ submit: 'Error al guardar. Intentá de nuevo.' });
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="py-10 text-center">
        <div className="flex items-center justify-center w-20 h-20 mx-auto mb-5 rounded-full bg-booking-primary-light">
          <CheckCircle className="w-10 h-10 text-booking-primary" />
        </div>
        <h3 className="mb-2 text-xl font-bold text-gray-800 font-display">¡Listo!</h3>
        <p className="mb-6 text-gray-600">
          Te agregamos a la lista de espera. Te avisaremos si se libera un horario.
        </p>
        <button onClick={onClose} className="px-8 py-3.5 font-semibold text-white transition-all duration-200 bg-booking-primary rounded-xl hover:bg-booking-primary-hover">
          Volver al calendario
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-booking-primary-light">
          <Users className="w-5 h-5 text-booking-primary" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-800 font-display">Lista de espera</h3>
          <p className="text-sm text-gray-500">
            {selectedDate.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      {errors.submit && (
        <div className="p-3 mb-4 text-sm text-red-700 border border-red-200 bg-red-50 rounded-xl">{errors.submit}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1.5 text-sm font-medium text-gray-700">Nombre completo *</label>
          <input type="text" value={nombre} onChange={e => setNombre(e.target.value)}
            placeholder="Juan Pérez"
            className={`w-full px-4 h-12 border-2 rounded-xl focus:outline-none transition-all duration-200 ${errors.nombre ? 'border-red-300' : 'border-gray-200 focus:border-booking-primary'}`} />
          {errors.nombre && <p className="mt-1 text-xs text-red-500">{errors.nombre}</p>}
        </div>
        <div>
          <label className="block mb-1.5 text-sm font-medium text-gray-700">Teléfono *</label>
          <input type="tel" value={telefono} onChange={e => setTelefono(e.target.value)}
            placeholder="+54 11 1234-5678"
            className={`w-full px-4 h-12 border-2 rounded-xl focus:outline-none transition-all duration-200 ${errors.telefono ? 'border-red-300' : 'border-gray-200 focus:border-booking-primary'}`} />
          {errors.telefono && <p className="mt-1 text-xs text-red-500">{errors.telefono}</p>}
        </div>
        <div>
          <label className="block mb-1.5 text-sm font-medium text-gray-700">Email *</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="juan@email.com"
            className={`w-full px-4 h-12 border-2 rounded-xl focus:outline-none transition-all duration-200 ${errors.email ? 'border-red-300' : 'border-gray-200 focus:border-booking-primary'}`} />
          {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
        </div>
        <div>
          <label className="block mb-1.5 text-sm font-medium text-gray-700">Horario deseado <span className="text-gray-400">(opcional)</span></label>
          <input type="time" value={horario} onChange={e => setHorario(e.target.value)}
            className="w-full px-4 h-12 transition-all duration-200 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-booking-primary" />
        </div>
        <div>
          <label className="block mb-1.5 text-sm font-medium text-gray-700">Servicio <span className="text-gray-400">(opcional)</span></label>
          <input type="text" value={servicio} onChange={e => setServicio(e.target.value)}
            placeholder="Ej: Consulta, limpieza, etc."
            className="w-full px-4 h-12 transition-all duration-200 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-booking-primary" />
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose}
            className="flex-1 py-3.5 font-semibold text-gray-700 transition-all duration-200 bg-gray-100 rounded-xl hover:bg-gray-200">
            Cancelar
          </button>
          <button type="submit" disabled={loading}
            className="flex-1 py-3.5 font-semibold text-white transition-all duration-200 bg-booking-primary rounded-xl hover:bg-booking-primary-hover disabled:opacity-50">
            {loading ? 'Guardando...' : 'Anotarme'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Calendario principal ─────────────────────────────────────────────────────
export function Calendar() {
  const { setDate, setTime, setStep, bookingData } = useBooking();
  const { business } = useBusiness();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [availability, setAvailability] = useState<AvailabilitySetting[]>([]);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [bookedSlots, setBookedSlots] = useState<Map<string, Set<string>>>(new Map());
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const [showWaitingForm, setShowWaitingForm] = useState(false);

  useEffect(() => { if (business?.id) loadData(); }, [business?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selectedDate) {
      generateTimeSlots(selectedDate);
      setShowWaitingForm(false); // reset al cambiar fecha
    }
  }, [selectedDate, availability, bookedSlots]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadData = async () => {
    if (!business?.id) return;
    try {
      const [availRes, blockedRes, settingsRes] = await Promise.all([
        supabase.from('availability_settings').select('*').eq('business_id', business.id),
        supabase.from('blocked_dates').select('*').eq('business_id', business.id),
        supabase.from('settings').select('*').eq('business_id', business.id).maybeSingle(),
      ]);

      if (availRes.data) setAvailability(availRes.data);
      if (blockedRes.data) setBlockedDates(blockedRes.data.map((b: BlockedDate) => b.date));
      if (settingsRes.data) setSettings(settingsRes.data);

      // Antes esto leia la tabla bookings con la anon key. Ahora pasa por
      // public-booked-slots, que devuelve unicamente fecha y hora ocupadas,
      // sin ningun dato del cliente que reservo. El corte "desde hoy" ahora
      // lo aplica el servidor.
      const { data: slotsRes } = await supabase.functions.invoke('public-booked-slots', {
        body: { business_id: business.id },
      });

      if (slotsRes?.slots) {
        const bookingMap = new Map<string, Set<string>>();
        slotsRes.slots.forEach((booking: Pick<Booking, 'booking_date' | 'booking_time'>) => {
  const date = booking.booking_date;
  const times = bookingMap.get(date) || new Set();
  // Normalizar formato HH:MM:SS → HH:MM
  times.add(booking.booking_time.slice(0, 5));
  bookingMap.set(date, times);
});
        setBookedSlots(bookingMap);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateTimeSlots = (date: Date) => {
    const dayOfWeek = date.getDay();
    const daySettings = availability.find(a => a.day_of_week === dayOfWeek);

    if (!daySettings || !daySettings.is_active) {
      setAvailableTimeSlots([]);
      return;
    }

    const slots: string[] = [];
    const [startH, startM] = daySettings.start_time.split(':').map(Number);
    const [endH, endM] = daySettings.end_time.split(':').map(Number);
    const startMinutes = startH * 60 + (startM || 0);
    const endMinutes = endH * 60 + (endM || 0);
    const duration = settings?.slot_duration_minutes || 60;

    for (let m = startMinutes; m < endMinutes; m += duration) {
      const hours = Math.floor(m / 60);
      const minutes = m % 60;
      const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      slots.push(timeString);
    }

    const dateStr = toLocalDateString(date);
    const bookedTimes = bookedSlots.get(dateStr) || new Set();
    setAvailableTimeSlots(slots.filter(slot => !bookedTimes.has(slot)));
  };

  const isDateAvailable = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) return false;
    const dateStr = toLocalDateString(date);
    if (blockedDates.includes(dateStr)) return false;
    const dayOfWeek = date.getDay();
    const daySettings = availability.find(a => a.day_of_week === dayOfWeek);
    return daySettings?.is_active === true;
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    return { daysInMonth: lastDay.getDate(), startingDay: firstDay.getDay() };
  };

  const handleDateClick = (date: Date) => {
    if (!isDateAvailable(date)) return;
    setSelectedDate(date);
    setDate(date);
    setTime('');
  };

  const handleContinue = () => {
    if (bookingData.date && bookingData.time) setStep('form');
  };

  const renderCalendar = () => {
    const { daysInMonth, startingDay } = getDaysInMonth(currentMonth);
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < startingDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-9" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const available = isDateAvailable(date);
      const isSelected = selectedDate && date.toDateString() === selectedDate.toDateString();

      days.push(
        <button key={day} onClick={() => handleDateClick(date)} disabled={!available}
          className={`h-9 w-full rounded-lg text-sm font-medium transition-all duration-200
            ${available
              ? isSelected
                ? 'bg-booking-primary text-white shadow-lg scale-105'
                : 'hover:bg-booking-primary-light text-gray-700'
              : 'text-gray-300 cursor-not-allowed'
            }`}>
          {day}
        </button>
      );
    }
    return days;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-12 h-12 border-b-2 rounded-full animate-spin border-booking-primary" />
      </div>
    );
  }

    return (
      <div className="max-w-4xl px-4 mx-auto sm:px-0 overflow-hidden">
      <div className="mb-8 text-center">
        <h2 className="mb-2 text-2xl font-bold text-booking-main-title sm:text-3xl font-display">Selecciona fecha y hora</h2>
        <p className="text-sm text-booking-main-description sm:text-base">Elige un día disponible y luego selecciona el horario</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 sm:gap-8">
        {/* Calendario */}
          <div className="p-4 bg-white shadow-[0_8px_30px_rgba(0,0,0,.05)] rounded-2xl sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
              className="p-2 transition-all duration-200 rounded-xl hover:bg-gray-100">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <h3 className="text-base font-semibold text-gray-800 sm:text-xl font-display">
              {MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </h3>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
              className="p-2 transition-all duration-200 rounded-xl hover:bg-gray-100">
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {DAYS_SHORT.map((day, i) => (
              <div key={i} className="py-2 text-xs font-medium text-center text-gray-500">{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">{renderCalendar()}</div>

          <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-gray-500">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-booking-primary" /><span>Seleccionado</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-gray-100 rounded" /><span>Disponible</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-gray-200 rounded opacity-50" /><span>No disponible</span></div>
          </div>
        </div>

        {/* Horarios / Lista de espera */}
        <div className="p-6 bg-white shadow-[0_8px_30px_rgba(0,0,0,.05)] rounded-2xl sm:p-8">
          {showWaitingForm && selectedDate ? (
            <WaitingListForm
              selectedDate={selectedDate}
              onClose={() => setShowWaitingForm(false)}
            />
          ) : (
            <>
              <div className="flex items-center gap-2.5 mb-6">
                <Clock className="w-6 h-6 text-booking-primary" />
                <h3 className="text-xl font-semibold text-gray-800 font-display">Horarios disponibles</h3>
              </div>

              {selectedDate ? (
                availableTimeSlots.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-6">
                    {availableTimeSlots.map((time) => {
                      const isSelected = bookingData.time === time;
                      return (
                        <button key={time} onClick={() => setTime(time)}
                          className={`py-3 px-4 rounded-xl text-lg font-medium transition-all duration-200
                            ${isSelected ? 'bg-booking-primary text-white shadow-lg' : 'bg-gray-100 text-gray-700 hover:bg-booking-primary-light'}`}>
                          {time}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  // No hay horarios disponibles → mostrar lista de espera
                  <div className="py-10 text-center">
                    <div className="flex items-center justify-center mx-auto mb-5 rounded-full w-16 h-16 bg-booking-primary-light">
                      <CalendarIcon className="w-8 h-8 text-booking-primary" />
                    </div>
                    <p className="mb-2 font-medium text-gray-800">No hay turnos disponibles para esta fecha</p>
                    <p className="mb-6 text-sm text-gray-500">Podés anotarte en la lista de espera y te avisamos si se libera un horario.</p>
                    <button
                      onClick={() => setShowWaitingForm(true)}
                      className="flex items-center gap-2 px-6 py-3.5 mx-auto font-semibold text-white transition-all duration-200 bg-booking-primary rounded-xl hover:bg-booking-primary-hover"
                    >
                      <Users className="w-5 h-5" />
                      Unirme a la lista de espera
                    </button>
                  </div>
                )
              ) : (
                <div className="py-12 text-center">
                  <CalendarIcon className="w-14 h-14 mx-auto mb-4 text-gray-300" />
                  <p className="text-gray-500">Selecciona una fecha para ver los horarios</p>
                </div>
              )}

              {selectedDate && availableTimeSlots.length > 0 && (
                <div className="pt-4 border-t">
                  <div className="flex items-center gap-2 mb-4 text-gray-600">
                    <CalendarIcon className="w-5 h-5" />
                    <span>{selectedDate.toLocaleDateString('es-AR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
                  {bookingData.time && (
                    <div className="flex items-center gap-2 mb-4 text-gray-600">
                      <Clock className="w-5 h-5" />
                      <span>{bookingData.time} hs</span>
                    </div>
                  )}
                </div>
              )}

              <button onClick={handleContinue} disabled={!bookingData.date || !bookingData.time}
                className={`w-full py-4 rounded-xl text-lg font-semibold transition-all duration-300
                  ${bookingData.date && bookingData.time
                    ? 'bg-booking-primary text-white hover:bg-booking-primary-hover shadow-lg hover:shadow-xl'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}>
                Continuar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}