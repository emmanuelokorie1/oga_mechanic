import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENV_CONFIG } from '@/config/env';
import {
  productsAPI,
  ProductDetailResponse,
  ProductListResponse,
  RepairHistoryItem,
} from '@/lib/api/products';

export interface DecodedVehicleSpecs {
  vin: string;
  make: string;
  model: string;
  modelYear: string;
  trim: string;
  series: string;
  bodyClass: string;
  vehicleType: string;
  engineSummary: string;
  engineCylinders: string;
  displacementL: string;
  fuelType: string;
  transmission: string;
  driveType: string;
  doors: string;
  plantCountry: string;
  plantCity: string;
  manufacturer: string;
}

export interface SafetyRecallItem {
  campaignNumber: string;
  reportReceivedDate: string;
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  parkIt?: boolean;
  parkOutSide?: boolean;
}

export interface OwnerComplaintItem {
  odiNumber: string;
  dateOfIncident: string;
  dateComplaintFiled: string;
  components: string;
  summary: string;
  crash: boolean;
  fire: boolean;
  numberOfInjuries: number;
}

export interface ComponentIssueStat {
  component: string;
  count: number;
  reports?: OwnerComplaintItem[];
}

export interface MarketplaceMatch {
  listing: ProductListResponse;
  detail?: ProductDetailResponse | null;
}

export interface FreeVINReport {
  vin: string;
  specs: DecodedVehicleSpecs | null;
  recalls: SafetyRecallItem[];
  complaints: OwnerComplaintItem[];
  topComplaintComponents: ComponentIssueStat[];
  ogaRepairHistory: RepairHistoryItem[];
  marketplaceMatch: MarketplaceMatch | null;
  fetchedAt: string;
}

export interface PremiumAccidentRecord {
  date?: string;
  location?: string;
  severity?: string;
  description?: string;
  damageArea?: string;
}

export interface PremiumOdometerRecord {
  date?: string;
  mileage?: string | number;
  unit?: string;
  source?: string;
  status?: string;
}

export interface PremiumAuctionRecord {
  auctionName?: string;
  saleDate?: string;
  salePrice?: string | number;
  odometer?: string | number;
  primaryDamage?: string;
  secondaryDamage?: string;
  condition?: string;
  location?: string;
  photos: string[];
}

export interface PremiumServiceRecord {
  date?: string;
  mileage?: string | number;
  location?: string;
  description?: string;
}

export interface PremiumVINHistory {
  provider: 'vehicledatabases';
  titleStatus: string;
  hasSalvageOrFlood: boolean;
  hasAccidentRecord: boolean;
  hasTheftRecord: boolean;
  hasOdometerIssue: boolean;
  titleBrands: string[];
  accidents: PremiumAccidentRecord[];
  odometerRecords: PremiumOdometerRecord[];
  auctionRecords: PremiumAuctionRecord[];
  serviceRecords: PremiumServiceRecord[];
  theftDetails: string[];
}

export const QUICK_SAMPLE_VINS = [
  { label: '2018 Toyota Camry', vin: '4T1B11HK5JU123456' },
  { label: '2021 Honda Civic', vin: '1HGBH41JXMN109186' },
  { label: '2018 Ford F-150', vin: '1FTEW1EG0JFA12345' },
];

export const cleanVIN = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

export const validateVIN = (raw: string): { valid: boolean; error?: string; clean: string } => {
  const clean = cleanVIN(raw);
  if (clean.length === 0) {
    return { valid: false, error: 'Please enter a 17-character VIN.', clean };
  }
  if (clean.length !== 17) {
    return {
      valid: false,
      error: `VIN must be 17 characters (${clean.length}/17 entered).`,
      clean,
    };
  }
  if (/[IOQ]/.test(clean)) {
    return {
      valid: false,
      error: 'Invalid VIN: letters I, O, and Q are never used in VINs.',
      clean,
    };
  }
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(clean)) {
    return {
      valid: false,
      error: 'VIN can only contain letters (A-Z except I, O, Q) and numbers.',
      clean,
    };
  }
  if (/^(.)\1{16}$/.test(clean)) {
    return { valid: false, error: 'Please enter a real vehicle VIN.', clean };
  }
  return { valid: true, clean };
};

export const isPremiumVINHistoryConfigured = (): boolean => {
  return Boolean(ENV_CONFIG.VEHICLE_DATABASES_API_KEY?.trim());
};

const fetchWithTimeout = async (
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const decodeNHTSASpecs = async (vin: string): Promise<DecodedVehicleSpecs | null> => {
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/${encodeURIComponent(vin)}?format=json`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) return null;

  const json = await res.json();
  const results: Array<{ Variable: string; Value: string | null }> = json?.Results || [];
  if (!results.length) return null;

  const map = new Map<string, string>();
  for (const row of results) {
    const val = (row.Value || '').trim();
    if (val && val.toLowerCase() !== 'not applicable' && val !== '0') {
      map.set(row.Variable, val);
    }
  }

  const make = map.get('Make') || '';
  const model = map.get('Model') || '';
  const modelYear = map.get('Model Year') || '';

  if (!make && !model) return null;

  const cylinders = map.get('Engine Number of Cylinders') || '';
  const displacement = map.get('Displacement (L)') || '';
  const engineConfig = map.get('Engine Configuration') || map.get('Engine Model') || '';

  const engineParts = [
    displacement ? `${Number(displacement).toFixed(1)}L` : '',
    cylinders ? `${cylinders}-Cyl` : '',
    engineConfig,
  ].filter(Boolean);

  return {
    vin,
    make,
    model,
    modelYear,
    trim: map.get('Trim') || map.get('Trim2') || '',
    series: map.get('Series') || '',
    bodyClass: map.get('Body Class') || '',
    vehicleType: map.get('Vehicle Type') || '',
    engineSummary: engineParts.join(' ') || 'N/A',
    engineCylinders: cylinders,
    displacementL: displacement,
    fuelType: map.get('Fuel Type - Primary') || '',
    transmission: map.get('Transmission Style') || '',
    driveType: map.get('Drive Type') || '',
    doors: map.get('Doors') || '',
    plantCountry: map.get('Plant Country') || '',
    plantCity: map.get('Plant City') || '',
    manufacturer: map.get('Manufacturer Name') || '',
  };
};

const fetchNHTSARecalls = async (
  make: string,
  model: string,
  modelYear: string
): Promise<SafetyRecallItem[]> => {
  if (!make || !model || !modelYear) return [];
  try {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(
      make
    )}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(modelYear)}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];
    const json = await res.json();
    const list: any[] = json?.results || [];
    return list.slice(0, 15).map((item) => ({
      campaignNumber: item.NHTSACampaignNumber || 'N/A',
      reportReceivedDate: item.ReportReceivedDate || '',
      component: item.Component || 'General',
      summary: item.Summary || '',
      consequence: item.Consequence || '',
      remedy: item.Remedy || '',
      parkIt: Boolean(item.parkIt),
      parkOutSide: Boolean(item.parkOutSide),
    }));
  } catch {
    return [];
  }
};

const fetchNHTSAComplaints = async (
  make: string,
  model: string,
  modelYear: string
): Promise<{ complaints: OwnerComplaintItem[]; topComponents: ComponentIssueStat[] }> => {
  if (!make || !model || !modelYear) return { complaints: [], topComponents: [] };
  try {
    const url = `https://api.nhtsa.gov/complaints/complaintsByVehicle?make=${encodeURIComponent(
      make
    )}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(modelYear)}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return { complaints: [], topComponents: [] };
    const json = await res.json();
    const list: any[] = json?.results || [];

    const counts = new Map<string, number>();
    const groupedReports = new Map<string, OwnerComplaintItem[]>();

    for (const item of list) {
      const comp = (item.components || 'OTHER').split(',')[0].trim();
      const mapped: OwnerComplaintItem = {
        odiNumber: String(item.odiNumber || ''),
        dateOfIncident: item.dateOfIncident || '',
        dateComplaintFiled: item.dateComplaintFiled || '',
        components: item.components || 'General',
        summary: item.summary || '',
        crash: Boolean(item.crash),
        fire: Boolean(item.fire),
        numberOfInjuries: Number(item.numberOfInjuries || 0),
      };

      if (comp) {
        counts.set(comp, (counts.get(comp) || 0) + 1);
        const existing = groupedReports.get(comp) || [];
        existing.push(mapped);
        groupedReports.set(comp, existing);
      }
    }

    const topComponents: ComponentIssueStat[] = Array.from(counts.entries())
      .map(([component, count]) => ({
        component,
        count,
        reports: groupedReports.get(component) || [],
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const complaints: OwnerComplaintItem[] = list.slice(0, 10).map((item) => ({
      odiNumber: String(item.odiNumber || ''),
      dateOfIncident: item.dateOfIncident || '',
      dateComplaintFiled: item.dateComplaintFiled || '',
      components: item.components || 'General',
      summary: item.summary || '',
      crash: Boolean(item.crash),
      fire: Boolean(item.fire),
      numberOfInjuries: Number(item.numberOfInjuries || 0),
    }));

    return { complaints, topComponents };
  } catch {
    return { complaints: [], topComponents: [] };
  }
};

const fetchOgaMechanicData = async (
  vin: string
): Promise<{
  marketplaceMatch: MarketplaceMatch | null;
  ogaRepairHistory: RepairHistoryItem[];
}> => {
  try {
    const results = await productsAPI.searchByVin(vin);
    if (!results || results.length === 0) {
      return { marketplaceMatch: null, ogaRepairHistory: [] };
    }
    const listing = results[0];
    let detail: ProductDetailResponse | null = null;
    try {
      detail = await productsAPI.getProductDetail(listing.id);
    } catch {
      detail = null;
    }

    return {
      marketplaceMatch: { listing, detail },
      ogaRepairHistory: detail?.repair_history || [],
    };
  } catch {
    return { marketplaceMatch: null, ogaRepairHistory: [] };
  }
};

/**
 * Option 1: Free Instant Vehicle Check
 * Combines NHTSA vPIC Specs + Safety Recalls + Known Mechanical Complaints + Oga Mechanic Repair History & Marketplace Match
 */
export const fetchFreeVINReport = async (rawVin: string): Promise<FreeVINReport> => {
  const { valid, error, clean } = validateVIN(rawVin);
  if (!valid) {
    throw new Error(error || 'Invalid VIN');
  }

  // Run VIN spec decode and Oga Mechanic backend check in parallel
  const [specsResult, ogaResult] = await Promise.allSettled([
    decodeNHTSASpecs(clean),
    fetchOgaMechanicData(clean),
  ]);

  const specs = specsResult.status === 'fulfilled' ? specsResult.value : null;
  const ogaData =
    ogaResult.status === 'fulfilled'
      ? ogaResult.value
      : { marketplaceMatch: null, ogaRepairHistory: [] };

  if (!specs && !ogaData.marketplaceMatch && ogaData.ogaRepairHistory.length === 0) {
    throw new Error(
      'We could not decode this VIN or find any records for it. Please double-check all 17 characters.'
    );
  }

  // If we decoded Make/Model/Year, fetch NHTSA Recalls & Owner Complaints in parallel
  let recalls: SafetyRecallItem[] = [];
  let complaints: OwnerComplaintItem[] = [];
  let topComplaintComponents: ComponentIssueStat[] = [];

  if (specs?.make && specs?.model && specs?.modelYear) {
    const [recallsRes, complaintsRes] = await Promise.allSettled([
      fetchNHTSARecalls(specs.make, specs.model, specs.modelYear),
      fetchNHTSAComplaints(specs.make, specs.model, specs.modelYear),
    ]);

    if (recallsRes.status === 'fulfilled') {
      recalls = recallsRes.value;
    }
    if (complaintsRes.status === 'fulfilled') {
      complaints = complaintsRes.value.complaints;
      topComplaintComponents = complaintsRes.value.topComponents;
    }
  }

  return {
    vin: clean,
    specs,
    recalls,
    complaints,
    topComplaintComponents,
    ogaRepairHistory: ogaData.ogaRepairHistory,
    marketplaceMatch: ogaData.marketplaceMatch,
    fetchedAt: new Date().toISOString(),
  };
};

const safeArray = (val: any): any[] => (Array.isArray(val) ? val : []);

/**
 * Option 2: Full Vehicle History Check via VehicleDatabases.com
 * Calls active endpoints: /auction/{vin}, /title-check/{vin}, /stolen-check/{vin}, /saleshistory/{vin}
 * Note: VehicleDatabases returns HTTP 400 ("Record(s) were not found") when a car has no negative/auction/theft records.
 */
export const fetchPremiumVINHistory = async (rawVin: string): Promise<PremiumVINHistory> => {
  const apiKey = ENV_CONFIG.VEHICLE_DATABASES_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('PREMIUM_KEY_MISSING');
  }

  const { valid, error, clean } = validateVIN(rawVin);
  if (!valid) {
    throw new Error(error || 'Invalid VIN');
  }

  const headers = {
    'x-AuthKey': apiKey,
    Accept: 'application/json',
  };

  const [auctionRes, titleRes, stolenRes, salesRes] = await Promise.allSettled([
    fetchWithTimeout(
      `https://api.vehicledatabases.com/auction/${encodeURIComponent(clean)}`,
      { headers },
      18000
    ),
    fetchWithTimeout(
      `https://api.vehicledatabases.com/title-check/${encodeURIComponent(clean)}`,
      { headers },
      18000
    ),
    fetchWithTimeout(
      `https://api.vehicledatabases.com/stolen-check/${encodeURIComponent(clean)}`,
      { headers },
      18000
    ),
    fetchWithTimeout(
      `https://api.vehicledatabases.com/saleshistory/${encodeURIComponent(clean)}`,
      { headers },
      18000
    ),
  ]);

  let auctionJson: any = null;
  let titleJson: any = null;
  let stolenJson: any = null;
  let salesJson: any = null;
  let validEndpointResponses = 0;
  let authErrors = 0;

  const inspectResponse = async (
    settled: PromiseSettledResult<Response>
  ): Promise<any | null> => {
    if (settled.status !== 'fulfilled') return null;
    const res = settled.value;
    if (res.status === 401 || res.status === 403) {
      authErrors += 1;
      return null;
    }
    if (res.status === 400 || res.status === 404) {
      // VehicleDatabases returns 400 when no negative/auction/theft records exist for this VIN
      validEndpointResponses += 1;
      return null;
    }
    if (res.ok) {
      validEndpointResponses += 1;
      try {
        return await res.json();
      } catch {
        return null;
      }
    }
    return null;
  };

  auctionJson = await inspectResponse(auctionRes);
  titleJson = await inspectResponse(titleRes);
  stolenJson = await inspectResponse(stolenRes);
  salesJson = await inspectResponse(salesRes);

  if (validEndpointResponses === 0) {
    if (authErrors > 0) {
      throw new Error('Vehicle History API key is invalid or out of credits.');
    }
    throw new Error(
      'Vehicle history provider did not respond in time. Please try again in a moment.'
    );
  }

  const aData = auctionJson?.data || auctionJson || {};
  const tData = titleJson?.data || titleJson || {};
  const stData = stolenJson?.data || stolenJson || {};
  const sData = salesJson?.data || salesJson || {};

  // Parse title brands
  const rawTitleBrands = [
    ...safeArray(tData.title_brands || tData.brands || tData.records || tData.title_checks),
    ...safeArray(tData.junk_salvage_insurance),
  ];
  const titleBrands: string[] = rawTitleBrands
    .map((b: any) =>
      typeof b === 'string'
        ? b
        : b?.brand || b?.name || b?.title || b?.status || b?.description || ''
    )
    .filter(Boolean);

  // Parse accidents / damage records
  const rawAccidents = [
    ...safeArray(tData.accidents || tData.accident_history || tData.damage_records),
    ...safeArray(sData.accidents || sData.damage_records),
  ];
  const accidents: PremiumAccidentRecord[] = rawAccidents.map((acc: any) => ({
    date: acc.date || acc.accident_date || acc.incident_date,
    location: acc.location || [acc.city, acc.state].filter(Boolean).join(', '),
    severity: acc.severity || acc.damage_severity,
    description: acc.description || acc.details || acc.summary,
    damageArea: acc.damage_area || acc.point_of_impact,
  }));

  // Parse odometer readings (from title-check or sales history)
  const rawSales = Array.isArray(sData)
    ? sData
    : safeArray(sData.sales || sData.records || sData.history);

  const rawOdometer = [
    ...safeArray(tData.odometer || tData.odometer_records || tData.mileage_records),
    ...rawSales
      .filter((s: any) => s?.odometer || s?.mileage)
      .map((s: any) => ({
        date: s.date || s.sale_date || s.listing_date,
        mileage: s.odometer || s.mileage,
        source: s.seller || s.dealer || s.source || 'Sales Listing',
      })),
  ];
  const odometerRecords: PremiumOdometerRecord[] = rawOdometer.map((odo: any) => ({
    date: odo.date || odo.reading_date,
    mileage: odo.mileage || odo.odometer || odo.value,
    unit: odo.unit || 'mi',
    source: odo.source || odo.state,
    status: odo.status,
  }));

  // Parse service / sales history records
  const rawService = safeArray(
    tData.service_records || tData.maintenance_records || tData.repair_records
  );
  const serviceRecords: PremiumServiceRecord[] = rawService.map((svc: any) => ({
    date: svc.date || svc.service_date,
    mileage: svc.mileage || svc.odometer,
    location: svc.location || svc.dealer_name,
    description:
      svc.description ||
      (Array.isArray(svc.services) ? svc.services.join(', ') : svc.details) ||
      'Service record',
  }));

  // Parse theft records from /stolen-check/{vin}
  const rawTheft = Array.isArray(stData)
    ? stData
    : safeArray(stData.theft_records || stData.stolen_records || stData.records);
  const theftDetails: string[] = rawTheft
    .map((t: any) =>
      typeof t === 'string'
        ? t
        : [t.status, t.date, t.location].filter(Boolean).join(' • ')
    )
    .filter(Boolean);

  // Parse auction records (Copart / IAAI / etc.)
  const rawAuctions = Array.isArray(aData)
    ? aData
    : safeArray(aData.auctions || aData.records || (aData.vin || aData.images ? [aData] : []));

  const auctionRecords: PremiumAuctionRecord[] = rawAuctions.map((auc: any) => {
    const rawImages = safeArray(auc.images || auc.photos || auc.photo_urls);
    const photos = rawImages
      .map((img: any) => (typeof img === 'string' ? img : img?.url || img?.link || ''))
      .filter((u: string) => u.startsWith('https://'));

    return {
      auctionName: auc.auction_name || auc.seller || auc.source || 'Auto Auction',
      saleDate: auc.sale_date || auc.date,
      salePrice: auc.price || auc.sale_price || auc.bid,
      odometer: auc.odometer || auc.mileage,
      primaryDamage: auc.primary_damage || auc.damage,
      secondaryDamage: auc.secondary_damage,
      condition: auc.condition || auc.title_status || auc.status,
      location: auc.location || [auc.city, auc.state].filter(Boolean).join(', '),
      photos,
    };
  });

  const salvageKeywords = ['salvage', 'flood', 'junk', 'rebuilt', 'total loss', 'fire', 'hail'];
  const hasSalvageOrFlood =
    titleBrands.some((b) => salvageKeywords.some((k) => b.toLowerCase().includes(k))) ||
    auctionRecords.some((a) =>
      salvageKeywords.some((k) =>
        `${a.condition || ''} ${a.primaryDamage || ''}`.toLowerCase().includes(k)
      )
    );

  const hasOdometerIssue = odometerRecords.some((o) =>
    `${o.status || ''}`.toLowerCase().includes('rollback')
  );

  return {
    provider: 'vehicledatabases',
    titleStatus: hasSalvageOrFlood
      ? 'Salvage / Branded Title Alert'
      : titleBrands.length > 0
      ? titleBrands[0]
      : 'Clean Title',
    hasSalvageOrFlood,
    hasAccidentRecord: accidents.length > 0,
    hasTheftRecord: theftDetails.length > 0,
    hasOdometerIssue,
    titleBrands,
    accidents,
    odometerRecords,
    auctionRecords,
    serviceRecords,
    theftDetails,
  };
};

// ============================================================================
// Local Cache for Recent VIN Checks (AsyncStorage) + Barcode & Share Helpers
// ============================================================================

const RECENT_VIN_STORAGE_KEY = '@oga_mechanic_recent_vin_checks_v1';
const MAX_RECENT_VINS = 3;

export interface CachedVINCheck {
  vin: string;
  title: string;
  subtitle: string;
  checkedAt: string;
  report: FreeVINReport;
  premiumHistory: PremiumVINHistory | null;
}

export const getRecentVINChecks = async (): Promise<CachedVINCheck[]> => {
  try {
    const raw = await AsyncStorage.getItem(RECENT_VIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveRecentVINCheck = async (
  report: FreeVINReport,
  premiumHistory: PremiumVINHistory | null = null
): Promise<CachedVINCheck[]> => {
  try {
    const existing = await getRecentVINChecks();
    const prevEntry = existing.find((item) => item.vin === report.vin);

    const title = report.specs
      ? [report.specs.modelYear, report.specs.make, report.specs.model]
          .filter(Boolean)
          .join(' ')
      : report.marketplaceMatch?.listing?.name || 'Vehicle Report';

    const subtitle = report.specs
      ? [report.specs.trim || report.specs.series, report.specs.engineSummary !== 'N/A' ? report.specs.engineSummary : '']
          .filter(Boolean)
          .join(' • ')
      : 'Oga Mechanic Record';

    // Trim stored complaint arrays slightly so AsyncStorage stays fast and compact
    const compactReport: FreeVINReport = {
      ...report,
      topComplaintComponents: report.topComplaintComponents.map((c) => ({
        ...c,
        reports: c.reports ? c.reports.slice(0, 25) : [],
      })),
    };

    const entry: CachedVINCheck = {
      vin: report.vin,
      title,
      subtitle,
      checkedAt: new Date().toISOString(),
      report: compactReport,
      // Preserve previously fetched premium history so users never waste a paid credit
      premiumHistory: premiumHistory ?? prevEntry?.premiumHistory ?? null,
    };

    const updated = [
      entry,
      ...existing.filter((item) => item.vin !== report.vin),
    ].slice(0, MAX_RECENT_VINS);

    await AsyncStorage.setItem(RECENT_VIN_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
};

export const removeRecentVINCheck = async (vin: string): Promise<CachedVINCheck[]> => {
  try {
    const existing = await getRecentVINChecks();
    const updated = existing.filter((item) => item.vin !== vin);
    await AsyncStorage.setItem(RECENT_VIN_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
};

export const clearRecentVINChecks = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(RECENT_VIN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
};

/**
 * Extracts a valid 17-character ISO 3779 VIN from a scanned barcode string.
 * Handles 18-character door-jamb barcodes that start with a leading 'I' (Import prefix).
 */
export const extractVINFromBarcode = (rawBarcode: string): string | null => {
  const cleaned = cleanVIN(rawBarcode);
  if (cleaned.length === 18 && cleaned.startsWith('I')) {
    const candidate = cleaned.slice(1);
    if (validateVIN(candidate).valid) return candidate;
  }
  if (cleaned.length === 17 && validateVIN(cleaned).valid) {
    return cleaned;
  }
  const match = cleaned.match(/[A-HJ-NPR-Z0-9]{17}/);
  if (match && validateVIN(match[0]).valid) {
    return match[0];
  }
  return null;
};

/**
 * Formats a clean, WhatsApp-friendly summary of the VIN Check report.
 */
export const formatVINReportForShare = (
  report: FreeVINReport,
  premium?: PremiumVINHistory | null
): string => {
  const title = report.specs
    ? [report.specs.modelYear, report.specs.make, report.specs.model]
        .filter(Boolean)
        .join(' ')
    : report.marketplaceMatch?.listing?.name || 'Vehicle Report';

  const lines: string[] = [
    `🚗 OGA MECHANIC — VIN CHECK REPORT`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `Vehicle: ${title}`,
    `VIN: ${report.vin}`,
  ];

  if (report.specs) {
    if (report.specs.trim || report.specs.series) {
      lines.push(`Trim: ${report.specs.trim || report.specs.series}`);
    }
    if (report.specs.engineSummary && report.specs.engineSummary !== 'N/A') {
      lines.push(`Engine: ${report.specs.engineSummary}`);
    }
    if (report.specs.transmission) {
      lines.push(`Transmission: ${report.specs.transmission}`);
    }
    if (report.specs.driveType) {
      lines.push(`Drive Type: ${report.specs.driveType}`);
    }
    if (report.specs.fuelType) {
      lines.push(`Fuel: ${report.specs.fuelType}`);
    }
    if (report.specs.plantCountry) {
      lines.push(
        `Origin: ${[report.specs.plantCity, report.specs.plantCountry]
          .filter(Boolean)
          .join(', ')}`
      );
    }
  }

  lines.push('');
  lines.push(`📊 SUMMARY`);
  lines.push(`• Oga Mechanic Repairs: ${report.ogaRepairHistory.length}`);
  lines.push(`• Safety Recalls: ${report.recalls.length}`);
  lines.push(`• Known Model Complaints: ${report.complaints.length}`);

  if (report.topComplaintComponents.length > 0) {
    const topStr = report.topComplaintComponents
      .slice(0, 3)
      .map((c) => `${c.component.toLowerCase()} (${c.count})`)
      .join(', ');
    lines.push(`• Top Problem Areas: ${topStr}`);
  }

  if (report.recalls.length > 0) {
    lines.push('');
    lines.push(`⚠️ SAFETY RECALLS (${report.recalls.length})`);
    report.recalls.slice(0, 3).forEach((r) => {
      lines.push(`• #${r.campaignNumber}: ${r.component}`);
    });
  }

  if (premium) {
    lines.push('');
    lines.push(`🛡️ ACCIDENT, TITLE & AUCTION CHECK`);
    lines.push(`• Title Status: ${premium.titleStatus}`);
    lines.push(`• Accidents: ${premium.accidents.length}`);
    lines.push(`• Auction Records: ${premium.auctionRecords.length}`);
    lines.push(`• Theft Alert: ${premium.hasTheftRecord ? 'Yes' : 'No'}`);
    lines.push(`• Odometer Alert: ${premium.hasOdometerIssue ? 'Yes' : 'No'}`);
  }

  lines.push('');
  lines.push(`Verified on Oga Mechanic App`);
  return lines.join('\n');
};

// ============================================================================
// Client-Side Anti-Abuse Rate Limiter (Cooldown + Hourly/Daily Quotas)
// ============================================================================

const RATE_LIMIT_KEY = '@oga_mechanic_vin_rate_limit_v1';

interface RateLimitState {
  lastLookupAt: number;
  freeTimestamps: number[];
  proTimestamps: number[];
}

export const checkVINRateLimit = async (
  kind: 'free' | 'pro'
): Promise<{ allowed: boolean; message?: string }> => {
  try {
    const now = Date.now();
    const raw = await AsyncStorage.getItem(RATE_LIMIT_KEY);
    const state: RateLimitState = raw
      ? JSON.parse(raw)
      : { lastLookupAt: 0, freeTimestamps: [], proTimestamps: [] };

    // 2-second cooldown between consecutive lookups
    if (now - state.lastLookupAt < 2000) {
      return {
        allowed: false,
        message: 'Please wait a moment before running another VIN lookup.',
      };
    }

    const oneHourAgo = now - 60 * 60 * 1000;
    const oneDayAgo = now - 24 * 60 * 60 * 1000;

    state.freeTimestamps = (state.freeTimestamps || []).filter((t) => t > oneHourAgo);
    state.proTimestamps = (state.proTimestamps || []).filter((t) => t > oneDayAgo);

    if (kind === 'free' && state.freeTimestamps.length >= 15) {
      return {
        allowed: false,
        message: 'Hourly VIN lookup limit reached (15/hr). Please try again later.',
      };
    }

    if (kind === 'pro' && state.proTimestamps.length >= 5) {
      return {
        allowed: false,
        message: 'Daily Pro History Check limit reached (5/day).',
      };
    }

    state.lastLookupAt = now;
    if (kind === 'free') state.freeTimestamps.push(now);
    if (kind === 'pro') state.proTimestamps.push(now);

    await AsyncStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
};
