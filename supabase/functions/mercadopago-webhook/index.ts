import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/auth.ts";
import { descifrar } from "../_shared/crypto.ts";

// ============================================================================
// Webhook de Mercado Pago.
//
// QUE ESTABA MAL ANTES:
//
// 1. La firma se calculaba sobre el cuerpo entero del mensaje. Mercado Pago NO
//    firma el cuerpo: firma un "manifest" armado con tres datos sueltos
//    (id del recurso, x-request-id y timestamp). Con el calculo viejo, TODA
//    notificacion se rechazaba con 401 y ninguna sena confirmaba el turno.
//
// 2. Usaba una unica clave global (MP_WEBHOOK_SECRET). Cada cliente conecta SU
//    propia cuenta de Mercado Pago, y MP genera una clave distinta por
//    integracion. Una sola clave global no puede validar 50 firmas distintas.
//    Ahora la clave sale de payment_providers.webhook_secret, por negocio.
//
// 3. Para saber de que negocio era el pago, probaba el token de CADA cliente
//    conectado contra la API de MP: una llamada por negocio, en cada aviso.
//    Ahora el negocio viaja en la URL de notificacion (?negocio=<id>), que
//    arma create-payment. Una sola consulta, y ademas permite elegir con que
//    clave validar ANTES de confiar en nada del mensaje.
// ============================================================================

/**
 * Valida la firma de Mercado Pago.
 *
 * Cabecera x-signature:  ts=<timestamp>,v1=<hash>
 * Manifest firmado:      id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 * Algoritmo:             HMAC-SHA256 con la clave secreta, resultado en hex.
 */
async function validarFirmaMp(
  dataId: string,
  requestId: string | null,
  signatureHeader: string | null,
  secret: string
): Promise<boolean> {
  if (!signatureHeader) return false;

  const partes: Record<string, string> = {};
  for (const parte of signatureHeader.split(",")) {
    const i = parte.indexOf("=");
    if (i === -1) continue;
    partes[parte.slice(0, i).trim()] = parte.slice(i + 1).trim();
  }

  const ts = partes["ts"];
  const v1 = partes["v1"];
  if (!ts || !v1) return false;

  // Ventana de 5 minutos contra reenvio de mensajes viejos.
  if (Math.abs(Date.now() - parseInt(ts) * 1000) > 5 * 60 * 1000) {
    // MP manda el ts en segundos; algunas integraciones lo mandan en ms.
    if (Math.abs(Date.now() - parseInt(ts)) > 5 * 60 * 1000) return false;
  }

  // MP indica pasar el id en minusculas si es alfanumerico.
  const idNormalizado = dataId.toLowerCase();
  const manifest = `id:${idNormalizado};request-id:${requestId ?? ""};ts:${ts};`;

  const encoder = new TextEncoder();
  const clave = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const firma = await crypto.subtle.sign("HMAC", clave, encoder.encode(manifest));
  const esperado = Array.from(new Uint8Array(firma))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Comparacion de tiempo constante: no cortar en la primera diferencia.
  if (esperado.length !== v1.length) return false;
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ v1.charCodeAt(i);
  return dif === 0;
}

// Compara el monto esperado contra lo que informa Mercado Pago, al centavo.
// Los dos montos salen del servidor, nunca del navegador:
//   - reservas: bookings.amount, que RLS obliga a igualar services.price o
//     settings.price (migracion 20260921080000).
//   - tienda: shop_orders.total, recalculado en create-shop-payment desde
//     shop_products.price.
// Por eso una diferencia real solo puede venir de un pago manipulado o de un
// error grave. Ante la duda, NO se confirma automaticamente.
function montoCoincide(esperado: unknown, pagado: unknown): boolean {
  const a = Number(esperado);
  const b = Number(pagado);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.round(a * 100) === Math.round(b * 100);
}

// Avisa al duenio por el mismo canal (ntfy) que la confirmacion, para que se
// vea sin entrar al panel. Se usa para montos distintos y para items invalidos.
async function alertarMonto(
  businessId: string,
  mensaje: string,
  titulo = "ALERTA: pago con monto distinto"
): Promise<void> {
  if (Deno.env.get("NTFY_ENABLED") !== "true") return;
  const topic = Deno.env.get(`NTFY_TOPIC_${businessId.replace(/-/g, "_")}`)
    || Deno.env.get("NTFY_TOPIC");
  if (!topic) return;
  try {
    await fetch(`https://ntfy.sh/${topic}`, {
      method: "POST",
      headers: {
        "Title": titulo,
        "Priority": "urgent",
        "Tags": "warning,money_with_wings",
        "Content-Type": "text/plain",
      },
      body: mensaje,
    });
  } catch (e) {
    console.error("No se pudo enviar alerta de monto:", e instanceof Error ? e.message : "unknown");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const bodyText = await req.text();
    const body = bodyText ? JSON.parse(bodyText) : {};

    // MP manda varios tipos de aviso; solo interesan los de pago.
    const tipo = body.type || url.searchParams.get("type");
    if (tipo !== "payment") {
      return new Response("OK", { status: 200 });
    }

    // El id puede venir en la query (data.id) o en el cuerpo.
    const paymentId = url.searchParams.get("data.id") || body.data?.id;
    if (!paymentId) {
      return new Response("No payment ID", { status: 200 });
    }

    // De que negocio es este aviso. Lo pone create-payment en notification_url.
    const negocioId = url.searchParams.get("negocio");
    if (!negocioId) {
      console.error("Webhook sin parametro negocio — preferencia creada antes del arreglo");
      return new Response("Missing business", { status: 200 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: prov } = await supabase
      .from("payment_providers")
      .select("business_id, access_token, webhook_secret")
      .eq("business_id", negocioId)
      .eq("provider", "mercadopago")
      .eq("status", "connected")
      .maybeSingle();

    if (!prov) {
      console.error("Negocio sin Mercado Pago conectado:", negocioId);
      return new Response("No MP provider", { status: 200 });
    }

    // Clave del negocio; si no cargo la suya, se prueba la global como respaldo.
    const webhookSecret = (await descifrar(prov.webhook_secret))
      || Deno.env.get("MP_WEBHOOK_SECRET");

    if (!webhookSecret) {
      console.error("Sin clave de webhook para el negocio:", negocioId);
      return new Response("Webhook secret not configured", { status: 200 });
    }

    const firmaValida = await validarFirmaMp(
      String(paymentId),
      req.headers.get("x-request-id"),
      req.headers.get("x-signature"),
      webhookSecret
    );
    if (!firmaValida) {
      console.error("Firma invalida para el negocio:", negocioId);
      return new Response("Invalid signature", { status: 401 });
    }

    // Recien despues de validar la firma se consulta el pago real.
    const accessToken = await descifrar(prov.access_token);
    if (!accessToken) {
      console.error("Negocio sin access token:", negocioId);
      return new Response("No access token", { status: 200 });
    }

    const res = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      console.error("No se pudo leer el pago en MP:", res.status);
      return new Response("Payment fetch failed", { status: 200 });
    }
    const payment = await res.json();

    if (payment.status !== "approved") {
      return new Response("Payment not approved", { status: 200 });
    }

    const extRef = payment.external_reference as string;
    if (!extRef) {
      return new Response("No external reference", { status: 200 });
    }

    const { data: existingBooking, error: findError } = await supabase
      .from("bookings")
      .select("id, business_id, booking_date, booking_time, customer_name, booking_code, payment_status, amount, promo_id")
      .eq("booking_code", extRef)
      .eq("business_id", prov.business_id)
      .maybeSingle();

    if (findError) throw findError;

    // external_reference puede ser un booking_code (RES-2026-0001, de
    // create-payment) o el id de un pedido de Tienda (create-shop-payment).
    // Si no matchea una reserva, se prueba como pedido antes de descartar
    // el aviso.
    if (!existingBooking) {
      return await procesarPedidoTienda(
        supabase,
        extRef,
        prov.business_id,
        String(paymentId),
        payment.transaction_amount
      );
    }

    const businessId = existingBooking.business_id;

    // Idempotencia: MP reintenta los avisos, no procesar dos veces.
    if (existingBooking.payment_status === "approved") {
      return new Response("Already processed", { status: 200 });
    }

    // El monto esperado es el de la reserva. Si MP informa otro monto, no se
    // confirma: se avisa y queda pendiente para revision manual.
    const montoPagado = payment.transaction_amount;
    if (!montoCoincide(existingBooking.amount, montoPagado)) {
      console.error(
        "Monto distinto en reserva:", extRef,
        "esperado:", existingBooking.amount,
        "pagado:", montoPagado
      );
      await alertarMonto(
        businessId,
        `Reserva ${extRef}: se esperaba $${existingBooking.amount} y Mercado Pago informo $${montoPagado}. NO se confirmo automaticamente.`
      );
      return new Response("Amount mismatch", { status: 200 });
    }

    const { data: booking, error } = await supabase
      .from("bookings")
      .update({
        payment_status: "approved",
        payment_id: String(paymentId),
        booking_status: "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("booking_code", extRef)
      .eq("business_id", businessId)
      .neq("payment_status", "approved")
      .select()
      .maybeSingle();

    if (error) throw error;

    // Suma un uso de la promocion recien cuando el pago se aprueba. El .neq de
    // arriba hace que solo UN aviso simultaneo llegue a este punto.
    const promoReserva = (existingBooking as unknown as { promo_id: string | null }).promo_id;
    if (booking && promoReserva) {
      await supabase.rpc("increment_promo_use", { p_promo_id: promoReserva });
    }

    // Aviso al duenio del negocio via ntfy
    if (booking) {
      const ntfyEnabled = Deno.env.get("NTFY_ENABLED");
      const ntfyTopic = Deno.env.get(`NTFY_TOPIC_${businessId.replace(/-/g, "_")}`)
        || Deno.env.get("NTFY_TOPIC");

      if (ntfyTopic && ntfyEnabled === "true") {
        const fecha = new Date(booking.booking_date + "T12:00:00").toLocaleDateString("es-AR", {
          weekday: "long", day: "numeric", month: "long"
        });
        const hora = booking.booking_time.slice(0, 5);

        await fetch(`https://ntfy.sh/${ntfyTopic}`, {
          method: "POST",
          headers: {
            "Title": "Nueva reserva confirmada",
            "Priority": "high",
            "Tags": "white_check_mark,calendar",
            "Content-Type": "text/plain",
          },
          body: `Cliente: ${booking.customer_name}\nFecha: ${fecha}\nHora: ${hora} hs\nCodigo: ${extRef}`,
        });
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response("Error", { status: 500 });
  }
});

// Marca un pedido de Tienda como pagado y descuenta stock. decrement_stock()
// es SECURITY DEFINER con FOR UPDATE (bloquea la fila del producto), asi que
// dos avisos simultaneos no pueden descontar el mismo stock dos veces ni
// dejarlo negativo.
async function procesarPedidoTienda(
  supabase: ReturnType<typeof createClient>,
  orderId: string,
  businessId: string,
  paymentId: string,
  montoPagado: unknown
): Promise<Response> {
  const { data: order, error: findError } = await supabase
    .from("shop_orders")
    .select("id, payment_status, total, promo_id")
    .eq("id", orderId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (findError) throw findError;

  if (!order) {
    console.error("Ni reserva ni pedido de tienda encontrados para:", orderId);
    return new Response("Not found", { status: 200 });
  }

  // Idempotencia: MP reintenta los avisos, no procesar dos veces.
  if (order.payment_status === "approved") {
    return new Response("Already processed", { status: 200 });
  }

  // El total del pedido lo recalculo create-shop-payment desde shop_products.
  // Si MP informa otro monto, no se marca pagado ni se descuenta stock.
  // (order viene tipado como never por el cliente de supabase sin tipos; el
  // cast solo evita el ruido de tipado, el valor existe en runtime.)
  const totalEsperado = (order as unknown as { total: number | null }).total;
  if (!montoCoincide(totalEsperado, montoPagado)) {
    console.error(
      "Monto distinto en pedido:", orderId,
      "esperado:", totalEsperado,
      "pagado:", montoPagado
    );
    await alertarMonto(
      businessId,
      `Pedido ${orderId}: se esperaba $${totalEsperado} y Mercado Pago informo $${montoPagado}. NO se marco pagado ni se desconto stock.`
    );
    return new Response("Amount mismatch", { status: 200 });
  }

  // Revalidar los items antes de marcar el pedido como pagado. El pago ya esta
  // aprobado en Mercado Pago, pero si esta consulta falla preferimos que MP
  // reintente (idempotencia) antes que dejar un pedido pagado sin stock.
  const { data: items, error: itemsError } = await supabase
    .from("shop_order_items")
    .select("product_id, quantity")
    .eq("order_id", orderId);

  if (itemsError) throw itemsError;

  const itemList = (items ?? []) as { product_id: string; quantity: number }[];
  const productIds = itemList.map((item) => item.product_id);
  const productosDelNegocio = new Set<string>();

  if (productIds.length > 0) {
    const { data: products, error: productsError } = await supabase
      .from("shop_products")
      .select("id")
      .eq("business_id", businessId)
      .in("id", productIds);

    if (productsError) throw productsError;
    for (const product of products ?? []) productosDelNegocio.add(product.id);
  }

  // Segunda barrera: la migracion 20261127000000 ya bloquea en la base los
  // items de otro negocio, las cantidades <= 0 y los inserts posteriores a la
  // preferencia. Esto cubre bases donde esa migracion todavia no se aplico.
  const itemsValidos: { product_id: string; quantity: number }[] = [];
  const itemsInvalidos: string[] = [];

  for (const item of itemList) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      console.error("Item con cantidad invalida:", orderId, item.product_id, item.quantity);
      itemsInvalidos.push(
        `cantidad invalida (${item.quantity}) para el producto ${item.product_id}`
      );
      continue;
    }

    if (!productosDelNegocio.has(item.product_id)) {
      console.error("Item con producto ajeno o inexistente:", orderId, item.product_id);
      itemsInvalidos.push(`producto ajeno o inexistente (${item.product_id})`);
      continue;
    }

    itemsValidos.push(item);
  }

  // Un solo item invalido alcanza para abortar: no se aprueba el pedido ni se
  // descuenta stock de ningun item. El pago ya esta aprobado en Mercado Pago,
  // asi que el pedido queda pendiente y se alerta para revision manual.
  if (itemsInvalidos.length > 0) {
    await alertarMonto(
      businessId,
      `Pedido ${orderId}: se detectaron items invalidos y NO se marco pagado ni se desconto stock. Detalle: ${itemsInvalidos.join("; ")}`,
      "ALERTA: pedido con items invalidos"
    );
    return new Response("Invalid items", { status: 200 });
  }

  const { data: aprobado, error: updateError } = await supabase
    .from("shop_orders")
    .update({ payment_status: "approved", payment_id: paymentId })
    .eq("id", orderId)
    .eq("business_id", businessId)
    .neq("payment_status", "approved")
    .select("id");

  if (updateError) throw updateError;

  // Otro aviso simultaneo ya lo proceso: no descontar stock ni usos dos veces.
  if (!aprobado || aprobado.length === 0) {
    return new Response("Already processed", { status: 200 });
  }

  const promoPedido = (order as unknown as { promo_id: string | null }).promo_id;
  if (promoPedido) {
    await supabase.rpc("increment_promo_use", { p_promo_id: promoPedido });
  }

  for (const item of itemsValidos) {
    const { data: ok, error: stockError } = await supabase.rpc("decrement_stock", {
      p_product_id: item.product_id,
      p_quantity: item.quantity,
      p_reference: orderId,
    });
    if (stockError || !ok) {
      // El pago ya esta aprobado — esto solo deja el stock desactualizado
      // (ej: se vendio de mas por otro canal mientras tanto). Se loguea para
      // revisar a mano, no se revierte el pago.
      console.error(
        "No se pudo descontar stock:",
        item.product_id,
        stockError || "decrement_stock devolvio false"
      );
    }
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
