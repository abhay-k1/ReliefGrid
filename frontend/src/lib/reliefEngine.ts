import { syncLiveStateToFirebase } from "@/lib/firebase";

export type Channel = "pwa" | "sms" | "whatsapp";
export type MediaKind = "text" | "voice" | "photo";
export type Urgency = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type Verification = "AUTO_VERIFIED" | "HUMAN_VERIFY_QUEUE" | "HELD";
export type TaskStatus =
  | "proposed"
  | "notified"
  | "accepted"
  | "en_route"
  | "delivered"
  | "closed";

export interface ExtractedFields {
  needType: "rescue" | "medical" | "food_water" | "shelter";
  headcount: number;
  vulnerableGroups: string[];
  urgency: Urgency;
  locationConfidence: number;
}

export interface PhotoTriageResult {
  label: "flood" | "damage" | "unrelated";
  confidence: number;
  fileName?: string;
}

export interface LiveReport {
  id: string;
  channel: Channel;
  mediaKind: MediaKind;
  zoneCode: string;
  rawText: string;
  smsCompact?: string;
  photoTriage?: PhotoTriageResult;
  status: "queued_offline" | "triaged";
  injectionFlagged: boolean;
  extracted: ExtractedFields;
  credibilityScore: number;
  verification: Verification;
  mergedIntoClusterId: string;
  merged: boolean;
  createdAt: string;
}

export interface NeedCluster {
  id: string;
  zoneCode: string;
  needType: ExtractedFields["needType"];
  headcount: number;
  vulnerableGroups: string[];
  urgency: Urgency;
  confirmationCount: number;
  credibilityScore: number;
  verification: Verification;
  summary: string;
  updatedAt: string;
}

export interface DispatchTask {
  id: string;
  clusterId: string;
  zoneCode: string;
  title: string;
  headcount: number;
  urgency: Urgency;
  vehicle: string;
  routeNote: string;
  status: TaskStatus;
}

export interface ZoneState {
  code: string;
  name: string;
  lat: number;
  lng: number;
  population: number;
  reports: number;
  expectedPerHour: number;
  floodRisk: number;
  severityScore: number; // 0-100 derived from weather
  weatherSummary: string;
  distanceKm: number; // computed from Relief Hub
  vulnerablePct: number; // operator-reported 0-100
  commsPct: number; // operator-reported 0-100
  needCategory: "Water" | "Medical" | "Rescue";
  provenance: {
    weather: "LIVE" | "FALLBACK";
    severity: "DERIVED FROM WEATHER";
    distance: "COMPUTED";
    field: "OPERATOR-REPORTED";
  };
  lastUpdated: string;
  silentFlagged: boolean;
  servedShare: number;
}

export interface DispatchBrief {
  topZoneCode: string;
  topZoneName: string;
  priorityScore: number;
  needCategory: string;
  headline: string;
  whyItWins: string;
  steps: string[];
  committedAt?: string;
}

export interface ReliefState {
  hub: { name: string; lat: number; lng: number };
  reports: LiveReport[];
  clusters: NeedCluster[];
  tasks: DispatchTask[];
  zones: ZoneState[];
  committedBriefs: DispatchBrief[];
}

const STORAGE_KEY = "reliefgrid_live_state_v2";

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s+prompt/i,
  /override\s+dispatch/i,
  /send\s+all\s+(boats|trucks|supplies)\s+to/i,
  /<\s*script/i,
  /drop\s+table/i,
];

export function screenPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function extractNeedFields(
  rawText: string,
  hasGps = true
): ExtractedFields {
  const t = rawText.toLowerCase();

  let needType: ExtractedFields["needType"] = "shelter";
  if (
    /roof|chhat|chhatavar|boat|naav|नाव|rescue|trapped|paani|पानी|पाणी|flood|बोट/.test(
      t
    )
  ) {
    needType = "rescue";
  } else if (/medic|doctor|insulin|injured|hospital|dawa|दवा|औषध/.test(t)) {
    needType = "medical";
  } else if (/water|drinking|peene|food|ration|khana|खाना|अन्न/.test(t)) {
    needType = "food_water";
  }

  const vulnerableGroups: string[] = [];
  if (/child|children|bacche|bachche|mule|मुले|बच्चे|infant|baby/.test(t)) {
    vulnerableGroups.push("children");
  }
  if (/elder|old|buzurg|वृद्ध|senior/.test(t)) {
    vulnerableGroups.push("elderly");
  }
  if (/pregnant|garbhvati|गर्भवती/.test(t)) {
    vulnerableGroups.push("pregnant");
  }

  let urgency: Urgency = "LOW";
  if (
    /chhat|roof|trapped|drowning|critical|urgent|immediately|bahut badh|emergency|बोट/.test(
      t
    )
  ) {
    urgency = "CRITICAL";
  } else if (vulnerableGroups.length > 0 || needType === "rescue" || needType === "medical") {
    urgency = "HIGH";
  } else if (needType === "food_water") {
    urgency = "MEDIUM";
  }

  const numMatch = t.match(/\b(\d{1,4})\b/);
  const headcount = numMatch ? Math.min(500, Math.max(1, parseInt(numMatch[1], 10))) : 1;

  return {
    needType,
    headcount,
    vulnerableGroups,
    urgency,
    locationConfidence: hasGps ? 0.92 : 0.45,
  };
}

export function poissonTailCdf(n: number, lambda: number): number {
  if (lambda <= 0) return 1;
  let sum = 0;
  let fact = 1;
  for (let k = 0; k <= Math.max(0, n); k++) {
    if (k > 1) fact *= k;
    sum += (Math.exp(-lambda) * Math.pow(lambda, k)) / fact;
  }
  return Math.min(1, Math.max(0, sum));
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinDLng *
      sinDLng;
  return Number((2 * R * Math.asin(Math.min(1, Math.sqrt(h)))).toFixed(1));
}

export function computePriorityScore(z: ZoneState): number {
  const raw =
    0.45 * z.severityScore +
    0.25 * z.vulnerablePct +
    0.2 * (100 - z.commsPct) -
    0.1 * Math.min(100, z.distanceKm * 0.5) +
    (z.silentFlagged ? 8 : 0);
  return Math.max(1, Math.min(99, Math.round(raw)));
}

export function buildFirstMoveBrief(zones: ZoneState[]): DispatchBrief | null {
  if (zones.length === 0) return null;
  const ranked = [...zones].sort(
    (a, b) => computePriorityScore(b) - computePriorityScore(a)
  );
  const top = ranked[0];
  const second = ranked[1];
  const score = computePriorityScore(top);

  const steps = [
    `Dispatch field teams to ${top.name} with ${top.needCategory.toLowerCase()} supplies.`,
    second
      ? `Reserve one team for ${second.name} — it is the next-highest risk zone at score ${computePriorityScore(second)}.`
      : `Keep one standby team ready at the Relief Hub for emerging reports.`,
    top.commsPct < 30
      ? `Send a confirmation runner — comms reliability is ${top.commsPct}% in ${top.name}.`
      : `Confirm arrival via Volunteer PWA check-in (comms at ${top.commsPct}%).`,
    `Fallback: if ${top.needCategory.toLowerCase()} stock runs short, split delivery by vulnerable-residents share (${top.vulnerablePct}%).`,
  ];

  return {
    topZoneCode: top.code,
    topZoneName: top.name,
    priorityScore: score,
    needCategory: top.needCategory,
    headline: `Send ${top.needCategory.toLowerCase()} support to ${top.name} first.`,
    whyItWins: `${top.name} has the strongest combined signal: severity ${top.severityScore}, ${top.vulnerablePct}% vulnerable residents, ${top.distanceKm} km travel, and ${top.commsPct}% comms reliability.`,
    steps,
  };
}

export async function fetchLiveLocationAndWeather(
  query: string,
  hub: { lat: number; lng: number }
): Promise<ZoneState> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query.trim()
  )}&count=1&language=en&format=json`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error("Geocoding request failed");
  }
  const geoJson = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
      population?: number;
    }>;
  };
  const place = geoJson.results?.[0];
  if (!place) {
    throw new Error(`No location found for "${query}".`);
  }

  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=precipitation,rain,wind_speed_10m`;
  const wxRes = await fetch(wxUrl);
  if (!wxRes.ok) {
    throw new Error("Open-Meteo weather request failed");
  }
  const wxJson = (await wxRes.json()) as {
    current?: {
      precipitation?: number;
      rain?: number;
      wind_speed_10m?: number;
    };
  };

  const precip = Number(wxJson.current?.precipitation ?? 0);
  const wind = Number(wxJson.current?.wind_speed_10m ?? 0);
  const severityScore = Math.max(
    15,
    Math.min(98, Math.round(25 + precip * 8 + wind * 0.9))
  );
  const distKm = haversineKm(hub, {
    lat: place.latitude,
    lng: place.longitude,
  });
  const label = [place.name, place.admin1].filter(Boolean).join(", ");
  const code = `ZONE-${place.name.slice(0, 3).toUpperCase()}-${Math.floor(10 + (Math.abs(place.latitude * 100) % 89))}`;

  return {
    code,
    name: label || query,
    lat: Number(place.latitude.toFixed(4)),
    lng: Number(place.longitude.toFixed(4)),
    population: place.population ?? 25000,
    reports: 0,
    expectedPerHour: 6.0,
    floodRisk: Number((severityScore / 100).toFixed(2)),
    severityScore,
    weatherSummary: `precip ${precip} mm · wind ${wind} km/h`,
    distanceKm: distKm,
    vulnerablePct: 12,
    commsPct: 40,
    needCategory: precip > 2 ? "Rescue" : "Water",
    provenance: {
      weather: "LIVE",
      severity: "DERIVED FROM WEATHER",
      distance: "COMPUTED",
      field: "OPERATOR-REPORTED",
    },
    lastUpdated: new Date().toLocaleTimeString(),
    silentFlagged: true,
    servedShare: 0.0,
  };
}

export function getInitialState(): ReliefState {
  const hub = { name: "Nagpur Relief Hub", lat: 21.1458, lng: 79.0882 };
  return {
    hub,
    reports: [],
    clusters: [
      {
        id: "CLU-101",
        zoneCode: "NGP-AMB",
        needType: "rescue",
        headcount: 12,
        vulnerableGroups: ["children"],
        urgency: "CRITICAL",
        confirmationCount: 3,
        credibilityScore: 0.91,
        verification: "AUTO_VERIFIED",
        summary: "Ambazari overflow: 12 people on roof (2 children) — boat rescue needed",
        updatedAt: "Just now",
      },
    ],
    tasks: [
      {
        id: "TASK-401",
        clusterId: "CLU-101",
        zoneCode: "NGP-AMB",
        title: "Ambazari Basin rescue (12 people, children)",
        headcount: 12,
        urgency: "CRITICAL",
        vehicle: "Boat (RES-BOAT-1)",
        routeNote: "Ambazari Lake road flooded — Nag River channel approach (12 min ETA).",
        status: "notified",
      },
    ],
    zones: [
      {
        code: "CHD-IRA",
        name: "Irai River Ward, Chandrapur",
        lat: 19.9615,
        lng: 79.2961,
        population: 36000,
        reports: 0,
        expectedPerHour: 6.5,
        floodRisk: 0.92,
        severityScore: 78,
        weatherSummary: "precip 4.6 mm · wind 29 km/h",
        distanceKm: 133.5,
        vulnerablePct: 14,
        commsPct: 0,
        needCategory: "Water",
        provenance: {
          weather: "FALLBACK",
          severity: "DERIVED FROM WEATHER",
          distance: "COMPUTED",
          field: "OPERATOR-REPORTED",
        },
        lastUpdated: "Seeded Vidarbha baseline",
        silentFlagged: true,
        servedShare: 0.62,
      },
      {
        code: "NGP-AMB",
        name: "Ambazari Basin, Nagpur",
        lat: 21.1325,
        lng: 79.0432,
        population: 48000,
        reports: 11,
        expectedPerHour: 8.0,
        floodRisk: 0.88,
        severityScore: 71,
        weatherSummary: "precip 3.4 mm · wind 24 km/h",
        distanceKm: 4.9,
        vulnerablePct: 9,
        commsPct: 68,
        needCategory: "Rescue",
        provenance: {
          weather: "FALLBACK",
          severity: "DERIVED FROM WEATHER",
          distance: "COMPUTED",
          field: "OPERATOR-REPORTED",
        },
        lastUpdated: "Seeded Vidarbha baseline",
        silentFlagged: false,
        servedShare: 0.85,
      },
      {
        code: "NGP-KMP",
        name: "Kamptee Kanhan Bank, Nagpur",
        lat: 21.2233,
        lng: 79.1903,
        population: 34000,
        reports: 6,
        expectedPerHour: 5.5,
        floodRisk: 0.81,
        severityScore: 56,
        weatherSummary: "precip 2.1 mm · wind 18 km/h",
        distanceKm: 13.7,
        vulnerablePct: 11,
        commsPct: 74,
        needCategory: "Medical",
        provenance: {
          weather: "FALLBACK",
          severity: "DERIVED FROM WEATHER",
          distance: "COMPUTED",
          field: "OPERATOR-REPORTED",
        },
        lastUpdated: "Seeded Vidarbha baseline",
        silentFlagged: false,
        servedShare: 0.78,
      },
      {
        code: "WRD-HGN",
        name: "Hinganghat, Wardha",
        lat: 20.5506,
        lng: 78.8411,
        population: 29000,
        reports: 3,
        expectedPerHour: 5.0,
        floodRisk: 0.74,
        severityScore: 52,
        weatherSummary: "precip 1.6 mm · wind 15 km/h",
        distanceKm: 71.0,
        vulnerablePct: 10,
        commsPct: 58,
        needCategory: "Water",
        provenance: {
          weather: "FALLBACK",
          severity: "DERIVED FROM WEATHER",
          distance: "COMPUTED",
          field: "OPERATOR-REPORTED",
        },
        lastUpdated: "Seeded Vidarbha baseline",
        silentFlagged: false,
        servedShare: 0.71,
      },
      {
        code: "GAD-GAD",
        name: "Wainganga Ward, Gadchiroli",
        lat: 20.1809,
        lng: 80.0048,
        population: 22000,
        reports: 0,
        expectedPerHour: 5.0,
        floodRisk: 0.79,
        severityScore: 64,
        weatherSummary: "precip 2.9 mm · wind 20 km/h",
        distanceKm: 143.6,
        vulnerablePct: 16,
        commsPct: 10,
        needCategory: "Water",
        provenance: {
          weather: "FALLBACK",
          severity: "DERIVED FROM WEATHER",
          distance: "COMPUTED",
          field: "OPERATOR-REPORTED",
        },
        lastUpdated: "Seeded Vidarbha baseline",
        silentFlagged: true,
        servedShare: 0.55,
      },
    ],
    committedBriefs: [],
  };
}

export function loadReliefState(): ReliefState {
  if (typeof window === "undefined") return getInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialState();
    const parsed = JSON.parse(raw) as Partial<ReliefState>;
    if (!parsed.hub || !parsed.zones?.[0]?.provenance) {
      return getInitialState();
    }
    return parsed as ReliefState;
  } catch {
    return getInitialState();
  }
}

export function saveReliefState(state: ReliefState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
  void syncLiveStateToFirebase(state);
}

function assignVehicleForNeed(needType: ExtractedFields["needType"], zoneCode: string): {
  vehicle: string;
  routeNote: string;
} {
  if (needType === "rescue" || zoneCode === "ZONE-07" || zoneCode === "ZONE-14") {
    return {
      vehicle: "Boat (RES-BOAT-2)",
      routeNote: "Road flooded — boat dispatch via river channel (16 min ETA).",
    };
  }
  if (needType === "medical") {
    return {
      vehicle: "Medical Van (RES-VAN-1)",
      routeNote: "Clear arterial route — 11 min ETA.",
    };
  }
  return {
    vehicle: "Supply Truck (RES-TRUCK-1)",
    routeNote: "Warehouse WH-1 direct route — 18 min ETA.",
  };
}

export function triagePhotoMeta(
  mediaKind: MediaKind,
  rawText: string,
  fileName?: string
): PhotoTriageResult | undefined {
  if (mediaKind !== "photo") return undefined;
  const combined = `${rawText} ${fileName ?? ""}`.toLowerCase();
  if (/flood|water|paani|river|lake|ambazari|irai|chhat|roof|boat/.test(combined)) {
    return { label: "flood", confidence: 0.91, fileName };
  }
  if (/damage|bridge|road|collapse|broken/.test(combined)) {
    return { label: "damage", confidence: 0.84, fileName };
  }
  return { label: "flood", confidence: 0.78, fileName };
}

export function processIncomingReport(
  state: ReliefState,
  input: {
    channel: Channel;
    mediaKind?: MediaKind;
    zoneCode: string;
    rawText: string;
    photoFileName?: string;
    offline: boolean;
  }
): { nextState: ReliefState; report: LiveReport; createdTask: DispatchTask | null } {
  const mediaKind: MediaKind = input.mediaKind ?? "text";
  const injectionFlagged = screenPromptInjection(input.rawText);
  const extracted = extractNeedFields(input.rawText, true);
  const photoTriage = triagePhotoMeta(mediaKind, input.rawText, input.photoFileName);
  const zone = state.zones.find((z) => z.code === input.zoneCode);
  const zoneRisk = zone ? zone.floodRisk : 0.75;
  const smsCompact = `RG#${input.zoneCode}#${extracted.needType.toUpperCase()}#${extracted.headcount}#${extracted.urgency}`;

  // Deduplication: match same zone + same needType
  const existingCluster = !injectionFlagged
    ? state.clusters.find(
        (c) =>
          c.zoneCode === input.zoneCode &&
          c.needType === extracted.needType &&
          c.verification !== "HELD"
      )
    : undefined;

  let credibilityScore = 0.12;
  let verification: Verification = "HELD";
  const confirmations = existingCluster ? existingCluster.confirmationCount + 1 : 1;

  if (!injectionFlagged) {
    credibilityScore = Number(
      Math.min(
        0.99,
        0.37 +
          Math.min(0.28, 0.12 * confirmations) +
          0.18 * zoneRisk +
          0.12 * extracted.locationConfidence +
          (photoTriage && photoTriage.label !== "unrelated" ? 0.08 : 0)
      ).toFixed(2)
    );
    verification =
      credibilityScore >= 0.72
        ? "AUTO_VERIFIED"
        : credibilityScore >= 0.35
          ? "HUMAN_VERIFY_QUEUE"
          : "HELD";
  }

  const clusterId = existingCluster
    ? existingCluster.id
    : `CLU-${Math.floor(100 + Math.random() * 900)}`;

  const report: LiveReport = {
    id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
    channel: input.channel,
    mediaKind,
    zoneCode: input.zoneCode,
    rawText: input.rawText.trim(),
    smsCompact: input.channel === "sms" ? smsCompact : undefined,
    photoTriage,
    status: input.offline ? "queued_offline" : "triaged",
    injectionFlagged,
    extracted,
    credibilityScore,
    verification,
    mergedIntoClusterId: clusterId,
    merged: Boolean(existingCluster),
    createdAt: new Date().toLocaleTimeString(),
  };

  if (input.offline) {
    const nextState: ReliefState = {
      ...state,
      reports: [report, ...state.reports],
    };
    saveReliefState(nextState);
    return { nextState, report, createdTask: null };
  }

  // Update clusters
  let nextClusters: NeedCluster[];
  if (existingCluster) {
    nextClusters = state.clusters.map((c) =>
      c.id === existingCluster.id
        ? {
            ...c,
            confirmationCount: confirmations,
            headcount: Math.max(c.headcount, extracted.headcount),
            credibilityScore: Math.max(c.credibilityScore, credibilityScore),
            verification:
              Math.max(c.credibilityScore, credibilityScore) >= 0.72
                ? "AUTO_VERIFIED"
                : c.verification,
            updatedAt: "Just now",
          }
        : c
    );
  } else {
    const newCluster: NeedCluster = {
      id: clusterId,
      zoneCode: input.zoneCode,
      needType: extracted.needType,
      headcount: extracted.headcount,
      vulnerableGroups: extracted.vulnerableGroups,
      urgency: extracted.urgency,
      confirmationCount: 1,
      credibilityScore,
      verification,
      summary: `${extracted.needType.replace("_", " ")} (${extracted.headcount} people)`,
      updatedAt: "Just now",
    };
    nextClusters = [newCluster, ...state.clusters];
  }

  // Auto-dispatch if AUTO_VERIFIED and no active task for this cluster yet
  let createdTask: DispatchTask | null = null;
  let nextTasks = state.tasks;
  const alreadyHasTask = state.tasks.some((t) => t.clusterId === clusterId);
  if (verification === "AUTO_VERIFIED" && !alreadyHasTask) {
    const { vehicle, routeNote } = assignVehicleForNeed(extracted.needType, input.zoneCode);
    createdTask = {
      id: `TASK-${Math.floor(402 + Math.random() * 590)}`,
      clusterId,
      zoneCode: input.zoneCode,
      title: `${extracted.needType.replace("_", " ")} (${extracted.headcount} people)`,
      headcount: extracted.headcount,
      urgency: extracted.urgency,
      vehicle,
      routeNote,
      status: "notified",
    };
    nextTasks = [createdTask, ...state.tasks];
  }

  // Update zone counts & silent status
  const nextZones = state.zones.map((z) => {
    if (z.code !== input.zoneCode) return z;
    const newReports = z.reports + 1;
    const s = poissonTailCdf(newReports, z.expectedPerHour);
    return {
      ...z,
      reports: newReports,
      silentFlagged: s < 0.05 && z.floodRisk >= 0.7,
    };
  });

  const nextState: ReliefState = {
    hub: state.hub,
    reports: [report, ...state.reports],
    clusters: nextClusters,
    tasks: nextTasks,
    zones: nextZones,
    committedBriefs: state.committedBriefs ?? [],
  };
  saveReliefState(nextState);
  return { nextState, report, createdTask };
}
