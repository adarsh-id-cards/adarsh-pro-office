"""Adarsh Pro Master SSO consumer & Master Bridge API for Adarsh Pro Office."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from collections import deque

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.http import HttpResponse, JsonResponse
from django.shortcuts import redirect
from django.views.decorators.csrf import csrf_exempt

User = get_user_model()
APP_KEY = "office"
_USED_JTIS: deque[str] = deque(maxlen=500)


def _secret() -> bytes:
    return (os.getenv("PRO_MASTER_SSO_SECRET") or getattr(settings, "PRO_MASTER_SSO_SECRET", "") or "").encode("utf-8")


def _api_key() -> str:
    return (os.getenv("PRO_MASTER_API_KEY") or getattr(settings, "PRO_MASTER_API_KEY", "") or "").strip()


def _check_bridge_key(request) -> bool:
    expected = _api_key()
    if not expected:
        return False
    provided = (request.META.get("HTTP_X_PRO_MASTER_KEY") or "").strip()
    return hmac.compare_digest(provided, expected)


def _verify_ticket(ticket: str) -> dict | None:
    secret = _secret()
    if not secret or not ticket or "." not in ticket:
        return None
    try:
        body_b64, sig_b64 = ticket.split(".", 1)
        expected_sig = hmac.new(secret, body_b64.encode("ascii"), hashlib.sha256).digest()
        exp_b64 = base64.urlsafe_b64encode(expected_sig).rstrip(b"=").decode("ascii")
        if not hmac.compare_digest(sig_b64, exp_b64):
            return None
        padded = body_b64 + "=" * (-len(body_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if payload.get("iss") != "adarsh-pro-master" or payload.get("aud") != APP_KEY:
            return None
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        jti = str(payload.get("jti") or "")
        if not jti or jti in _USED_JTIS:
            return None
        import tempfile
        jti_hash = hashlib.sha256(f"{APP_KEY}:{jti}".encode("utf-8")).hexdigest()
        jti_dir = os.path.join(tempfile.gettempdir(), "adarsh_sso_jti")
        os.makedirs(jti_dir, exist_ok=True)
        marker = os.path.join(jti_dir, jti_hash)
        try:
            fd = os.open(marker, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.close(fd)
        except FileExistsError:
            return None
        _USED_JTIS.append(jti)
        try:
            cutoff = time.time() - 300
            for fn in os.listdir(jti_dir):
                fp = os.path.join(jti_dir, fn)
                if os.path.getmtime(fp) < cutoff:
                    os.unlink(fp)
        except Exception:
            pass
        return payload
    except Exception:
        return None


PERM_FIELDS = (
    "can_access_id_card",
    "can_access_lanyard",
    "can_create_orders",
    "can_delete_orders",
    "can_update_stage",
    "can_dispatch_orders",
    "can_manage_labour",
    "can_manage_clients",
    "can_manage_items",
    "can_manage_employees",
)


def _upsert_user(data: dict):
    email = str(data.get("email") or "").strip().lower()
    old_email = str(data.get("old_email") or email).strip().lower()
    req_username = str(data.get("username") or "").strip()
    old_username = str(data.get("old_username") or req_username).strip()
    if not email:
        return None
    role_tier = str(data.get("role") or "MANAGER").upper()
    password = data.get("password")
    is_active = bool(data.get("is_active", True))
    full_name = str(data.get("full_name") or "").strip() or f"{data.get('first_name','')} {data.get('last_name','')}".strip() or email.split("@")[0]

    target_role = "owner_admin" if role_tier in ("PRO_ADMIN", "SUPER_ADMIN") else "office_worker"
    perms = set(data.get("permissions") or [])

    user = (
        User.objects.filter(email__iexact=old_email).first()
        or (User.objects.filter(username__iexact=old_username).first() if old_username and hasattr(User, "username") else None)
        or User.objects.filter(email__iexact=email).first()
        or (User.objects.filter(username__iexact=req_username).first() if req_username and hasattr(User, "username") else None)
    )
    if not user:
        kwargs = {
            "email": email,
            "password": password or User.objects.make_random_password(24),
            "role": target_role,
            "is_active": is_active,
        }
        if hasattr(User, "username") and req_username:
            kwargs["username"] = req_username
        if hasattr(User, "full_name"):
            kwargs["full_name"] = full_name
        user = User.objects.create_user(**kwargs)
    else:
        if email and (user.email or "").lower() != email and not User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
            user.email = email
        if hasattr(user, "username") and req_username and user.username != req_username and not User.objects.filter(username__iexact=req_username).exclude(pk=user.pk).exists():
            user.username = req_username
        user.role = target_role
        user.is_active = is_active
        if hasattr(user, "full_name") and full_name:
            user.full_name = full_name
        if role_tier == "PRO_ADMIN" and hasattr(user, "is_superuser"):
            user.is_superuser = True
        if password:
            user.set_password(password)

    if role_tier in ("PRO_ADMIN", "SUPER_ADMIN"):
        for f in PERM_FIELDS:
            if hasattr(user, f):
                setattr(user, f, True)
    else:
        for f in PERM_FIELDS:
            if hasattr(user, f):
                setattr(user, f, (f in perms or "*" in perms))
    user.save()
    return user


def _safe_next(raw, fallback="/"):
    val = str(raw or "").strip()
    if not val or not val.startswith("/") or val.startswith("//") or "\r" in val or "\n" in val:
        return fallback
    return val[:400]


def sso_consume_view(request):
    payload = _verify_ticket(request.GET.get("ticket", ""))
    if not payload:
        return HttpResponse("Invalid or expired Pro Master SSO ticket.", status=403)
    user = _upsert_user({**payload, "is_active": True})
    if not user or not user.is_active:
        return HttpResponse("Account unavailable.", status=403)
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return redirect(_safe_next(payload.get("next"), "/"))


def master_summary_view(request):
    if not _check_bridge_key(request):
        return JsonResponse({"detail": "Unauthorized"}, status=401)
    try:
        from django.db.models import Count, Sum
        from django.db.models.functions import Coalesce
        from apps.orders.models import Order
        from apps.orders.serializers import OrderListSerializer

        qs = (
            Order.objects.select_related("client", "original_order", "created_by")
            .prefetch_related(
                "items",
                "items__lanyard_size_option",
                "items__hook_option",
                "items__holder_option",
                "items__production_job",
                "items__production_job__making_labourer",
                "items__production_job__making_assignments",
                "items__production_job__making_assignments__labourer",
            )
            .annotate(
                item_count=Count("items", distinct=True),
                total_ordered_quantity=Coalesce(Sum("items__ordered_quantity"), 0),
                total_dispatched_quantity=Coalesce(Sum("items__dispatched_quantity"), 0),
                total_nil_quantity=Coalesce(Sum("items__nil_quantity"), 0),
                replacement_orders_count=Count("replacement_orders", distinct=True),
            )
            .order_by("-created_at")
        )

        total = Order.objects.count()
        counts = {r["status"]: r["c"] for r in Order.objects.values("status").annotate(c=Count("id"))}
        completed = counts.get("completed", 0)
        cancelled = counts.get("cancelled", 0)
        active = max(0, total - completed - cancelled)

        serialized = OrderListSerializer(qs[:60], many=True).data

        # Compute In Office totals matching OrdersWorkflowCard.tsx
        eligible_stages = {"ready_to_dispatch", "partial_dispatch", "completed"}
        office_total = 0
        office_id_cards = 0
        office_lanyards = 0
        for o in serialized:
            for item in (o.get("items_summary") or []):
                pj = item.get("production_job") or {}
                stage_k = o.get("stage_key") or ""
                if stage_k in eligible_stages or pj.get("is_ready_for_dispatch"):
                    left = max(
                        0,
                        int(item.get("ordered_quantity") or 0)
                        - int(item.get("dispatched_quantity") or 0)
                        - int(item.get("nil_quantity") or 0),
                    )
                    office_total += left
                    if item.get("category") == "id_card":
                        office_id_cards += left
                    elif item.get("category") == "lanyard":
                        office_lanyards += left

        return JsonResponse({
            "layout": "pro_office",
            "kpis": [],
            "scope_totals": {
                "all": total,
                "active": active,
                "completed": completed,
                "cancelled": cancelled,
            },
            "office_totals": {
                "total": office_total,
                "id_cards": office_id_cards,
                "lanyards": office_lanyards,
            },
            "orders": serialized,
            "order_rows": [
                {
                    "id": str(o.get("id")),
                    "order_number": str(o.get("order_number")),
                    "client": str(o.get("client_name") or "—"),
                    "order_type": str(o.get("order_type_label") or "—"),
                    "order_date": str(o.get("order_date") or "—"),
                    "status": str(o.get("stage_label") or o.get("status_label") or "—"),
                }
                for o in serialized
            ],
            "section_title": "Orders",
            "items": [
                {
                    "id": str(o.get("id")),
                    "title": f"{o.get('order_number')} — {o.get('client_name') or '—'}",
                    "subtitle": f"{o.get('stage_label') or o.get('status_label')} • Qty {o.get('total_ordered_quantity', 0)}",
                    "status": str(o.get("status_label") or o.get("status") or ""),
                }
                for o in serialized[:15]
            ],
        })
    except Exception as exc:
        return JsonResponse({"detail": str(exc)}, status=500)


@csrf_exempt
def master_sync_user_view(request):
    if request.method != "POST":
        return JsonResponse({"detail": "Method not allowed"}, status=405)
    if not _check_bridge_key(request):
        return JsonResponse({"detail": "Unauthorized"}, status=401)
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
        user = _upsert_user(data)
        if not user:
            return JsonResponse({"detail": "Email required"}, status=400)
        return JsonResponse({"ok": True, "user_id": str(user.id), "email": user.email})
    except Exception as exc:
        return JsonResponse({"detail": str(exc)}, status=400)


@csrf_exempt
def master_action_view(request):
    if request.method != "POST":
        return JsonResponse({"detail": "Method not allowed"}, status=405)
    if not _check_bridge_key(request):
        return JsonResponse({"detail": "Unauthorized"}, status=401)
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
        action = str(data.get("action") or "").strip()
        if action == "update_order_notes":
            from apps.orders.models import Order
            order = Order.objects.filter(id=data.get("target_id")).first()
            if not order:
                return JsonResponse({"detail": "Order not found"}, status=404)
            order.notes = str(data.get("notes") or "").strip()
            order.save(update_fields=["notes", "updated_at"])
            return JsonResponse({"ok": True, "id": str(order.id), "notes": order.notes})
        return JsonResponse({"detail": "Unsupported action"}, status=400)
    except Exception as exc:
        return JsonResponse({"detail": str(exc)}, status=400)
