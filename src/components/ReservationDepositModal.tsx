import React, { useEffect, useMemo, useState } from 'react';
import type {
  ActiveEscrowHold,
  CurrencyCode,
  ResidenceUnit36,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import {
  TECHCOMBANK_VIETQR_CONFIG,
  buildDepositTransferMemo,
  buildEmvCoVietQrPayload,
} from '../engines/vietQrEngine';
import { generateDeterministicQrMatrix } from '../engines/vipPassEngine';
import { formatCurrency } from '../engines/currencyEngine';
import type { ApiConnectionMode, EscrowLockApiResponse } from '../engines/apiClient';
import { CloseIcon, ShieldCheckIcon } from './Icons';

export interface ReservationDepositModalProps {
  isOpen: boolean;
  unit: ResidenceUnit36;
  activeHold?: ActiveEscrowHold;
  apiMode: ApiConnectionMode;
  currency: CurrencyCode;
  lang: Language;
  onClose: () => void;
  onSubmitEscrowLock: (params: {
    idempotencyKey: string;
    unitId: string;
    buyerName: string;
    buyerEmail: string;
    depositAmountVnd: number;
  }) => Promise<EscrowLockApiResponse>;
}

const DEPOSIT_TIERS = [100_000_000, 200_000_000, 500_000_000] as const;

export const ReservationDepositModal: React.FC<ReservationDepositModalProps> = ({
  isOpen,
  unit,
  activeHold,
  apiMode,
  currency,
  lang,
  onClose,
  onSubmitEscrowLock,
}) => {
  const isVi = lang === 'vi';
  const [buyerName, setBuyerName] = useState('Nguyen Minh Quan');
  const [buyerEmail, setBuyerEmail] = useState('quan.nguyen@privatewealth.vn');
  const [depositAmountVnd, setDepositAmountVnd] = useState<number>(200_000_000);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    `idem-${unit.id}-primary-001`
  );
  const [lastResult, setLastResult] = useState<EscrowLockApiResponse | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const transferMemo = useMemo(
    () => buildDepositTransferMemo(unit.code),
    [unit.code]
  );

  // 100% Local Deterministic EMVCo VietQR Payload & Inline 21x21 SVG (ZERO external CDN fetch!)
  const emvPayload = useMemo(
    () => buildEmvCoVietQrPayload(depositAmountVnd, transferMemo),
    [depositAmountVnd, transferMemo]
  );
  const qrMatrix = useMemo(
    () => generateDeterministicQrMatrix(emvPayload),
    [emvPayload]
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runLock = async (overrideKey?: string, overrideBuyer?: string) => {
    setIsBusy(true);
    try {
      const res = await onSubmitEscrowLock({
        idempotencyKey: overrideKey ?? idempotencyKey,
        unitId: unit.id,
        buyerName: overrideBuyer ?? buyerName,
        buyerEmail: overrideBuyer ? 'contender@rivalcapital.sg' : buyerEmail,
        depositAmountVnd,
      });
      setLastResult(res);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--backdrop-veil)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Khóa cọc giữ chỗ 72 giờ' : '72-Hour Exclusive Escrow Lock'}
      data-testid="escrow-modal"
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-sm border shadow-2xl"
        style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-strong)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ backgroundColor: 'var(--masthead-bg)', borderColor: 'var(--masthead-border)', color: 'var(--masthead-ink)' }}
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheckIcon className="h-4 w-4 text-[#E4BD6F]" />
            <div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.16em] text-[#E4BD6F] uppercase">
                {isVi
                  ? `KHÓA CỌC KÝ QUỸ 72:00:00 · ${unit.code} (TẦNG ${unit.floor})`
                  : `72:00:00 EXCLUSIVE ESCROW LOCK · ${unit.code} (FLOOR ${unit.floor})`}
              </div>
              <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                POST /api/v1/escrow/hold · Idempotency-Key · HTTP 201 / 200 / 409 · [{apiMode.toUpperCase()}]
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close escrow modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[#FAF8F4]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-12">
          {/* Left Form */}
          <div className="space-y-3 sm:col-span-7">
            <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                {unit.code} — {isVi ? unit.nameVi : unit.nameEn}
              </div>
              <div className="font-mono-tabular mt-0.5 text-xs" style={{ color: 'var(--accent)' }}>
                {formatCurrency(unit.priceVnd, currency, lang)} · {unit.areaSqm.toFixed(1)} m²
              </div>
            </div>

            <div>
              <label className="font-mono-tabular block text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Tên Nhà Đầu Tư' : 'Buyer Legal Name'}
              </label>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="mt-1 w-full rounded-sm border px-2.5 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label className="font-mono-tabular block text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Email Xác Nhận Ký Quỹ' : 'Escrow Confirmation Email'}
              </label>
              <input
                type="email"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                className="mt-1 w-full rounded-sm border px-2.5 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <span className="font-mono-tabular block text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Mức Ký Quỹ Hoàn Lại' : 'Refundable Escrow Deposit'}
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {DEPOSIT_TIERS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDepositAmountVnd(amt)}
                    className="font-mono-tabular cursor-pointer rounded-sm border py-1.5 text-[10.5px] font-bold"
                    style={{
                      borderColor: depositAmountVnd === amt ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: depositAmountVnd === amt ? 'var(--accent-soft)' : 'var(--bg-secondary)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    {formatCurrency(amt, currency, lang, { compact: true })}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="font-mono-tabular block text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                Idempotency-Key Header
              </label>
              <input
                type="text"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-sm border px-2.5 py-1.5 text-[11px]"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            {/* Action Triggers: Primary Lock (201), Idempotent Retry (200), Contending Buyer Race (409) */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={isBusy}
                data-testid="escrow-lock-submit-btn"
                onClick={() => runLock()}
                className="font-mono-tabular w-full cursor-pointer rounded-sm py-2.5 text-xs font-bold tracking-[0.08em] uppercase"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                {activeHold
                  ? isVi ? 'Gửi Lại Idempotent Retry (HTTP 200)' : 'Replay Same Idempotency-Key (HTTP 200)'
                  : isVi ? 'Khóa Cọc Độc Quyền 72:00:00 (HTTP 201)' : 'Acquire Exclusive 72:00:00 Lock (HTTP 201)'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                data-testid="escrow-simulate-409-btn"
                onClick={() =>
                  runLock(`idem-contending-${unit.id}-${Date.now()}`, 'Rival Buyer B')
                }
                className="font-mono-tabular w-full cursor-pointer rounded-sm border py-2 text-[10.5px] font-bold uppercase"
                style={{
                  borderColor: 'var(--status-sold-border)',
                  backgroundColor: 'var(--status-sold-bg)',
                  color: 'var(--status-sold)',
                }}
              >
                {isVi
                  ? 'Mô Phỏng Tranh Chấp Người Mua Thứ 2 (Kiểm Định HTTP 409 Conflict)'
                  : 'Simulate Contending Buyer Race (Verify HTTP 409 Conflict)'}
              </button>
            </div>

            {/* Live HTTP Response Banner */}
            {lastResult && (
              <div
                className="rounded-sm border p-3 text-xs"
                data-testid="escrow-http-status-banner"
                style={{
                  borderColor:
                    lastResult.httpStatus === 201 || lastResult.httpStatus === 200
                      ? 'var(--status-available-border)'
                      : 'var(--status-sold-border)',
                  backgroundColor:
                    lastResult.httpStatus === 201 || lastResult.httpStatus === 200
                      ? 'var(--status-available-bg)'
                      : 'var(--status-sold-bg)',
                  color:
                    lastResult.httpStatus === 201 || lastResult.httpStatus === 200
                      ? 'var(--status-available)'
                      : 'var(--status-sold)',
                }}
              >
                <div className="font-mono-tabular font-bold">
                  HTTP {lastResult.httpStatus} · {lastResult.idempotencyStatus}
                </div>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-primary)' }}>
                  {isVi ? lastResult.messageVi : lastResult.messageEn}
                </p>
              </div>
            )}
          </div>

          {/* Right Local EMVCo VietQR Panel (100% Zero-External-CDN SVG) */}
          <div className="flex flex-col items-center justify-between rounded-sm border p-4 sm:col-span-5" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-center">
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                EMVCO VIETQR · NAPAS 247
              </div>
              <div className="mt-0.5 text-[11px] font-semibold" style={{ color: 'var(--text-heading)' }}>
                Techcombank ({TECHCOMBANK_VIETQR_CONFIG.bankBin})
              </div>
            </div>

            {/* Pure Local 21x21 Deterministic SVG QR Code */}
            <div className="my-3 rounded-sm border bg-white p-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <svg viewBox="0 0 21 21" className="h-40 w-40" shapeRendering="crispEdges" role="img" aria-label="EMVCo VietQR Escrow Matrix">
                <rect width="21" height="21" fill="#FFFFFF" />
                {qrMatrix.map((row, rIdx) =>
                  row.map((on, cIdx) =>
                    on ? (
                      <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#0B1628" />
                    ) : null
                  )
                )}
              </svg>
            </div>

            <div className="w-full space-y-1 border-t pt-2.5 text-[10.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>STK:</span>
                <span className="font-mono-tabular font-bold" style={{ color: 'var(--text-heading)' }}>
                  {TECHCOMBANK_VIETQR_CONFIG.accountNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>{isVi ? 'Thụ Hưởng:' : 'Account:'}</span>
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-heading)' }}>
                  {TECHCOMBANK_VIETQR_CONFIG.accountName}
                </span>
              </div>
              <div className="pt-1">
                <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Nội Dung Chuyển Khoản:' : 'Transfer Reference:'}
                </div>
                <div className="font-mono-tabular mt-0.5 rounded-sm bg-black/5 px-2 py-1 text-[10px] font-bold" style={{ color: 'var(--text-heading)' }}>
                  {transferMemo}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
