import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUiShellStore } from "@/hooks/useToastStore";
import { orderService } from "@/services/orderService";

export function TopHeader(): React.ReactElement {
  const { user, hasPermission } = useAuth();
  const { toggleMobileSidebar, isSidebarCollapsed, toggleSidebarCollapsed } = useUiShellStore();

  const canViewOrders = hasPermission("orders.view");

  const { data: pendingSummary } = useQuery({
    queryKey: ["orders", "pending-summary"],
    queryFn: () => orderService.getPendingSummary(),
    enabled: Boolean(user && canViewOrders),
    staleTime: 30_000,
  });

  const officeTotals = React.useMemo(() => {
    const byAudience = pendingSummary?.office_ready_totals?.by_audience;
    if (pendingSummary?.office_ready_totals) {
      return {
        total: pendingSummary.office_ready_totals.total,
        idCards: pendingSummary.office_ready_totals.id_cards,
        lanyards: pendingSummary.office_ready_totals.lanyards,
        staff: byAudience?.staff?.total ?? 0,
        students: byAudience?.student?.total ?? 0,
        others: byAudience?.other?.total ?? 0,
      };
    }
    return {
      total: pendingSummary?.total_remaining_quantity ?? 0,
      idCards: pendingSummary?.total_id_card_remaining ?? 0,
      lanyards: pendingSummary?.total_lanyard_remaining ?? 0,
      staff: 0,
      students: 0,
      others: 0,
    };
  }, [pendingSummary]);

  return (
    <header className="sticky top-0 z-20 flex h-[46px] items-center justify-between gap-3 border-b border-[#CBD5E1] bg-white px-2">
      {/* Left: Collapse Toggle + Mobile Menu + Global In Office Remaining Summary */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[3px] border border-[#CBD5E1] bg-white text-slate-800 transition-colors hover:bg-[#E2E8F0] hover:text-[#0F172A] lg:inline-flex"
        >
          {isSidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={toggleMobileSidebar}
          className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[3px] border border-[#CBD5E1] text-slate-800 hover:bg-[#E2E8F0] hover:text-[#0F172A] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        {user && canViewOrders ? (
          <Link
            to="/orders?inOffice=1"
            title="In Office remaining stock"
            className="inline-flex h-[30px] max-w-full shrink-0 items-center gap-1.5 overflow-hidden rounded-[3px] border border-[#CBD5E1] bg-slate-100 px-2.5 text-xs text-slate-800 tabular-nums transition-colors hover:border-slate-400 hover:bg-slate-200/80 sm:gap-2 sm:px-3"
            data-testid="navbar-in-office-totals"
          >
            <span className="hidden font-medium text-slate-600 sm:inline">In Office:</span>
            <span className="whitespace-nowrap font-medium text-slate-900">
              {officeTotals.total.toLocaleString("en-IN")} left
            </span>
            <span className="hidden text-slate-300 sm:inline">&bull;</span>
            <span className="hidden items-center gap-1 whitespace-nowrap sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-[2px] bg-indigo-500" />
              ID {officeTotals.idCards.toLocaleString("en-IN")}
            </span>
            <span className="hidden items-center gap-1 whitespace-nowrap sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-[2px] bg-violet-500" />
              Lanyards {officeTotals.lanyards.toLocaleString("en-IN")}
            </span>
          </Link>
        ) : null}

        <div
          id="top-header-nav-slot"
          className="hidden min-w-0 flex-1 items-center lg:flex"
        />
      </div>
    </header>
  );
}
