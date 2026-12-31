import { useState, Fragment } from 'react';
import { LogOut, Sun, Moon, ChevronDown, PanelLeftClose, PanelLeftOpen, LayoutDashboard, Sparkles, Settings, Heart } from 'lucide-react';
import { Avatar } from '../../components/ui/avatar';
import { cn } from '../../lib/utils';
import { ADMIN_TABS, PRIMARY_LANDING_TABS, type AdminTab } from '../../modules/landing/admin/lib/constants';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

const NAV_GROUPS: { id: string; label: string; icon: React.ReactNode; ids: string[] }[] = [
  { id: 'gestion', label: 'Reservas', icon: <LayoutDashboard className="h-4 w-4" />, ids: ['dashboard', 'calendar', 'bookings', 'clients', 'waiting', 'availability', 'services'] },
  { id: 'presencia', label: 'Constructor de sitios web', icon: <Sparkles className="h-4 w-4" />, ids: ['landing'] },
  { id: 'sistema', label: 'Sistema', icon: <Settings className="h-4 w-4" />, ids: ['profile', 'whatsapp', 'payments', 'trash'] },
];

const SIDEBAR_GROUPS = [
  { id: 'secciones', label: 'Secciones', icon: Sparkles, tabs: ['menu', 'hero', 'about', 'about_text', 'main_service', 'services', 'why'] as AdminTab[] },
  { id: 'engagement', label: 'Interacción', icon: Heart, tabs: ['gallery', 'banner', 'shop_invite', 'testimonials', 'faq', 'cta', 'plans', 'map'] as AdminTab[] },
  { id: 'config', label: 'Configuración', icon: Settings, tabs: ['general', 'design', 'dividers', 'advanced', 'maintenance', 'seo_marketing', 'footer'] as AdminTab[] },
];

interface AdminSidebarProps {
  navItems: NavItem[];
  currentView: string;
  onNavigate: (view: string) => void;
  sidebarOpen: boolean;
  onSidebarClose: () => void;
  adminName: string;
  adminAvatar: string;
  adminEmail: string;
  businessName: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  landingActiveTab?: AdminTab | null;
  setLandingActiveTab?: (tab: AdminTab) => void;
}

export function AdminSidebar({
  navItems,
  currentView,
  onNavigate,
  sidebarOpen,
  onSidebarClose,
  adminName,
  adminAvatar,
  adminEmail,
  businessName,
  darkMode,
  onToggleDarkMode,
  onLogout,
  landingActiveTab,
  setLandingActiveTab,
}: AdminSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    gestion: false,
    presencia: false,
    sistema: false,
  });
  const [openLandingGroups, setOpenLandingGroups] = useState<Record<string, boolean>>({
    secciones: false,
    engagement: false,
    config: false,
  });

  const toggleGroup = (id: string) => {
    if (collapsed) {
      setCollapsed(false);
      setOpenGroups(prev => ({ ...prev, [id]: true }));
      return;
    }
    setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const getItemById = (id: string) => navItems.find(item => item.id === id);

  // Acceso directo fuera de los grupos, con el mismo estilo que Bio links (ej. Tienda)
  const renderStandalone = (id: string) => {
    const item = getItemById(id);
    if (!item) return null;
    return (
      <button
        onClick={() => { onNavigate(id); onSidebarClose(); }}
        title={collapsed ? item.label : undefined}
        className={cn(
          'flex w-full items-center rounded-2xl text-base font-display transition-all duration-200 my-2',
          collapsed ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3',
          currentView === id
            ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
            : 'bg-primary/10 text-primary hover:bg-primary/20'
        )}
      >
        {item.icon}
        {!collapsed && <span className="flex-1 text-left font-bold">{item.label}</span>}
      </button>
    );
  };

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[55] bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onSidebarClose}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-[60] flex flex-col border-r border-border bg-card transition-all duration-300 ease-in-out lg:static lg:translate-x-0',
          collapsed ? 'w-[72px]' : 'w-72',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}>
        {/* Header */}
        <div className="flex items-center border-b border-border h-16 px-5 gap-3">
          <Avatar
            fallback={adminName.charAt(0).toUpperCase() || 'A'}
            src={adminAvatar || null}
            className={cn('h-9 w-9 rounded-full shrink-0', collapsed && 'h-8 w-8')}
          />
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <span className="text-base font-display leading-tight block truncate">{businessName || 'BiowebLink'}</span>
              <span className="text-xs text-muted-foreground truncate block mt-0.5">{adminName || adminEmail}</span>
            </div>
          )}
          <button
            onClick={onToggleDarkMode}
            title={darkMode ? 'Modo claro' : 'Modo oscuro'}
                       className="lg:hidden shrink-0 rounded-xl p-2 text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-all duration-200"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Toggle collapse button */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex items-center justify-center h-8 border-b border-border text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors duration-200"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {getItemById('tutorials') && (
            <button
              onClick={() => { onNavigate('tutorials'); onSidebarClose(); }}
              title={collapsed ? getItemById('tutorials')?.label : undefined}
              className={cn(
                'flex w-full items-center rounded-2xl text-base font-display transition-all duration-200 mb-2',
                collapsed ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3',
                currentView === 'tutorials'
                  ? 'bg-red-500 text-white shadow-md shadow-red-500/20'
                  : 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20'
              )}
            >
              {getItemById('tutorials')?.icon}
              {!collapsed && <span className="flex-1 text-left font-bold">Tutoriales</span>}
            </button>
          )}

          {getItemById('bio') && (
            <button
              onClick={() => { onNavigate('bio'); onSidebarClose(); }}
              className={cn(
                'flex w-full items-center rounded-2xl text-base font-display transition-all duration-200 mb-2',
                collapsed ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3',
                currentView === 'bio'
                  ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                  : 'bg-primary/10 text-primary hover:bg-primary/20'
              )}
            >
              {getItemById('bio')?.icon}
              {!collapsed && <span className="flex-1 text-left font-bold">Bio links</span>}
            </button>
          )}

          {NAV_GROUPS.map(group => {
            // Accesos directos antes de Sistema
            const standaloneBefore = group.id === 'sistema'
              ? (
                <>
                  {renderStandalone('shop')}
                  {renderStandalone('promotions')}
                </>
              )
              : null;
            // No mostrar grupos sin secciones disponibles (ej. Gestión en plan gratuito)
            if (!group.ids.some(id => getItemById(id))) {
              return standaloneBefore ? <Fragment key={group.id}>{standaloneBefore}</Fragment> : null;
            }
            const isOpen = openGroups[group.id];
            const hasActive = group.ids.some(id => currentView === id);
            return (
              <Fragment key={group.id}>
              {standaloneBefore}
              <div>
                <button
                  onClick={() => {
                    if (group.id === 'presencia') onNavigate('landing');
                    toggleGroup(group.id);
                  }}
                  title={collapsed ? group.label : undefined}
                  className={cn(
                    'flex w-full items-center rounded-2xl text-base font-display transition-all duration-200',
                    collapsed ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3',
                    hasActive && isOpen
                      ? 'text-primary'
                      : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                  )}
                >
                  {group.icon}
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{group.label}</span>
                      <ChevronDown className={cn(
                        'h-4 w-4 shrink-0 transition-transform duration-200',
                        isOpen && 'rotate-180'
                      )} />
                    </>
                  )}
                </button>
                {!collapsed && isOpen && (
                  <div className="ml-3 mt-1 space-y-0.5">
                    {group.ids.map(id => {
                      const item = getItemById(id);
                      if (!item) return null;
                      const isActive = currentView === id;
                      if (id === 'landing') {
                        if (!isActive) return null;
                        return (
                          <div key={item.id} className="space-y-1">
                            {!collapsed && (
                              <div className="pl-4 pr-1 py-1 space-y-2 border-l border-primary/20 ml-4 mt-1">
                                {PRIMARY_LANDING_TABS.map(tabId => {
                                  const tab = ADMIN_TABS.find(t => t.id === tabId);
                                  if (!tab) return null;
                                  const TabIcon = tab.icon;
                                  const isTabActive = landingActiveTab === tabId;
                                  return (
                                    <button
                                      key={tabId}
                                      onClick={() => {
                                        if (setLandingActiveTab) {
                                          setLandingActiveTab(tabId);
                                        }
                                        onSidebarClose();
                                      }}
                                      className={cn(
                                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-display transition-all duration-200',
                                        isTabActive
                                          ? 'bg-primary text-primary-foreground font-medium shadow-sm'
                                          : 'bg-primary/10 text-primary hover:bg-primary/20 font-medium'
                                      )}
                                    >
                                      <TabIcon className="h-3.5 w-3.5 shrink-0" />
                                      <span className="truncate text-left flex-1">{tab.label}</span>
                                    </button>
                                  );
                                })}
                                {SIDEBAR_GROUPS.map(subGroup => {
                                  const isSubOpen = openLandingGroups[subGroup.id];
                                  const SubGroupIcon = subGroup.icon;
                                  return (
                                    <div key={subGroup.id} className="space-y-1">
                                      <button
                                        onClick={() => setOpenLandingGroups(prev => ({ ...prev, [subGroup.id]: !prev[subGroup.id] }))}
                                        className="flex w-full items-center justify-between text-xs font-display tracking-wide text-muted-foreground hover:text-foreground py-1 px-2 rounded-lg transition-colors"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <SubGroupIcon className="h-3 w-3" />
                                          <span>{subGroup.label}</span>
                                        </div>
                                        <ChevronDown className={cn(
                                          'h-3 w-3 transition-transform duration-200',
                                          isSubOpen && 'rotate-180'
                                        )} />
                                      </button>
                                      {isSubOpen && (
                                        <div className="pl-3 space-y-0.5">
                                          {subGroup.tabs.map(tabId => {
                                            const tab = ADMIN_TABS.find(t => t.id === tabId);
                                            if (!tab) return null;
                                            const TabIcon = tab.icon;
                                            const isTabActive = landingActiveTab === tabId;
                                            return (
                                              <button
                                                key={tabId}
                                                onClick={() => {
                                                  if (setLandingActiveTab) {
                                                    setLandingActiveTab(tabId);
                                                  }
                                                  onSidebarClose();
                                                }}
                                                className={cn(
                                                  'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-display transition-all duration-200',
                                                  isTabActive
                                                    ? 'bg-primary/10 text-primary font-medium'
                                                    : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                                                )}
                                              >
                                                <TabIcon className="h-3.5 w-3.5 shrink-0" />
                                                <span className="truncate text-left flex-1">{tab.label}</span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={item.id}
                          onClick={() => { onNavigate(item.id); onSidebarClose(); }}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-base font-display transition-all duration-200',
                            isActive
                              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                              : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                          )}>
                          {item.icon}
                          <span className="flex-1 text-left">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className={cn(
                              'inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-medium min-w-[20px]',
                              isActive
                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                : 'bg-primary/10 text-primary'
                            )}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              </Fragment>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-3">
          <button
            onClick={onLogout}
            title={collapsed ? 'Cerrar sesión' : undefined}
            className={cn(
              'flex w-full items-center rounded-2xl text-base font-display text-muted-foreground transition-colors duration-200 hover:bg-destructive/10 hover:text-destructive',
              collapsed ? 'justify-center px-2 py-3' : 'gap-3 px-4 py-3'
            )}>
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Cerrar sesión</span>}
          </button>
        </div>

        {/* Branding - solo visible en móvil (< 640px) */}
        {!collapsed && (
          <div className="border-t border-border px-3 py-3 text-center sm:hidden">
            <span className="text-xs text-gray-500 font-bold">by BiowebLink</span>
          </div>
        )}
      </aside>
    </>
  );
}