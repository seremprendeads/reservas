import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';
import { ShopPage } from './modules/shop/pages/ShopPage';
import { BioPage } from './modules/bio/pages/BioPage';
import { LandingPage } from './modules/landing/pages/LandingPage';
import { CreateBusinessPage } from './pages/CreateBusinessPage';
import { MasterAdminPage } from './pages/master/MasterAdminPage';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { ThemeProvider } from './contexts/ThemeContext';
import { BusinessProvider } from './contexts/BusinessContext';
import { PublicDomainProvider, usePublicDomain } from './contexts/PublicDomainContext';
import { LegalPage } from './pages/legal/LegalPage';

function AppRoutes() {
  const { loading, isCustomDomain, slug, notFound } = usePublicDomain();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Cargando sitio...</p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <h1 className="font-display text-3xl text-foreground mb-3">Dominio no configurado</h1>
          <p className="text-muted-foreground">
            Este dominio no está vinculado a ningún negocio activo. Revisá la dirección o contactá al negocio.
          </p>
        </div>
      </div>
    );
  }

  // En un dominio propio verificado, las rutas sin slug resuelven al negocio
  // dueño del dominio. En el dominio de la plataforma siguen resolviendo a
  // "bioweblink" (la web madre), como antes.
  const homeSlug = isCustomDomain && slug ? slug : 'bioweblink';

  return (
    <Routes>
      {/* Master Admin - propietario BiowebLink - separado de /admin */}
      <Route path="/master-admin" element={<MasterAdminPage />} />

      {/* Admin panel - must be before catch-all */}
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/bookingclient-administracion-bio" element={<AdminPage />} />
      <Route path="/create-business" element={<CreateBusinessPage />} />

      {/* Paginas publicas: PRIMERO la seccion, DESPUES el slug del negocio.
          Ej: /bio/leo-destino, /reservas/leo-destino, /tienda/leo-destino,
          /landing/leo-destino. Las rutas sin slug resuelven al negocio del
          dominio actual: "bioweblink" en la plataforma o el dueño del dominio
          propio verificado. */}
      <Route path="/reservas" element={<BookingPage slug={homeSlug} />} />
      <Route path="/reservas/:slug" element={<BookingPage />} />

      {/* Shop - public. Mismo patrón que "/reservas". */}
      <Route path="/tienda" element={<ShopPage slug={homeSlug} />} />
      <Route path="/tienda/:slug" element={<ShopPage />} />

      {/* Bio - public */}
      <Route path="/bio" element={<BioPage slug={homeSlug} />} />
      <Route path="/bio/:slug" element={<BioPage />} />

      {/* Documentos legales del negocio - public */}
      <Route path="/privacidad" element={<LegalPage doc="privacidad" slug={homeSlug} />} />
      <Route path="/privacidad/:slug" element={<LegalPage doc="privacidad" />} />
      <Route path="/cookies" element={<LegalPage doc="cookies" slug={homeSlug} />} />
      <Route path="/cookies/:slug" element={<LegalPage doc="cookies" />} />
      <Route path="/condiciones" element={<LegalPage doc="condiciones" slug={homeSlug} />} />
      <Route path="/condiciones/:slug" element={<LegalPage doc="condiciones" />} />

      {/* Invitación de negocio */}
      <Route path="/invite/:token" element={<AcceptInvitePage />} />

      {/* Landing page de cada negocio */}
      <Route path="/landing" element={<LandingPage slug={homeSlug} />} />
      <Route path="/landing/:slug" element={<LandingPage />} />

      {/* La raiz del dominio muestra la landing del negocio resuelto:
          "bioweblink" en la plataforma o el dueño del dominio propio. */}
      <Route path="/" element={<LandingPage slug={homeSlug} />} />
    </Routes>
  );
}

function App() {
  return (
    <BusinessProvider>
      <ThemeProvider>
        <PublicDomainProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </PublicDomainProvider>
      </ThemeProvider>
    </BusinessProvider>
  );
}

export default App;