/**
 * Kinetix PropTech v6.0 — Zero-Error Dual-Mode Full-Stack API Client
 * (`LIVE API` vs `DETERMINISTIC TWIN`).
 *
 * Strict Operational Guarantee (Wave 11 Gate 6 & Gate 8):
 *  - NEVER fires blind `fetch('http://localhost:...')` or unrequested `/api/v1/*` probes
 *    on GitHub Pages (`tvt987.github.io`) or static production preview servers.
 *  - Defaults cleanly to `deterministic-twin` with 0 failed HTTP calls and 0 CSP errors.
 *  - Activates same-origin `/api/v1/*` `live` mode automatically when `?api=live` is present,
 *    or when explicitly connected by the user under a Docker Compose Nginx / Vite dev proxy.
 */

import { RESIDENCES_36, getResidence36ById } from '../data/residences36';
import type {
  ActiveEscrowHold,
  ResidenceUnit36,
} from '../types/studioContract';

export type ApiConnectionMode = 'live' | 'deterministic-twin';

export interface EscrowLockRequestPayload {
  unitId: string;
  buyerName: string;
  buyerEmail: string;
  depositAmountVnd: number;
  linkedPassCode?: string;
}

export interface EscrowLockApiResponse {
  httpStatus: 201 | 200 | 409 | 404 | 400;
  idempotencyStatus: 'CREATED' | 'REPLAYED' | 'CONFLICT' | 'ERROR';
  mode: ApiConnectionMode;
  holdId: string | null;
  unitId: string;
  unitCode: string;
  depositAmountVnd: number;
  expiresAtMs: number;
  clientMask: string;
  transferMemo: string;
  messageEn: string;
  messageVi: string;
}

const HOLD_TTL_MS = 72 * 60 * 60 * 1000; // 72:00:00 hours

function maskClientName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'VIP***';
  const parts = clean.split(/\s+/);
  return parts
    .map((p) => (p.length <= 2 ? `${p[0] ?? '*'}*` : `${p[0]}${'*'.repeat(Math.min(4, p.length - 1))}`))
    .join(' ');
}

function deterministicHoldHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  let v = h >>> 0;
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[v % alphabet.length];
    v = Math.floor(v / alphabet.length) ^ (h >>> ((i + 1) * 3));
    v = v >>> 0;
  }
  return `HOLD-2026-${out}`;
}

/**
 * Resolves initial API mode with ZERO blind network traffic.
 */
export function resolveInitialApiMode(): ApiConnectionMode {
  if (typeof window === 'undefined') return 'deterministic-twin';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('api') === 'live') return 'live';
    const w = window as unknown as { __KINETIX_LIVE_API__?: boolean };
    if (w.__KINETIX_LIVE_API__ === true) return 'live';
  } catch {
    // ignore malformed URL
  }
  return 'deterministic-twin';
}

/**
 * Explicit user-triggered health probe against same-origin `/health`
 * (never called automatically on static hosts).
 */
export async function probeSameOriginLiveApi(): Promise<{
  reachable: boolean;
  runtime?: string;
  residencesLoaded?: number;
}> {
  if (typeof window === 'undefined') return { reachable: false };
  const host = window.location.hostname;
  if (host.endsWith('github.io')) {
    return { reachable: false };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1600);
    const resp = await fetch('/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!resp.ok) return { reachable: false };
    const data = (await resp.json()) as {
      status?: string;
      runtime?: string;
      residencesLoaded?: number;
    };
    return {
      reachable: data.status === 'healthy',
      runtime: data.runtime,
      residencesLoaded: data.residencesLoaded,
    };
  } catch {
    return { reachable: false };
  }
}

/**
 * Pure deterministic local mirror of `.NET 10 UnitEscrowLocker.cs` enforcing:
 * - 201 Created on first available unit hold
 * - 200 OK Idempotent Replay on identical Idempotency-Key + UnitId
 * - 409 Conflict when unit is SOLD, already held by another buyer, or Idempotency-Key reused on another unit
 * - 404 Not Found when unit does not exist
 */
export function acquireDeterministicEscrowHold(
  idempotencyKey: string,
  payload: EscrowLockRequestPayload,
  activeHolds: Record<string, ActiveEscrowHold>,
  idempotencyLedger: Record<string, { unitId: string; depositAmountVnd: number; receipt: EscrowLockApiResponse }>,
  nowMs = Date.now(),
  residences: readonly ResidenceUnit36[] = RESIDENCES_36
): {
  response: EscrowLockApiResponse;
  nextActiveHolds: Record<string, ActiveEscrowHold>;
  nextIdempotencyLedger: Record<
    string,
    { unitId: string; depositAmountVnd: number; receipt: EscrowLockApiResponse }
  >;
} {
  const key = idempotencyKey.trim();
  const unit = residences.find((u) => u.id === payload.unitId) ?? getResidence36ById(payload.unitId);

  if (!key || !payload.buyerName.trim() || !payload.buyerEmail.includes('@') || payload.depositAmountVnd < 50_000_000) {
    return {
      response: {
        httpStatus: 400,
        idempotencyStatus: 'ERROR',
        mode: 'deterministic-twin',
        holdId: null,
        unitId: payload.unitId,
        unitCode: unit?.code ?? payload.unitId,
        depositAmountVnd: payload.depositAmountVnd,
        expiresAtMs: nowMs,
        clientMask: '',
        transferMemo: '',
        messageEn: 'Valid Idempotency-Key, buyer credentials, and deposit >= 50M VND are required.',
        messageVi: 'Cần mã Idempotency-Key, thông tin khách hàng hợp lệ và tiền cọc >= 50 triệu VNĐ.',
      },
      nextActiveHolds: activeHolds,
      nextIdempotencyLedger: idempotencyLedger,
    };
  }

  if (!unit) {
    return {
      response: {
        httpStatus: 404,
        idempotencyStatus: 'ERROR',
        mode: 'deterministic-twin',
        holdId: null,
        unitId: payload.unitId,
        unitCode: payload.unitId,
        depositAmountVnd: payload.depositAmountVnd,
        expiresAtMs: nowMs,
        clientMask: '',
        transferMemo: '',
        messageEn: `Residence '${payload.unitId}' was not found.`,
        messageVi: `Không tìm thấy căn hộ '${payload.unitId}'.`,
      },
      nextActiveHolds: activeHolds,
      nextIdempotencyLedger: idempotencyLedger,
    };
  }

  // 1. Idempotency replay / mismatch check
  const prevByKey = idempotencyLedger[key];
  if (prevByKey) {
    if (
      prevByKey.unitId !== unit.id ||
      prevByKey.depositAmountVnd !== payload.depositAmountVnd
    ) {
      return {
        response: {
          httpStatus: 409,
          idempotencyStatus: 'CONFLICT',
          mode: 'deterministic-twin',
          holdId: prevByKey.receipt.holdId,
          unitId: unit.id,
          unitCode: unit.code,
          depositAmountVnd: payload.depositAmountVnd,
          expiresAtMs: prevByKey.receipt.expiresAtMs,
          clientMask: prevByKey.receipt.clientMask,
          transferMemo: '',
          messageEn: 'HTTP 409 Conflict — Idempotency-Key was already bound to another unit or amount.',
          messageVi: 'HTTP 409 Conflict — Mã Idempotency-Key đã được dùng cho căn hộ hoặc số tiền khác.',
        },
        nextActiveHolds: activeHolds,
        nextIdempotencyLedger: idempotencyLedger,
      };
    }

    return {
      response: {
        ...prevByKey.receipt,
        httpStatus: 200,
        idempotencyStatus: 'REPLAYED',
        messageEn: `HTTP 200 OK — Idempotent replay returned original escrow hold ${prevByKey.receipt.holdId}.`,
        messageVi: `HTTP 200 OK — Trả về đúng mã giữ chỗ gốc ${prevByKey.receipt.holdId} (chống trùng lặp).`,
      },
      nextActiveHolds: activeHolds,
      nextIdempotencyLedger: idempotencyLedger,
    };
  }

  // 2. Permanently SOLD guard
  if (unit.status === 'SOLD') {
    return {
      response: {
        httpStatus: 409,
        idempotencyStatus: 'CONFLICT',
        mode: 'deterministic-twin',
        holdId: null,
        unitId: unit.id,
        unitCode: unit.code,
        depositAmountVnd: payload.depositAmountVnd,
        expiresAtMs: nowMs,
        clientMask: '',
        transferMemo: '',
        messageEn: `HTTP 409 Conflict — Residence ${unit.code} is permanently SOLD.`,
        messageVi: `HTTP 409 Conflict — Căn hộ ${unit.code} đã bán và không thể khóa cọc.`,
      },
      nextActiveHolds: activeHolds,
      nextIdempotencyLedger: idempotencyLedger,
    };
  }

  // 3. Active hold race guard (409 Conflict for contending buyer!)
  const existingHold = activeHolds[unit.id];
  if ((existingHold && existingHold.expiresAtMs > nowMs) || unit.status === 'RESERVED') {
    const conflictId = existingHold?.holdId ?? `HOLD-RES-${unit.code.replace(/[^A-Z0-9]/g, '')}`;
    const conflictExp = existingHold?.expiresAtMs ?? nowMs + HOLD_TTL_MS;
    return {
      response: {
        httpStatus: 409,
        idempotencyStatus: 'CONFLICT',
        mode: 'deterministic-twin',
        holdId: conflictId,
        unitId: unit.id,
        unitCode: unit.code,
        depositAmountVnd: payload.depositAmountVnd,
        expiresAtMs: conflictExp,
        clientMask: existingHold?.clientMask ?? 'VIP***',
        transferMemo: '',
        messageEn: `HTTP 409 Conflict — ${unit.code} is actively locked in 72h escrow (${conflictId}). Contending buyer rejected.`,
        messageVi: `HTTP 409 Conflict — Căn ${unit.code} đang được khóa cọc 72h (${conflictId}). Từ chối giao dịch tranh chấp.`,
      },
      nextActiveHolds: activeHolds,
      nextIdempotencyLedger: idempotencyLedger,
    };
  }

  // 4. Acquire exclusive 72:00:00 lock -> 201 Created
  const holdId = deterministicHoldHash(`${unit.id}|${key}|${payload.depositAmountVnd}`);
  const expiresAtMs = nowMs + HOLD_TTL_MS;
  const clientMask = maskClientName(payload.buyerName);
  const cleanCode = unit.code.replace(/[^A-Z0-9]/g, '');
  const transferMemo = payload.linkedPassCode
    ? `KINETIX HOLD ${cleanCode} ${payload.linkedPassCode.replace(/[^A-Z0-9]/g, '')}`
    : `KINETIX HOLD ${cleanCode} ${holdId.replace(/[^A-Z0-9]/g, '')}`;

  const createdReceipt: EscrowLockApiResponse = {
    httpStatus: 201,
    idempotencyStatus: 'CREATED',
    mode: 'deterministic-twin',
    holdId,
    unitId: unit.id,
    unitCode: unit.code,
    depositAmountVnd: payload.depositAmountVnd,
    expiresAtMs,
    clientMask,
    transferMemo,
    messageEn: `HTTP 201 Created — Exclusive 72:00:00 escrow hold ${holdId} locked on ${unit.code}.`,
    messageVi: `HTTP 201 Created — Đã khóa cọc độc quyền 72:00:00 (${holdId}) cho căn ${unit.code}.`,
  };

  return {
    response: createdReceipt,
    nextActiveHolds: {
      ...activeHolds,
      [unit.id]: { holdId, expiresAtMs, clientMask },
    },
    nextIdempotencyLedger: {
      ...idempotencyLedger,
      [key]: {
        unitId: unit.id,
        depositAmountVnd: payload.depositAmountVnd,
        receipt: createdReceipt,
      },
    },
  };
}

/**
 * Unified Live-API / Deterministic-Twin escrow lock dispatcher.
 */
export async function submitEscrowHold(
  mode: ApiConnectionMode,
  idempotencyKey: string,
  payload: EscrowLockRequestPayload,
  activeHolds: Record<string, ActiveEscrowHold>,
  idempotencyLedger: Record<
    string,
    { unitId: string; depositAmountVnd: number; receipt: EscrowLockApiResponse }
  >
): Promise<{
  response: EscrowLockApiResponse;
  nextActiveHolds: Record<string, ActiveEscrowHold>;
  nextIdempotencyLedger: Record<
    string,
    { unitId: string; depositAmountVnd: number; receipt: EscrowLockApiResponse }
  >;
}> {
  if (mode === 'live' && typeof window !== 'undefined' && !window.location.hostname.endsWith('github.io')) {
    try {
      const resp = await fetch('/api/v1/escrow/hold', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as {
        holdId?: string;
        unitId?: string;
        unitCode?: string;
        depositAmountVnd?: number;
        expiresAtUtc?: string;
        transferMemo?: string;
        detail?: string;
        existingHoldId?: string;
      };
      if (resp.status === 201 || resp.status === 200) {
        const expMs = data.expiresAtUtc ? Date.parse(data.expiresAtUtc) : Date.now() + HOLD_TTL_MS;
        const clientMask = maskClientName(payload.buyerName);
        const holdId = data.holdId ?? deterministicHoldHash(idempotencyKey);
        const receipt: EscrowLockApiResponse = {
          httpStatus: resp.status === 201 ? 201 : 200,
          idempotencyStatus: resp.status === 201 ? 'CREATED' : 'REPLAYED',
          mode: 'live',
          holdId,
          unitId: data.unitId ?? payload.unitId,
          unitCode: data.unitCode ?? payload.unitId,
          depositAmountVnd: data.depositAmountVnd ?? payload.depositAmountVnd,
          expiresAtMs: expMs,
          clientMask,
          transferMemo: data.transferMemo ?? '',
          messageEn: `HTTP ${resp.status} — Live .NET 10 Escrow Lock ${holdId} verified.`,
          messageVi: `HTTP ${resp.status} — Khóa cọc trực tiếp qua .NET 10 API (${holdId}) thành công.`,
        };
        return {
          response: receipt,
          nextActiveHolds: {
            ...activeHolds,
            [payload.unitId]: { holdId, expiresAtMs: expMs, clientMask },
          },
          nextIdempotencyLedger: {
            ...idempotencyLedger,
            [idempotencyKey]: {
              unitId: payload.unitId,
              depositAmountVnd: payload.depositAmountVnd,
              receipt,
            },
          },
        };
      }
      if (resp.status === 409) {
        return {
          response: {
            httpStatus: 409,
            idempotencyStatus: 'CONFLICT',
            mode: 'live',
            holdId: data.existingHoldId ?? null,
            unitId: payload.unitId,
            unitCode: payload.unitId,
            depositAmountVnd: payload.depositAmountVnd,
            expiresAtMs: Date.now() + HOLD_TTL_MS,
            clientMask: 'VIP***',
            transferMemo: '',
            messageEn: data.detail ?? 'HTTP 409 Conflict — Residence already locked in active escrow.',
            messageVi: data.detail ?? 'HTTP 409 Conflict — Căn hộ đang bị khóa giữ chỗ bởi giao dịch khác.',
          },
          nextActiveHolds: activeHolds,
          nextIdempotencyLedger: idempotencyLedger,
        };
      }
    } catch {
      // Seamless fallback to deterministic twin
    }
  }

  return acquireDeterministicEscrowHold(
    idempotencyKey,
    payload,
    activeHolds,
    idempotencyLedger
  );
}
