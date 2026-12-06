import React, {
  Suspense,
  lazy,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_UNIT_36_ID,
  RESIDENCES_36,
  getResidence36ById,
} from './data/residences36';
import type {
  ActiveEscrowHold,
  CameraMode,
  CurrencyCode,
  KinetixStudioState,
  LandmarkId,
  MeasurementPin,
  OverlayMode,
  SeasonId,
  SightlineLandmarkId,
  StagingStyle,
} from './types/studioContract';
import type { Language, ThemeMode } from './types/proptech';
import {
  DEFAULT_FILTER_36,
  filterAndSortResidences36,
  type Residence36FilterState,
} from './engines/residenceFilterCore';
import {
  probeSameOriginLiveApi,
  resolveInitialApiMode,
  submitEscrowHold,
  type EscrowLockApiResponse,
} from './engines/apiClient';
import {
  countSavedVipPasses,
  loadShortlistIds,
  saveShortlistIds,
} from './engines/shortlistStorageCore';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { Footer } from './components/Footer';
import type { VietnamFinanceControlsState } from './components/MortgageSimulator';

const VIETNAM_BANK_FLOATING_BASE_PCT: Record<VietnamFinanceControlsState['bankId'], number> = {
  VCB: 9.8,
  TCB: 10.2,
  BIDV: 9.8,
  HSBC: 9.5,
  SCB: 9.5,
};

// Strictly lazy-loaded deep workbench studios (keeps initial entry JS <= 55 kB!)
const ResidenceExplorer = lazy(() =>
  import('./components/ResidenceExplorer').then((m) => ({ default: m.ResidenceExplorer }))
);
const FloorplanStudio = lazy(() =>
  import('./components/FloorplanStudio').then((m) => ({ default: m.FloorplanStudio }))
);
const BalconySightlineLab = lazy(() =>
  import('./components/BalconySightlineLab').then((m) => ({ default: m.BalconySightlineLab }))
);
const MortgageSimulator = lazy(() =>
  import('./components/MortgageSimulator').then((m) => ({ default: m.MortgageSimulator }))
);
const SaigonYieldMapLab = lazy(() =>
  import('./components/SaigonYieldMapLab').then((m) => ({ default: m.SaigonYieldMapLab }))
);
const ComparisonDrawer = lazy(() =>
  import('./components/ComparisonDrawer').then((m) => ({ default: m.ComparisonDrawer }))
);
const VipVaultDrawer = lazy(() =>
  import('./components/VipVaultDrawer').then((m) => ({ default: m.VipVaultDrawer }))
);
const ReservationDepositModal = lazy(() =>
  import('./components/ReservationDepositModal').then((m) => ({
    default: m.ReservationDepositModal,
  }))
);
const PrintableDossier = lazy(() =>
  import('./components/PrintableDossier').then((m) => ({ default: m.PrintableDossier }))
);
const ProjectDocsDrawer = lazy(() =>
  import('./components/ProjectDocsDrawer').then((m) => ({ default: m.ProjectDocsDrawer }))
);

const VALID_UNIT_IDS = RESIDENCES_36.map((u) => u.id);
const ESCROW_HOLDS_V6_KEY = 'kinetix_v6_active_escrow_holds';

function loadActiveHoldsV6(): Record<string, ActiveEscrowHold> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ESCROW_HOLDS_V6_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ActiveEscrowHold>;
    const now = Date.now();
    const cleaned: Record<string, ActiveEscrowHold> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.holdId === 'string' && typeof v.expiresAtMs === 'number' && v.expiresAtMs > now) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

const StudioBandFallback: React.FC = () => (
  <div
    className="no-print min-h-[540px] border-b py-12"
    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
    aria-hidden="true"
  >
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div className="h-3 w-48 rounded-sm" style={{ backgroundColor: 'var(--border-subtle)' }} />
      <div className="mt-3 h-7 w-80 max-w-full rounded-sm" style={{ backgroundColor: 'var(--border-subtle)' }} />
      <div className="mt-6 h-80 rounded-sm border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }} />
    </div>
  </div>
);

const DeferredStudioBand: React.FC<{
  sectionId: string;
  forceMount: boolean;
  children: React.ReactNode;
}> = ({ sectionId, forceMount, children }) => {
  const [mounted, setMounted] = useState(forceMount);
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (forceMount) {
      setMounted(true);
    }
  }, [forceMount]);

  useEffect(() => {
    if (mounted) return undefined;
    const node = anchorRef.current;
    if (!node || typeof IntersectionObserver !== 'function') {
      setMounted(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px', threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [mounted]);

  if (!mounted) {
    return (
      <div
        id={sectionId}
        ref={anchorRef}
        className="no-print min-h-[520px] scroll-mt-16 border-b"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
      />
    );
  }

  return <Suspense fallback={<StudioBandFallback />}>{children}</Suspense>;
};

export const App: React.FC = () => {
  const [selectedUnitId, setSelectedUnitId] = useState<string>(DEFAULT_UNIT_36_ID);
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Residence36FilterState>(DEFAULT_FILTER_36);
  const [comparisonUnitIds, setComparisonUnitIds] = useState<string[]>(['knx-14sv', 'knx-24sv', 'knx-28p']);
  const [highlightCompareIn3D, setHighlightCompareIn3D] = useState<boolean>(false);
  const [reservedUnitIds, setReservedUnitIds] = useState<Record<string, ActiveEscrowHold>>(loadActiveHoldsV6);
  const [idempotencyLedger, setIdempotencyLedger] = useState<
    Record<string, { unitId: string; depositAmountVnd: number; receipt: EscrowLockApiResponse }>
  >({});

  const [activeStagingStyle, setActiveStagingStyle] = useState<StagingStyle>('quiet-luxury');
  const [activeFloorplanRoomId, setActiveFloorplanRoomId] = useState<string | null>('living');
  const [measurementPins, setMeasurementPins] = useState<MeasurementPin[]>([]);
  const [cutawayFloor, setCutawayFloor] = useState<number | null>(null);

  // Default hero arrival: 09:30 (9.5) Saigon Azure Daylight, Pure ArchViz
  const [timeOfDayHours, setTimeOfDayHours] = useState<number>(9.5);
  const [season, setSeason] = useState<SeasonId>('vernal');
  const [cameraMode, setCameraMode] = useState<CameraMode>('aerial');
  const [showSightlineLasers, setShowSightlineLasers] = useState<boolean>(false);
  const [activeSightlineLandmarkId, setActiveSightlineLandmarkId] = useState<SightlineLandmarkId>(null);
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('archviz-pure');

  const [currency, setCurrency] = useState<CurrencyCode>('VND');
  const [lang, setLang] = useState<Language>('en');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [apiMode, setApiMode] = useState<'live' | 'deterministic-twin'>(resolveInitialApiMode);

  // Persistent VIP Vault
  const [shortlistIds, setShortlistIds] = useState<string[]>(() =>
    loadShortlistIds(VALID_UNIT_IDS)
  );
  const [savedVipPassCount] = useState<number>(() => countSavedVipPasses());

  // Slide-over drawers & modals (NEVER unmount the persistent 3D stage!)
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  const [escrowModalUnitId, setEscrowModalUnitId] = useState<string | null>(null);
  const [unlockedAllStudios, setUnlockedAllStudios] = useState(false);
  const [isPrintMounted, setIsPrintMounted] = useState(false);
  const [pendingPrintTrigger, setPendingPrintTrigger] = useState(false);

  useEffect(() => {
    const onBeforePrint = () => setIsPrintMounted(true);
    window.addEventListener('beforeprint', onBeforePrint);
    return () => window.removeEventListener('beforeprint', onBeforePrint);
  }, []);

  useEffect(() => {
    if (!pendingPrintTrigger || !isPrintMounted) return undefined;
    const timer = window.setTimeout(() => {
      setPendingPrintTrigger(false);
      window.print();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [pendingPrintTrigger, isPrintMounted]);

  useEffect(() => {
    const anyOverlayOpen =
      isCompareOpen || isVaultOpen || isDocsOpen || Boolean(escrowModalUnitId);
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: anyOverlayOpen } })
    );
  }, [isCompareOpen, isVaultOpen, isDocsOpen, escrowModalUnitId]);

  // Vietnam 5-Bank Finance Workbench Controls
  const [financeControls, setFinanceControls] = useState<VietnamFinanceControlsState>({
    bankId: 'VCB',
    downPaymentPct: 30,
    loanTermYears: 20,
    graceMonths: 12,
    rateShockPct: 2,
    earlyPrepayYear: 2,
    annualAppreciationPct: 7.0,
    monthlyIncomeVnd: 950_000_000,
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    saveShortlistIds(shortlistIds);
  }, [shortlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ESCROW_HOLDS_V6_KEY, JSON.stringify(reservedUnitIds));
    } catch {
      // ignore storage quota
    }
  }, [reservedUnitIds]);

  const deferredFilters = useDeferredValue(filters);
  const deferredFinanceControls = useDeferredValue(financeControls);

  const selectedUnit = useMemo(
    () => getResidence36ById(selectedUnitId) ?? RESIDENCES_36[RESIDENCES_36.length - 1],
    [selectedUnitId]
  );
  const deferredSelectedUnit = useDeferredValue(selectedUnit);

  const filteredUnits = useMemo(
    () => filterAndSortResidences36(RESIDENCES_36, deferredFilters, reservedUnitIds, shortlistIds),
    [deferredFilters, reservedUnitIds, shortlistIds]
  );

  const filteredUnitIds = useMemo(
    () => new Set(filteredUnits.map((u) => u.id)),
    [filteredUnits]
  );

  // Lightweight zero-engine-import floating rate & down-payment summary for secondary deferred labs
  const effectiveFloatingRatePct = useMemo(
    () =>
      Number(
        (
          VIETNAM_BANK_FLOATING_BASE_PCT[deferredFinanceControls.bankId] +
          deferredFinanceControls.rateShockPct
        ).toFixed(2)
      ),
    [deferredFinanceControls.bankId, deferredFinanceControls.rateShockPct]
  );

  const simulatorDownPaymentVnd = useMemo(
    () => Math.round(deferredSelectedUnit.priceVnd * (deferredFinanceControls.downPaymentPct / 100)),
    [deferredSelectedUnit.priceVnd, deferredFinanceControls.downPaymentPct]
  );

  // Merged 20-Field KinetixStudioState shared with SaigonSkyTower3DStage
  const studioState: KinetixStudioState = useMemo(
    () => ({
      selectedUnitId: selectedUnit.id,
      hoveredUnitId,
      filteredUnitIds,
      comparisonUnitIds,
      highlightCompareIn3D,
      reservedUnitIds,
      activeStagingStyle,
      activeFloorplanRoomId,
      measurementPins,
      cutawayFloor,
      timeOfDayHours,
      season,
      cameraMode,
      showSightlineLasers,
      activeSightlineLandmarkId,
      overlayMode,
      currency,
      lang,
      theme,
      apiMode,
    }),
    [
      selectedUnit.id,
      hoveredUnitId,
      filteredUnitIds,
      comparisonUnitIds,
      highlightCompareIn3D,
      reservedUnitIds,
      activeStagingStyle,
      activeFloorplanRoomId,
      measurementPins,
      cutawayFloor,
      timeOfDayHours,
      season,
      cameraMode,
      showSightlineLasers,
      activeSightlineLandmarkId,
      overlayMode,
      currency,
      lang,
      theme,
      apiMode,
    ]
  );

  const comparisonUnits = useMemo(
    () =>
      comparisonUnitIds
        .map((id) => getResidence36ById(id))
        .filter((u): u is NonNullable<typeof u> => Boolean(u)),
    [comparisonUnitIds]
  );

  const escrowModalUnit = useMemo(
    () => (escrowModalUnitId ? getResidence36ById(escrowModalUnitId) ?? selectedUnit : selectedUnit),
    [escrowModalUnitId, selectedUnit]
  );

  const jumpToSection = useCallback((id: string) => {
    if (id !== 'top') {
      startTransition(() => setUnlockedAllStudios(true));
    }
    window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }, []);

  const handleSelectUnit = useCallback((unitId: string) => {
    const found = getResidence36ById(unitId);
    if (!found) return;
    startTransition(() => {
      setSelectedUnitId(found.id);
      setMeasurementPins([]);
      setActiveFloorplanRoomId('living');
      setCutawayFloor((prev) => (prev !== null ? found.floor : null));
    });
  }, []);

  const handleChangeFilters = useCallback((next: Residence36FilterState) => {
    startTransition(() => setFilters(next));
  }, []);

  const handleChangeFinanceControls = useCallback((next: VietnamFinanceControlsState) => {
    startTransition(() => setFinanceControls(next));
  }, []);

  const handleChangeOverlayMode = useCallback((mode: OverlayMode) => {
    startTransition(() => setOverlayMode(mode));
  }, []);

  const handlePrintDossier = useCallback(() => {
    setIsPrintMounted(true);
    setPendingPrintTrigger(true);
  }, []);

  const handleToggleCompare = useCallback((unitId: string) => {
    setComparisonUnitIds((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= 3) return [...prev.slice(1), unitId];
      return [...prev, unitId];
    });
  }, []);

  const handleToggleShortlist = useCallback((unitId: string) => {
    setShortlistIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [unitId, ...prev]
    );
  }, []);

  const handleAddMeasurementPin = useCallback((pin: MeasurementPin) => {
    setMeasurementPins((prev) => [...prev.slice(-4), pin]);
  }, []);

  const handleClearMeasurements = useCallback(() => {
    setMeasurementPins([]);
  }, []);

  const handleAimLandmarkPov = useCallback(
    (landmarkId: LandmarkId) => {
      setActiveSightlineLandmarkId(landmarkId);
      setShowSightlineLasers(true);
      setCutawayFloor(null);
      setCameraMode('balcony-pov');
      jumpToSection('top');
    },
    [jumpToSection]
  );

  const handleLaunch3DCutaway = useCallback(
    (floor: number) => {
      setCutawayFloor(floor);
      setCameraMode('cutaway');
      jumpToSection('top');
    },
    [jumpToSection]
  );

  const handleProbeApiMode = useCallback(async () => {
    if (apiMode === 'live') {
      setApiMode('deterministic-twin');
      return;
    }
    const probe = await probeSameOriginLiveApi();
    setApiMode(probe.reachable ? 'live' : 'deterministic-twin');
  }, [apiMode]);

  const handleSubmitEscrowLock = useCallback(
    async (params: {
      idempotencyKey: string;
      unitId: string;
      buyerName: string;
      buyerEmail: string;
      depositAmountVnd: number;
    }) => {
      const outcome = await submitEscrowHold(
        apiMode,
        params.idempotencyKey,
        {
          unitId: params.unitId,
          buyerName: params.buyerName,
          buyerEmail: params.buyerEmail,
          depositAmountVnd: params.depositAmountVnd,
        },
        reservedUnitIds,
        idempotencyLedger
      );
      setReservedUnitIds(outcome.nextActiveHolds);
      setIdempotencyLedger(outcome.nextIdempotencyLedger);
      return outcome.response;
    },
    [apiMode, reservedUnitIds, idempotencyLedger]
  );

  const handleReleaseEscrowHold = useCallback((unitId: string) => {
    setReservedUnitIds((prev) => {
      const next = { ...prev };
      delete next[unitId];
      return next;
    });
  }, []);

  const vaultCount = shortlistIds.length + Object.keys(reservedUnitIds).length + savedVipPassCount;

  return (
    <div className="min-h-screen transition-colors" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* Compact <= 56px Luxury Masthead */}
      <Header
        lang={lang}
        setLang={setLang}
        currency={currency}
        setCurrency={setCurrency}
        theme={theme}
        toggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        apiMode={apiMode}
        onProbeApiMode={handleProbeApiMode}
        compareCount={comparisonUnitIds.length}
        vaultCount={vaultCount}
        onOpenCompare={() => setIsCompareOpen(true)}
        onOpenVault={() => setIsVaultOpen(true)}
        onOpenDocs={() => setIsDocsOpen(true)}
        onJumpSection={jumpToSection}
      />

      <main>
        {/* PERSISTENT FULL-BLEED 3D HERO STAGE (>= 68% x >= 660px at 1440x900) */}
        <HeroSection
          state={studioState}
          residences={RESIDENCES_36}
          selectedUnit={selectedUnit}
          shortlistIds={shortlistIds}
          onSelectUnit={handleSelectUnit}
          onHoverUnit={setHoveredUnitId}
          onChangeTime={setTimeOfDayHours}
          onChangeSeason={setSeason}
          onChangeCameraMode={setCameraMode}
          onChangeCutawayFloor={setCutawayFloor}
          onChangeOverlayMode={handleChangeOverlayMode}
          onSelectLandmark={setActiveSightlineLandmarkId}
          onToggleSightlines={setShowSightlineLasers}
          onAddMeasurementPin={handleAddMeasurementPin}
          onClearMeasurements={handleClearMeasurements}
          onFocusRoom={setActiveFloorplanRoomId}
          onOpenFloorplan={() => jumpToSection('floorplan-studio')}
          onOpenFinance={() => jumpToSection('mortgage-simulator')}
          onOpenSightlines={() => {
            setShowSightlineLasers(true);
            setActiveSightlineLandmarkId('ALL');
            setCutawayFloor(null);
            setCameraMode('balcony-pov');
            jumpToSection('sightline-lab');
          }}
          onOpenEscrow={(uid) => setEscrowModalUnitId(uid)}
          onToggleCompare={handleToggleCompare}
          onToggleShortlist={handleToggleShortlist}
        />

        {/* STUDIO 1: Unified 36-Unit 3D Tower & Floor-Stack Matrix (F04–F28) */}
        <DeferredStudioBand sectionId="tower-explorer" forceMount={unlockedAllStudios}>
          <ResidenceExplorer
            residences={RESIDENCES_36}
            filteredUnits={filteredUnits}
            selectedUnit={deferredSelectedUnit}
            filters={filters}
            onChangeFilters={handleChangeFilters}
            reservedUnitIds={reservedUnitIds}
            compareIds={comparisonUnitIds}
            shortlistIds={shortlistIds}
            onSelectUnit={handleSelectUnit}
            onToggleCompare={handleToggleCompare}
            onToggleShortlist={handleToggleShortlist}
            onOpenFloorplan={(uid) => {
              handleSelectUnit(uid);
              jumpToSection('floorplan-studio');
            }}
            onOpenCutaway={(u) => {
              handleSelectUnit(u.id);
              handleLaunch3DCutaway(u.floor);
            }}
            onOpenEscrow={(uid) => setEscrowModalUnitId(uid)}
            currency={currency}
            lang={lang}
          />
        </DeferredStudioBand>

        {/* STUDIO 2: Interactive 2D/3D CAD Floorplan, 2-Point Ruler, 4 Staging BOM & Sun Shadows */}
        <DeferredStudioBand sectionId="floorplan-studio" forceMount={unlockedAllStudios}>
          <FloorplanStudio
            unit={deferredSelectedUnit}
            activeStagingStyle={activeStagingStyle}
            activeFloorplanRoomId={activeFloorplanRoomId}
            measurementPins={measurementPins}
            timeOfDayHours={timeOfDayHours}
            season={season}
            currency={currency}
            lang={lang}
            onChangeStagingStyle={setActiveStagingStyle}
            onFocusRoom={setActiveFloorplanRoomId}
            onAddMeasurementPin={handleAddMeasurementPin}
            onClearMeasurements={handleClearMeasurements}
            onChangeTime={setTimeOfDayHours}
            onChangeSeason={setSeason}
            onLaunch3DCutaway={handleLaunch3DCutaway}
          />
        </DeferredStudioBand>

        {/* STUDIO 3: Balcony POV, Ray-vs-AABB Sightline Probes & Elevation Microclimate Simulator */}
        <DeferredStudioBand sectionId="sightline-lab" forceMount={unlockedAllStudios}>
          <BalconySightlineLab
            unit={deferredSelectedUnit}
            residences={RESIDENCES_36}
            activeLandmarkId={activeSightlineLandmarkId}
            showSightlineLasers={showSightlineLasers}
            timeOfDayHours={timeOfDayHours}
            season={season}
            lang={lang}
            onAimLandmarkPov={handleAimLandmarkPov}
            onToggleLasers={setShowSightlineLasers}
            onSelectUnit={handleSelectUnit}
          />
        </DeferredStudioBand>

        {/* STUDIO 4: Vietnam 5-Bank Two-Phase Finance, Statutory Closing Costs & Newton-Raphson IRR */}
        <DeferredStudioBand sectionId="mortgage-simulator" forceMount={unlockedAllStudios}>
          <MortgageSimulator
            unit={deferredSelectedUnit}
            stagingStyle={activeStagingStyle}
            controls={deferredFinanceControls}
            onChangeControls={handleChangeFinanceControls}
            onPrintDossier={handlePrintDossier}
            currency={currency}
            lang={lang}
          />
        </DeferredStudioBand>

        {/* STUDIO 5: Thu Thiem Commute Isochrone Explorer (14 POIs) & 5-Project Luxury Comp Matrix */}
        <DeferredStudioBand sectionId="saigon-yield-map" forceMount={unlockedAllStudios}>
          <SaigonYieldMapLab
            currency={currency}
            lang={lang}
            simulatorDownPaymentVnd={simulatorDownPaymentVnd}
            simulatorInterestRatePct={effectiveFloatingRatePct}
            simulatorLoanTermYears={deferredFinanceControls.loanTermYears}
          />
        </DeferredStudioBand>

        {/* Strictly Lazy-Loaded A4 Print/PDF Investment Memorandum (fetched ONLY on Print / beforeprint!) */}
        {isPrintMounted && (
          <Suspense fallback={null}>
            <PrintableDossier
              unit={deferredSelectedUnit}
              stagingStyle={activeStagingStyle}
              financeControls={deferredFinanceControls}
              currency={currency}
              lang={lang}
            />
          </Suspense>
        )}
      </main>

      <Footer lang={lang} />

      {/* STUDIO 6: 3-Unit 3D Comparator Slide-Over Drawer */}
      {isCompareOpen && (
        <Suspense fallback={null}>
          <ComparisonDrawer
            units={comparisonUnits}
            isOpen={isCompareOpen}
            highlightCompareIn3D={highlightCompareIn3D}
            reservedUnitIds={reservedUnitIds}
            assumptions={{
              downPaymentPct: deferredFinanceControls.downPaymentPct,
              loanTermYears: deferredFinanceControls.loanTermYears,
              annualInterestRatePct: effectiveFloatingRatePct,
            }}
            currency={currency}
            lang={lang}
            onClose={() => setIsCompareOpen(false)}
            onToggleHighlightCompareIn3D={() => setHighlightCompareIn3D((p) => !p)}
            onRemove={(id) => setComparisonUnitIds((prev) => prev.filter((x) => x !== id))}
            onClearAll={() => setComparisonUnitIds([])}
            onInspect={(uid) => {
              handleSelectUnit(uid);
              setIsCompareOpen(false);
              jumpToSection('top');
            }}
            onOpenEscrow={(uid) => {
              setIsCompareOpen(false);
              setEscrowModalUnitId(uid);
            }}
          />
        </Suspense>
      )}

      {/* Persistent Private Client Vault Drawer */}
      {isVaultOpen && (
        <Suspense fallback={null}>
          <VipVaultDrawer
            isOpen={isVaultOpen}
            onClose={() => setIsVaultOpen(false)}
            residences={RESIDENCES_36}
            shortlistIds={shortlistIds}
            reservedUnitIds={reservedUnitIds}
            currency={currency}
            lang={lang}
            onRemoveShortlist={handleToggleShortlist}
            onReleaseEscrowHold={handleReleaseEscrowHold}
            onInspectUnit={(uid) => {
              handleSelectUnit(uid);
              setIsVaultOpen(false);
              jumpToSection('top');
            }}
            onOpenEscrow={(uid) => {
              setIsVaultOpen(false);
              setEscrowModalUnitId(uid);
            }}
          />
        </Suspense>
      )}

      {/* Live 72:00:00 Escrow Lock Modal (HTTP 201 / 200 / 409 Conflict) */}
      {escrowModalUnitId && (
        <Suspense fallback={null}>
          <ReservationDepositModal
            isOpen={Boolean(escrowModalUnitId)}
            unit={escrowModalUnit}
            activeHold={reservedUnitIds[escrowModalUnit.id]}
            apiMode={apiMode}
            currency={currency}
            lang={lang}
            onClose={() => setEscrowModalUnitId(null)}
            onSubmitEscrowLock={handleSubmitEscrowLock}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded Interactive 4-File Engineering Dossier & Docs Reader */}
      {isDocsOpen && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            isOpen={isDocsOpen}
            onClose={() => setIsDocsOpen(false)}
            lang={lang}
            theme={theme}
            hideLauncher
          />
        </Suspense>
      )}
    </div>
  );
};

export default App;
