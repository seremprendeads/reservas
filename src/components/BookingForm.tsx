import { useState } from 'react';
import { User, Phone, Mail, ArrowLeft, AlertCircle, Tag, Loader2 } from 'lucide-react';
import { useBooking } from '../contexts/BookingContext';
import { supabase, Settings } from '../lib/supabase';
import { useBusiness } from '../contexts/BusinessContext';
import { toLocalDateString } from '../lib/calendar-utils';
import { useEffect } from 'react';

export function BookingForm() {
  const { bookingData, setCustomerInfo, setStep, setPaymentInfo, setPaymentStatus } = useBooking();
  const { business } = useBusiness();
  const [name, setName] = useState(bookingData.name);
  const [phone, setPhone] = useState(bookingData.phone);
  const [email, setEmail] = useState(bookingData.email);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);

  // Codigo de promocion. El descuento lo calcula el servidor sobre el precio
  // real; aca solo se muestra. Solo tiene sentido si el negocio cobra online.
  const [paymentEnabled, setPaymentEnabled] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; name: string; discount_amount: number; final_amount: number; free: boolean } | null>(null);

  useEffect(() => {
    if (!business?.slug) return;
    supabase.functions
      .invoke('public-payment-enabled', { body: { business_slug: business.slug } })
      .then(({ data }) => setPaymentEnabled(!!data?.enabled))
      .catch(() => setPaymentEnabled(false));
  }, [business?.slug]);

  const readFunctionError = async (err: unknown, fallback: string): Promise<string> => {
    const ctx = (err as { context?: Response } | null)?.context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const b = await ctx.clone().json();
        if (b?.error) return b.error;
      } catch { /* sin body JSON */ }
    }
    return fallback;
  };

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code || !business?.slug) return;
    setPromoLoading(true);
    setPromoError('');
    try {
      const { data, error } = await supabase.functions.invoke('validate-promo', {
        body: { business_slug: business.slug, code, scope: 'reservas', service_id: bookingData.service?.id },
      });
      if (error) throw new Error(await readFunctionError(error, 'No pudimos validar el código. Intentá de nuevo.'));
      if (!data?.valid) {
        setAppliedPromo(null);
        setPromoError(data?.message || 'Código inválido o vencido');
        return;
      }
      setAppliedPromo({
        code: data.code, name: data.name,
        discount_amount: data.discount_amount, final_amount: data.final_amount, free: !!data.free,
      });
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'No pudimos validar el código');
    } finally {
      setPromoLoading(false);
    }
  };

  useEffect(() => {
    if (business?.id) loadSettings();
  }, [business?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadSettings = async () => {
    if (!business?.id) return;
    const { data } = await supabase.from('settings').select('*').eq('business_id', business.id).maybeSingle();
    if (data) setSettings(data);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'El nombre es obligatorio';
    } else if (name.trim().length < 3) {
      newErrors.name = 'El nombre debe tener al menos 3 caracteres';
    }

    const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,4}[-\s.]?[0-9]{1,9}$/;
    if (!phone.trim()) {
      newErrors.phone = 'El celular es obligatorio';
    } else if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
      newErrors.phone = 'Ingresa un numero de celular valido';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      newErrors.email = 'El email es obligatorio';
    } else if (!emailRegex.test(email)) {
      newErrors.email = 'Ingresa un email valido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;
    if (!settings || !business?.id) return;

    setCustomerInfo(name, phone, email);
    setLoading(true);

    try {
      const dateStr = toLocalDateString(bookingData.date!);

      const bookingRes = await supabase.rpc('generate_booking_code', { p_business_id: business.id });

      if (bookingRes.error) {
        throw new Error('Error al generar codigo de reserva');
      }

      const bookingCode = bookingRes.data;

      const { error: insertError } = await supabase
        .from('bookings')
        .insert({
          business_id: business.id,
          booking_code: bookingCode,
          customer_name: name,
          customer_phone: phone,
          customer_email: email,
          booking_date: dateStr,
          booking_time: bookingData.time,
          payment_status: 'pending',
          booking_status: 'pending',
          amount: bookingData.amount,
        });

      if (insertError) {
        if (insertError.code === '23505') {
          throw new Error('Ese horario ya fue reservado por otra persona. Elegí otro horario.');
        }
        throw new Error('Error al crear la reserva');
      }

      // ¿Este profesional tiene Mercado Pago conectado? Si no, la reserva queda
      // pendiente y el la confirma desde el panel, sin pantalla de pago.
      const { data: payRes } = await supabase.functions.invoke('public-payment-enabled', {
        body: { business_slug: business.slug },
      });

      if (!payRes?.enabled) {
        setPaymentInfo('', bookingCode, bookingData.amount, bookingData.currency);
        setPaymentStatus('pending');
        setStep('confirmation');
        return;
      }

      const { data: preference, error: prefError } = await supabase.functions.invoke('create-payment', {
        body: {
          business_slug: business.slug,
          bookingCode,
          amount: bookingData.amount,
          email,
          name,
          service_id: bookingData.service?.id,
          promo_code: appliedPromo?.code,
        },
      });

      if (prefError || !preference) {
        throw new Error(await readFunctionError(prefError, 'Error al crear preferencia de pago'));
      }

      // Descuento del 100%: el servidor ya confirmó la reserva, no hay pago.
      if (preference.free) {
        setPaymentInfo('', bookingCode, 0, bookingData.currency);
        setPaymentStatus('approved');
        setStep('confirmation');
        return;
      }

      // El preference_id lo persiste create-payment (service_role): el browser
      // con la anon key no tiene UPDATE en bookings (RLS). No reintroducir el
      // UPDATE directo: fallaria en silencio y agregarla como policy abriria
      // modificaciones de estados/montos de reservas ajenas.

      setPaymentInfo(preference.id, bookingCode, appliedPromo ? appliedPromo.final_amount : bookingData.amount, bookingData.currency);
      setStep('payment');
    } catch (error) {
      console.error('Error:', error);
      const message = error instanceof Error && error.message
        ? error.message
        : 'Error al procesar la reserva. Intenta nuevamente.';
      setErrors({ submit: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4">
      <button
        onClick={() => setStep('calendar')}
        className="flex items-center gap-2 text-booking-muted hover:text-booking-primary mb-6 transition-all duration-200"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver</span>
      </button>

      <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,.05)] p-8">
        <h2 className="text-2xl font-bold text-booking-main-title mb-2 font-display">Tus datos</h2>
        <p className="text-booking-main-description mb-8">
          Completa tu informacion para confirmar la reserva
        </p>

        <div className="bg-booking-primary-light rounded-xl p-5 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-booking-primary rounded-full flex items-center justify-center">
              <span className="text-white font-bold">
                {bookingData.date?.getDate()}
              </span>
            </div>
            <div>
              <p className="font-medium text-gray-800">
                {bookingData.date?.toLocaleDateString('es-AR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </p>
              <p className="text-sm text-gray-600">{bookingData.time} hs</p>
            </div>
          </div>
        </div>

        {errors.submit && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-red-700">{errors.submit}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nombre completo
            </label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Juan Perez"
                className={`w-full pl-12 pr-4 h-12 rounded-xl border-2 transition-all duration-200 text-lg
                  ${errors.name
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-gray-200 focus:border-booking-primary focus:ring-booking-primary'
                  } focus:outline-none focus:ring-2`}
              />
            </div>
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Celular
            </label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+54 11 1234-5678"
                className={`w-full pl-12 pr-4 h-12 rounded-xl border-2 transition-all duration-200 text-lg
                  ${errors.phone
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-gray-200 focus:border-booking-primary focus:ring-booking-primary'
                  } focus:outline-none focus:ring-2`}
              />
            </div>
            {errors.phone && (
              <p className="text-red-500 text-sm mt-1">{errors.phone}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="juan@email.com"
                className={`w-full pl-12 pr-4 h-12 rounded-xl border-2 transition-all duration-200 text-lg
                  ${errors.email
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-gray-200 focus:border-booking-primary focus:ring-booking-primary'
                  } focus:outline-none focus:ring-2`}
              />
            </div>
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email}</p>
            )}
          </div>

          {bookingData.amount > 0 && paymentEnabled && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ¿Tenés un código de descuento?
              </label>
              {appliedPromo ? (
                <div className="flex items-center justify-between rounded-xl border-2 border-booking-primary px-4 h-12">
                  <span className="flex items-center gap-2 font-semibold text-gray-800">
                    <Tag className="w-4 h-4 text-booking-primary" />{appliedPromo.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setAppliedPromo(null); setPromoInput(''); }}
                    className="text-sm text-gray-500 underline"
                  >
                    Quitar
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } }}
                      placeholder="CÓDIGO"
                      maxLength={40}
                      className="flex-1 min-w-0 px-4 h-12 rounded-xl border-2 border-gray-200 font-mono uppercase focus:border-booking-primary focus:outline-none focus:ring-2 focus:ring-booking-primary"
                    />
                    <button
                      type="button"
                      onClick={applyPromo}
                      disabled={promoLoading || !promoInput.trim()}
                      className="px-5 h-12 rounded-xl bg-booking-primary text-white font-semibold disabled:opacity-40"
                    >
                      {promoLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
                    </button>
                  </div>
                  {promoError && <p className="text-red-500 text-sm mt-1">{promoError}</p>}
                </>
              )}
            </div>
          )}

          {bookingData.amount > 0 && (
            <div className="bg-gray-50 rounded-xl p-5 space-y-2">
              {appliedPromo && (
                <>
                  <div className="flex justify-between text-sm text-gray-500">
                    <span>Precio</span>
                    <span>${bookingData.amount.toLocaleString('es-AR')}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-booking-primary">
                    <span>Descuento ({appliedPromo.code})</span>
                    <span>-${appliedPromo.discount_amount.toLocaleString('es-AR')}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center">
                <span className="text-gray-700 font-medium">Total a pagar:</span>
                <span className="text-2xl font-bold text-booking-primary">
                  {appliedPromo?.free ? 'Gratis' : `$${(appliedPromo ? appliedPromo.final_amount : bookingData.amount).toLocaleString('es-AR')}`}
                </span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-booking-primary text-white rounded-xl font-semibold text-lg
              hover:bg-booking-primary-hover disabled:bg-gray-300 disabled:cursor-not-allowed
              transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            {loading ? 'Procesando...' : appliedPromo?.free ? 'Confirmar reserva' : 'Continuar al pago'}
          </button>
        </form>
      </div>
    </div>
  );
}