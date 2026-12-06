/**
 * Kinetix PropTech v6.0 ("The Kinetix Thu Thiem") — Frozen Step-0 Studio Contract
 * Single source of truth shared between `w11-kinetix-3d` (WebGL2/Three.js AAA Stage)
 * and `w11-kinetix-product` (Full-Stack Product Workbenches & .NET 10 Parity).
 */

export type StagingStyle =
  | 'quiet-luxury'
  | 'japandi'
  | 'modernist'
  | 'bespoke-penthouse';

export type CameraMode =
  | 'aerial'
  | 'riverfront'
  | 'balcony-pov'
  | 'cutaway'
  | 'metro-corridor'
  | 'night-skyline';

export type OverlayMode =
  | 'archviz-pure'
  | 'availability-glow'
  | 'yield-heat'
  | 'solar-gain';

export type LandmarkId = 'BASON' | 'BITEXCO' | 'LANDMARK81' | 'MARINA';
export type SightlineLandmarkId = 'ALL' | LandmarkId | null;

export type CurrencyCode = 'VND' | 'USD' | 'SGD' | 'EUR';
export type SeasonId = 'vernal' | 'summer' | 'autumnal' | 'winter';

export type UnitTypology =
  | 'STUDIO'
  | '1BR'
  | '2BR'
  | '3BR_CORNER'
  | 'RIVERFRONT_DUPLEX'
  | 'SKY_VILLA'
  | 'OBSIDIAN_PENTHOUSE';

export type UnitStatus36 = 'AVAILABLE' | 'RESERVED' | 'SOLD';

export type FacadeWing =
  | 'SE_RIVER'
  | 'SW_SUNSET'
  | 'NE_LANDMARK81'
  | 'NW_CBD'
  | 'CROWN_360';

export type FengShuiTrach = 'DONG_TU_TRACH' | 'TAY_TU_TRACH';
export type SunPreference = 'MORNING' | 'BALANCED' | 'SUNSET';
export type WindowWallSide = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'NONE';
export type RoomZoneType =
  | 'foyer'
  | 'living'
  | 'kitchen'
  | 'bedroom'
  | 'bath'
  | 'study'
  | 'terrace';

export type SightlineVerdict = 'CLEAR' | 'PARTIAL' | 'OBSTRUCTED';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MeasurementPin {
  id: string;
  startM: [number, number];
  endM: [number, number];
  lengthM: number;
}

export interface ActiveEscrowHold {
  holdId: string;
  expiresAtMs: number;
  clientMask: string;
}

/**
 * Exact closed room polygon in unit-local meters [x, y] where:
 * - x in [0, footprintM[0]] runs left-to-right along the facade
 * - y = 0 is the interior corridor wall
 * - y = footprintM[1] is the exterior riverfront/skyline glazing & loggia edge
 */
export interface RoomPolygonSpec {
  id: string;
  nameEn: string;
  nameVi: string;
  zone: RoomZoneType;
  polygonM: [number, number][];
  areaSqm: number;
  windowWall: WindowWallSide;
  isBalcony: boolean;
}

export interface ResidenceUnit36 {
  id: string;
  code: string;
  nameEn: string;
  nameVi: string;
  typology: UnitTypology;
  tierLabelEn: string;
  tierLabelVi: string;
  floor: number; // 4..28
  bayIndex: number; // 0=SE_RIVER, 1=SW_SUNSET, 2=NE_LANDMARK81, 3=NW_CBD (0 for full-floor crown)
  wing: FacadeWing;
  azimuthDeg: number; // Clockwise from True North (0=N, 90=E, 180=S, 270=W)
  elevationM: number; // Floor slab height in meters above river quay datum
  worldY: number; // Three.js Y = elevationM * TOWER_WORLD_SCALE
  ceilingHeightM: number;
  overhangDepthM: number;
  facingLabelEn: string;
  facingLabelVi: string;
  fengShuiTrach: FengShuiTrach;
  fengShuiLabelEn: string;
  fengShuiLabelVi: string;
  sunPreference: SunPreference;
  bedrooms: number;
  bathrooms: number;
  /** Total net floorplate area (sum of all rooms[]), |sum(rooms.areaSqm) - areaSqm| < 0.05 */
  areaSqm: number;
  /** Sum of non-balcony rooms[] */
  interiorAreaSqm: number;
  /** Sum of balcony rooms[] */
  terraceSqm: number;
  /** Footprint [widthM, depthM] for 2D CAD & 3D section cutaway */
  footprintM: [number, number];
  priceVnd: number;
  estMonthlyRentVnd: number;
  maintenanceFeePerSqmVnd: number;
  grossYieldPct: number;
  netYieldPct: number;
  viewScore: number; // 72..100
  status: UnitStatus36;
  privateLift: boolean;
  parkingSlots: number;
  handoverQuarter: string;
  /** Balcony eye-level position in real meters [xM, yM, zM] (+X=E, +Y=Up, -Z=N, +Z=S) */
  balconyPosM: [number, number, number];
  /** Pre-scaled Three.js world position of balcony eye */
  balconyWorldPos: Vec3;
  /** Pre-scaled Three.js world look target */
  balconyLookTarget: Vec3;
  highlightsEn: string[];
  highlightsVi: string[];
  rooms: RoomPolygonSpec[];
}

export interface SkylineObstacleAabb {
  id: string;
  nameEn: string;
  nameVi: string;
  district: 'D1' | 'THU_THIEM' | 'BINH_THANH' | 'BA_SON';
  isLandmark: boolean;
  landmarkId?: LandmarkId;
  /** Exact real-world AABB in meters relative to Tower Center (0, 0, 0) */
  minM: [number, number, number];
  maxM: [number, number, number];
  /** Pre-scaled Three.js world AABB (meters * TOWER_WORLD_SCALE) */
  worldMin: [number, number, number];
  worldMax: [number, number, number];
  crownStyle:
    | 'flat'
    | 'stepped'
    | 'spire'
    | 'lotus'
    | 'wishbone-pylon'
    | 'marina-pavilion';
}

export interface LandmarkAnchor {
  id: LandmarkId;
  nameEn: string;
  nameVi: string;
  subtitleEn: string;
  subtitleVi: string;
  /** Iconic sightline probe target point in real-world meters [xM, yM, zM] */
  targetPosM: [number, number, number];
  /** Pre-scaled Three.js world target */
  worldTarget: Vec3;
  heightM: number;
  obstacleId: string;
}

/**
 * Exact 20-field merged studio state shared between the 3D ArchViz Stage
 * and all 6 deep institutional product workbenches.
 */
export interface KinetixStudioState {
  selectedUnitId: string;
  hoveredUnitId: string | null;
  filteredUnitIds: Set<string>;
  comparisonUnitIds: string[]; // max 3
  highlightCompareIn3D: boolean;
  reservedUnitIds: Record<string, ActiveEscrowHold>;
  activeStagingStyle: StagingStyle;
  activeFloorplanRoomId: string | null;
  measurementPins: MeasurementPin[];
  cutawayFloor: number | null; // null or 4..28
  timeOfDayHours: number; // 5.5..22.0, default 9.5 (09:30 Saigon Azure Daylight)
  season: SeasonId;
  cameraMode: CameraMode;
  showSightlineLasers: boolean;
  activeSightlineLandmarkId: SightlineLandmarkId;
  overlayMode: OverlayMode; // default 'archviz-pure'
  currency: CurrencyCode;
  lang: 'en' | 'vi';
  theme: 'light' | 'dark';
  apiMode: 'live' | 'deterministic-twin';
}

export interface SaigonSkyTower3DStageProps {
  state: KinetixStudioState;
  residences: readonly ResidenceUnit36[];
  onSelectUnit: (unitId: string) => void;
  onHoverUnit: (unitId: string | null) => void;
  onChangeTime: (hours: number) => void;
  onChangeSeason: (season: SeasonId) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeCutawayFloor: (floor: number | null) => void;
  onChangeOverlayMode: (mode: OverlayMode) => void;
  onSelectLandmark: (landmarkId: SightlineLandmarkId) => void;
  onToggleSightlines: (show: boolean) => void;
  onAddMeasurementPin: (pin: MeasurementPin) => void;
  onClearMeasurements: () => void;
  onFocusRoom: (roomId: string | null) => void;
  onOpenFloorplan?: () => void;
  onOpenEscrow?: (unitId: string) => void;
  onToggleCompare?: (unitId: string) => void;
  onToggleShortlist?: (unitId: string) => void;
}

/**
 * Mandatory Wave 11 Runtime Telemetry Contract published on `window.__TVT_STAGE_METRICS__`
 */
export interface TvtStageMetrics {
  mode: 'threejs' | 'webgl2-hybrid' | 'canvas2d-gpu';
  sceneHasEnvironment: boolean;
  totalTriangles: number;
  drawCalls: number;
  activeCustomShaders: number;
  pbrTextureCount: number;
  hasShadows: boolean;
  hasRaycast: boolean;
  renderTier: 'high-gpu' | 'balanced-swiftshader';
  fpsRolling: number;
  disposed: boolean;
}
