import * as React from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronUp, KeyRound, LogOut, Settings, Shield, X } from "lucide-react";
import adarshLogo from "@/assets/adarsh-logo.png";
import {
  getVisibleNavigationSections,
  isNavigationItemActive,
} from "@/app/router/navigationConfig";
import { Badge } from "@/components/ui/badge";
import { ChangePasswordDialog } from "@/components/forms/ChangePasswordDialog";
import { useAuth } from "@/hooks/useAuth";
import { useUiShellStore } from "@/hooks/useToastStore";
import { cn } from "@/lib/utils";

export function SidebarNav(): React.ReactElement {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isMobileSidebarOpen, setMobileSidebarOpen, isSidebarCollapsed, addToast } = useUiShellStore();
  const [isUserMenuOpen, setIsUserMenuOpen] = React.useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = React.useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isUserMenuOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isUserMenuOpen]);

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    setMobileSidebarOpen(false);
    try {
      await logout();
      addToast({
        title: "Signed Out",
        description: "You have been signed out of Pro Office.",
        variant: "default",
      });
      navigate("/login", { replace: true });
    } catch {
      addToast({
        title: "Sign Out Error",
        description: "Could not complete sign out. Please refresh the page.",
        variant: "error",
      });
    }
  };

  const sections = React.useMemo(() => getVisibleNavigationSections(user), [user]);
  const primarySections = sections.filter((s) => s.title !== "ADMINISTRATION");
  const adminSection = sections.find((s) => s.title === "ADMINISTRATION");

  const renderSectionItems = (items: (typeof sections)[number]["items"], isNarrow: boolean) => (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isNavigationItemActive(item, location.pathname);

        return (
          <li key={item.id}>
            <NavLink
              to={item.path}
              onClick={() => setMobileSidebarOpen(false)}
              title={isNarrow ? item.label : undefined}
              className={cn(
                "group flex h-[34px] items-center rounded-[3px] border text-[13px] leading-[18px] transition-all duration-200 focus-visible:outline-none overflow-hidden",
                isNarrow ? "px-0 justify-center" : "px-[10px]",
                active
                  ? "border-[#CBD5E1] bg-[#F1F5F9] font-medium text-[#0F172A]"
                  : "border-transparent font-normal text-slate-800 hover:bg-[#E2E8F0]/70 hover:text-[#0F172A]",
              )}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                <Icon
                  className={cn(
                    "h-4 w-4 transition-colors duration-150",
                    active ? "text-[#E31E24]" : "text-slate-600 group-hover:text-[#0F172A]",
                  )}
                />
              </span>
              <span
                className={cn(
                  "truncate transition-all duration-200 ease-out overflow-hidden whitespace-nowrap",
                  isNarrow ? "max-w-0 opacity-0 ml-0" : "max-w-[125px] opacity-100 ml-2.5",
                )}
              >
                {item.label}
              </span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  const renderNavContent = (isDrawer: boolean) => {
    const isNarrow = isSidebarCollapsed && !isDrawer;
    return (
      <div className="flex h-full flex-col border-r border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] select-none">
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-[46px] shrink-0 items-center border-b border-[#CBD5E1] bg-[#FFFFFF] overflow-hidden transition-all duration-200",
            isNarrow ? "justify-center px-0" : "justify-between px-3",
          )}
        >
          <div className="flex min-w-0 items-center">
            <img
              src={adarshLogo}
              alt="Adarsh Pro Office"
              className="h-[26px] w-[26px] shrink-0 object-contain"
            />
            <div
              className={cn(
                "min-w-0 transition-all duration-200 ease-out overflow-hidden whitespace-nowrap",
                isNarrow ? "max-w-0 opacity-0 ml-0" : "max-w-[132px] opacity-100 ml-2",
              )}
            >
              <p className="truncate normal-case text-[15px] font-medium leading-[1.15] tracking-[-0.015em] text-[#111827]">
                Adarsh Pro Office
              </p>
            </div>
          </div>
          {isDrawer ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="rounded-[3px] p-1 text-slate-500 transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] lg:hidden"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Primary Workflow Navigation */}
        <nav
          className="flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden py-2.5"
          aria-label="Primary Sidebar Navigation"
        >
          {primarySections.map((section, idx) => (
            <div key={section.title} className={idx > 0 ? "border-t border-[#CBD5E1] px-2 pt-2" : "px-2"}>
              {renderSectionItems(section.items, isNarrow)}
            </div>
          ))}
        </nav>

        {/* Compact Secondary Navigation: Administration */}
        {adminSection ? (
          <div className="shrink-0 border-t border-[#CBD5E1] bg-[#FFFFFF] px-2 py-2">
            {renderSectionItems(adminSection.items, isNarrow)}
          </div>
        ) : null}

        {/* User Profile Footer (matched to Pro Attend / Pro Lead / Pro Mail / Pro Panel) */}
        {user ? (
          <div ref={userMenuRef} className="relative shrink-0 border-t border-[#CBD5E1] bg-[#FFFFFF]">
            <button
              type="button"
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              title={isNarrow ? user.full_name : undefined}
              aria-expanded={isUserMenuOpen}
              aria-haspopup="menu"
              data-testid="user-profile-menu-trigger"
              className={cn(
                "flex h-12 w-full items-center transition-colors hover:bg-slate-100 focus-visible:outline-none overflow-hidden",
                isNarrow ? "justify-center px-0" : "justify-between px-3",
              )}
            >
              <span className="flex min-w-0 items-center">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-[#111827] text-xs font-medium uppercase text-white">
                  {user.full_name.slice(0, 2)}
                </span>
                <span
                  className={cn(
                    "min-w-0 overflow-hidden whitespace-nowrap text-left transition-all duration-200 ease-out",
                    isNarrow ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-[110px] opacity-100",
                  )}
                >
                  <span className="block truncate text-[13px] font-medium leading-tight text-slate-900 normal-case">
                    {user.full_name}
                  </span>
                  <span className="block truncate text-[11px] leading-tight text-slate-500 normal-case">
                    {user.role_label}
                  </span>
                </span>
              </span>
              {!isNarrow ? (
                <ChevronUp
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-150",
                    isUserMenuOpen && "rotate-180",
                  )}
                />
              ) : null}
            </button>

            {isUserMenuOpen ? (
              <div
                className="absolute bottom-full left-2 z-50 mb-1.5 w-56 rounded-[3px] border border-[#CBD5E1] bg-white p-1.5 shadow-lg normal-case"
                role="menu"
              >
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="text-[13px] font-medium text-slate-900">{user.full_name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  <div className="mt-1.5">
                    <Badge variant={user.is_owner_admin ? "default" : "neutral"}>
                      <Shield className="h-3 w-3" />
                      {user.role_label}
                    </Badge>
                  </div>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setMobileSidebarOpen(false);
                      navigate("/system/settings");
                    }}
                    className="flex w-full items-center gap-2 rounded-[3px] px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-100"
                  >
                    <Settings className="h-4 w-4 text-slate-500" />
                    Account &amp; Health
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setIsPasswordDialogOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-[3px] px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-100"
                  >
                    <KeyRound className="h-4 w-4 text-slate-500" />
                    Change Password
                  </button>
                </div>
                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2 rounded-[3px] px-3 py-2 text-[13px] font-medium text-red-700 hover:bg-red-50"
                    data-testid="logout-button"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  React.useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileSidebarOpen, setMobileSidebarOpen]);

  return (
    <>
      <aside
        className={cn(
          "hidden h-full shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block",
          isSidebarCollapsed ? "w-[56px]" : "w-[172px]",
        )}
      >
        {renderNavContent(false)}
      </aside>

      {isMobileSidebarOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[210px] max-w-[82vw] flex-col bg-[#FFFFFF] shadow-2xl">
            {renderNavContent(true)}
          </div>
        </div>
      ) : null}
      <ChangePasswordDialog
        open={isPasswordDialogOpen}
        onOpenChange={setIsPasswordDialogOpen}
      />
    </>
  );
}
