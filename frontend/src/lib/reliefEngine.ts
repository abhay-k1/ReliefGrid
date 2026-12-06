export type Channel = "pwa" | "sms" | "whatsapp";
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

export interface LiveReport {
  id: string;
  channel: Channel;
  zoneCode: string;
  rawText: string;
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
  reports: number;
  expectedPerHour: number;
  floodRisk: number;
  silentFlagged: boolean;
  servedShare: number;
}

export interface ReliefState {
  reports: LiveReport[];
  clusters: NeedCluster[];
  tasks: DispatchTask[];
  zones: ZoneState[];
}

const STORAGE_KEY = "reliefgrid_live_state_v1";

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

export function getInitialState(): ReliefState {
  return {
    reports: [],
    clusters: [
      {
        id: "CLU-101",
        zoneCode: "ZONE-14",
        needType: "rescue",
        headcount: 12,
        vulnerableGroups: ["children"],
        urgency: "CRITICAL",
        confirmationCount: 3,
        credibilityScore: 0.91,
        verification: "AUTO_VERIFIED",
        summary: "12 people on roof (2 children) — boat rescue needed",
        updatedAt: "Just now",
      },
    ],
    tasks: [
      {
        id: "TASK-401",
        clusterId: "CLU-101",
        zoneCode: "ZONE-14",
        title: "Roof rescue (12 people, children)",
        headcount: 12,
        urgency: "CRITICAL",
        vehicle: "Boat (RES-BOAT-1)",
        routeNote: "Main bridge flooded — East Canal approach (14 min ETA).",
        status: "notified",
      },
    ],
    zones: [
      {
        code: "ZONE-14",
        name: "Riverside Ward 14",
        reports: 11,
        expectedPerHour: 8.0,
        floodRisk: 0.88,
        silentFlagged: false,
        servedShare: 0.85,
      },
      {
        code: "ZONE-07",
        name: "East Embankment 7",
        reports: 0,
        expectedPerHour: 6.5,
        floodRisk: 0.92,
        silentFlagged: true,
        servedShare: 0.65,
      },
      {
        code: "ZONE-21",
        name: "Lowland Colony 21",
        reports: 6,
        expectedPerHour: 5.5,
        floodRisk: 0.81,
        silentFlagged: false,
        servedShare: 0.78,
      },
      {
        code: "ZONE-03",
        name: "Old Creek 3",
        reports: 0,
        expectedPerHour: 5.0,
        floodRisk: 0.76,
        silentFlagged: true,
        servedShare: 0.6,
      },
    ],
  };
}

export function loadReliefState(): ReliefState {
  if (typeof window === "undefined") return getInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialState();
    return JSON.parse(raw) as ReliefState;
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

export function processIncomingReport(
  state: ReliefState,
  input: {
    channel: Channel;
    zoneCode: string;
    rawText: string;
    offline: boolean;
  }
): { nextState: ReliefState; report: LiveReport; createdTask: DispatchTask | null } {
  const injectionFlagged = screenPromptInjection(input.rawText);
  const extracted = extractNeedFields(input.rawText, true);
  const zone = state.zones.find((z) => z.code === input.zoneCode);
  const zoneRisk = zone ? zone.floodRisk : 0.75;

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
        0.37 + Math.min(0.28, 0.12 * confirmations) + 0.18 * zoneRisk + 0.12 * extracted.locationConfidence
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
    zoneCode: input.zoneCode,
    rawText: input.rawText.trim(),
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
    reports: [report, ...state.reports],
    clusters: nextClusters,
    tasks: nextTasks,
    zones: nextZones,
  };
  saveReliefState(nextState);
  return { nextState, report, createdTask };
}
