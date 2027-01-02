"""Root URL configuration for Pro Office backend.

All REST API endpoints are versioned under `/api/v1/`.
"""
from django.urls import include, path

from . import master_bridge

api_v1_patterns = [
    path("", include("apps.common.urls")),
    path("auth/sso/consume/", master_bridge.sso_consume_view, name="master-sso-consume"),
    path("master-bridge/summary/", master_bridge.master_summary_view, name="master-bridge-summary"),
    path("master-bridge/sync-user/", master_bridge.master_sync_user_view, name="master-bridge-sync-user"),
    path("master-bridge/action/", master_bridge.master_action_view, name="master-bridge-action"),
    path("auth/", include("apps.accounts.urls")),
    path("audit-logs/", include("apps.audit_logs.urls")),
    path("catalog/", include("apps.catalog.urls")),
    path("clients/", include("apps.clients.urls")),
    path("orders/", include("apps.orders.urls")),
    path("order-items/", include("apps.orders.item_urls")),
    path("production/", include("apps.production.urls")),
    path("printing-runs/", include("apps.production.printing_run_urls")),
    path("labourers/", include("apps.labour.urls")),
]

urlpatterns = [
    path("api/v1/", include((api_v1_patterns, "v1"), namespace="v1")),
]
