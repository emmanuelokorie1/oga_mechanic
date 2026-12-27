import api from '@/lib/axios';
import { SERVICE_ENDPOINTS } from '@/lib/endpoints';
import {
  productsAPI,
  ProductDetailResponse,
  ProductListResponse,
  RepairHistoryItem,
} from '@/lib/api/products';

export interface SpecCategoryGroup {
  category: string;
  items: Array<{ label: string; value: string }>;
}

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
  groupedSpecs?: SpecCategoryGroup[];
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

export interface RawBackendPaidReport {
  auction?: any;
  title_check?: any;
  stolen_check?: any;
  sales_history?: any;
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

export interface FreeVINReport {
  vin: string;
  specs: DecodedVehicleSpecs | null;
  recalls: SafetyRecallItem[];
  complaints: OwnerComplaintItem[];
  topComplaintComponents: ComponentIssueStat[];
  ogaRepairHistory: RepairHistoryItem[];
  marketplaceMatch: MarketplaceMatch | null;
  isPaid: boolean;
  reportPrice: number;
  currency: string;
  paidReport: PremiumVINHistory | null;
  fetchedAt: string;
}

export interface BackendVINHistoryItem {
  id: string;
  vin: string;
  vehicle_title: string;
  make?: string;
  model?: string;
  year?: number | null;
  is_paid: boolean;
  amount_paid?: string | number | null;
  paid_at?: string | null;
  checked_at: string;
  paid_report?: RawBackendPaidReport | null;
}

export interface InitiateVINPaymentResult {
  alreadyPaid: boolean;
  authorizationUrl?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  paidReport?: PremiumVINHistory | null;
}

export interface VerifyVINPaymentResult {
  vin: string;
  isPaid: boolean;
  paidAt?: string | null;
  paidReport: PremiumVINHistory;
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

const safeArray = (val: any): any[] => (Array.isArray(val) ? val : []);

/**
 * Normalizes backend paid_report ({ auction, title_check, stolen_check, sales_history })
 * into a clean UI-ready PremiumVINHistory object.
 */
export const normalizeBackendPaidReport = (
  raw?: RawBackendPaidReport | null
): PremiumVINHistory | null => {
  if (!raw || typeof raw !== 'object') return null;

  const aData = raw.auction?.data || raw.auction || {};
  const tData = raw.title_check?.data || raw.title_check || {};
  const stData = raw.stolen_check?.data || raw.stolen_check || {};
  const sData = raw.sales_history?.data || raw.sales_history || {};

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

  // Parse service / overseas repair records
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

  // Parse theft records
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
// Free NHTSA Decoders (Specs, Safety Recalls, Owner Complaints)
// ============================================================================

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

  const dispNum = displacement ? Number(displacement) : NaN;
  const engineParts = [
    displacement
      ? Number.isFinite(dispNum)
        ? `${dispNum.toFixed(1)}L`
        : displacement
      : '',
    cylinders ? `${cylinders}-Cyl` : '',
    engineConfig,
  ].filter(Boolean);

  const ignoredVars = new Set([
    'Error Code',
    'Error Text',
    'Additional Error Text',
    'Possible Values',
    'Suggested VIN',
    'Make',
    'Model',
    'Model Year',
  ]);

  const categoryDefs: Array<{ category: string; match: (v: string) => boolean }> = [
    {
      category: 'Engine & Performance',
      match: (v) =>
        /engine|displacement|fuel|valve|turbo|transmission|drive type|top speed|electrification|battery|charger|cooling|cylinder|stroke|horsepower|hp/i.test(
          v
        ),
    },
    {
      category: 'Safety & Driver Assistance',
      match: (v) =>
        /air bag|airbag|abs|antilock|stability|traction|collision|braking|lane|blind spot|backup|camera|cruise|seat belt|pretensioner|safety|tpms|daytime|headlamp|auto-reverse|keyless|parking|pedestrian/i.test(
          v
        ),
    },
    {
      category: 'Body, Dimensions & Weight',
      match: (v) =>
        /body|door|seat|weight|gvwr|wheel|axle|steering|brake system|bed|cab|track|windows|trailer/i.test(
          v
        ),
    },
    {
      category: 'Manufacturing & Pricing',
      match: (v) =>
        /plant|manufacturer|base price|series|trim|vehicle type|destination|note/i.test(v),
    },
  ];

  const buckets = new Map<string, Array<{ label: string; value: string }>>();
  categoryDefs.forEach((d) => buckets.set(d.category, []));
  buckets.set('Additional Factory Details', []);

  for (const [variable, value] of map.entries()) {
    if (ignoredVars.has(variable)) continue;
    const def = categoryDefs.find((d) => d.match(variable));
    const targetCategory = def ? def.category : 'Additional Factory Details';
    buckets.get(targetCategory)!.push({ label: variable, value });
  }

  const groupedSpecs: SpecCategoryGroup[] = Array.from(buckets.entries())
    .filter(([, items]) => items.length > 0)
    .map(([category, items]) => ({ category, items }));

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
    groupedSpecs,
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

const fetchMarketplaceMatch = async (
  vin: string
): Promise<{
  marketplaceMatch: MarketplaceMatch | null;
  listingRepairHistory: RepairHistoryItem[];
}> => {
  try {
    const results = await productsAPI.searchByVin(vin);
    if (!results || results.length === 0) {
      return { marketplaceMatch: null, listingRepairHistory: [] };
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
      listingRepairHistory: detail?.repair_history || [],
    };
  } catch {
    return { marketplaceMatch: null, listingRepairHistory: [] };
  }
};

// ============================================================================
// Live Django Backend VIN History & Paystack Endpoints
// ============================================================================

const logVINSearchOnBackend = async (
  vin: string,
  specs: DecodedVehicleSpecs | null
): Promise<{
  isPaid: boolean;
  reportPrice: number;
  currency: string;
  ogaRepairHistory: RepairHistoryItem[];
  paidReport: PremiumVINHistory | null;
} | null> => {
  try {
    const payload: Record<string, any> = { vin };
    if (specs) {
      const title = [specs.modelYear, specs.make, specs.model].filter(Boolean).join(' ');
      if (title) payload.vehicle_title = title;
      if (specs.make) payload.make = specs.make;
      if (specs.model) payload.model = specs.model;
      const yearNum = parseInt(specs.modelYear, 10);
      if (!Number.isNaN(yearNum)) payload.year = yearNum;
    }

    const res = await api.post<any>(SERVICE_ENDPOINTS.VIN_HISTORY_SEARCH, payload);
    const data = res?.data?.data || res?.data || {};
    return {
      isPaid: Boolean(data.is_paid),
      reportPrice: Number(data.report_price || 3000),
      currency: data.currency || 'NGN',
      ogaRepairHistory: Array.isArray(data.oga_repair_history) ? data.oga_repair_history : [],
      paidReport: data.is_paid ? normalizeBackendPaidReport(data.paid_report) : null,
    };
  } catch (err) {
    console.warn('Backend VIN search log error:', err);
    return null;
  }
};

/**
 * Free Instant VIN Check:
 * 1. Decodes NHTSA Specs (40-60+ fields), Safety Recalls, and Owner Complaints
 * 2. Calls POST /api/v1/vehicles/vin-history/search/ to log search, fetch Oga Mechanic repair history,
 *    dynamic report_price, and any already-unlocked paid_report
 * 3. Checks Oga Mechanic Marketplace for a matching listing
 */
export const fetchFreeVINReport = async (rawVin: string): Promise<FreeVINReport> => {
  const { valid, error, clean } = validateVIN(rawVin);
  if (!valid) {
    throw new Error(error || 'Invalid VIN');
  }

  // Step 1: Decode NHTSA specs and check marketplace match in parallel
  const [specsResult, marketResult] = await Promise.allSettled([
    decodeNHTSASpecs(clean),
    fetchMarketplaceMatch(clean),
  ]);

  const specs = specsResult.status === 'fulfilled' ? specsResult.value : null;
  const marketData =
    marketResult.status === 'fulfilled'
      ? marketResult.value
      : { marketplaceMatch: null, listingRepairHistory: [] };

  // Step 2: Log search on Django backend + fetch recalls & complaints in parallel
  const [backendResult, recallsRes, complaintsRes] = await Promise.allSettled([
    logVINSearchOnBackend(clean, specs),
    specs?.make && specs?.model && specs?.modelYear
      ? fetchNHTSARecalls(specs.make, specs.model, specs.modelYear)
      : Promise.resolve([]),
    specs?.make && specs?.model && specs?.modelYear
      ? fetchNHTSAComplaints(specs.make, specs.model, specs.modelYear)
      : Promise.resolve({ complaints: [], topComponents: [] }),
  ]);

  const backendData = backendResult.status === 'fulfilled' ? backendResult.value : null;
  const recalls = recallsRes.status === 'fulfilled' ? recallsRes.value : [];
  const complaints = complaintsRes.status === 'fulfilled' ? complaintsRes.value.complaints : [];
  const topComplaintComponents =
    complaintsRes.status === 'fulfilled' ? complaintsRes.value.topComponents : [];

  // Merge repair history (prefer backend /search/ list, fallback to listing detail)
  const ogaRepairHistory =
    backendData && backendData.ogaRepairHistory.length > 0
      ? backendData.ogaRepairHistory
      : marketData.listingRepairHistory;

  if (
    !specs &&
    !marketData.marketplaceMatch &&
    ogaRepairHistory.length === 0 &&
    !backendData?.isPaid
  ) {
    throw new Error(
      'We could not decode this VIN or find any records for it. Please double-check all 17 characters.'
    );
  }

  return {
    vin: clean,
    specs,
    recalls,
    complaints,
    topComplaintComponents,
    ogaRepairHistory,
    marketplaceMatch: marketData.marketplaceMatch,
    isPaid: Boolean(backendData?.isPaid),
    reportPrice: backendData?.reportPrice || 3000,
    currency: backendData?.currency || 'NGN',
    paidReport: backendData?.paidReport || null,
    fetchedAt: new Date().toISOString(),
  };
};

/**
 * GET /api/v1/vehicles/vin-history/my-reports/
 */
export const fetchMyVINReports = async (
  paidOnly = false,
  limit = 20
): Promise<BackendVINHistoryItem[]> => {
  try {
    const params = new URLSearchParams();
    if (paidOnly) params.append('paid_only', 'true');
    if (limit) params.append('limit', String(limit));

    const res = await api.get<any>(
      `${SERVICE_ENDPOINTS.VIN_HISTORY_MY_REPORTS}?${params.toString()}`
    );
    const list = res?.data?.data;
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.warn('Failed to fetch VIN reports:', err);
    return [];
  }
};

/**
 * DELETE /api/v1/vehicles/vin-history/my-reports/{vin}/
 */
export const deleteUnpaidVINSearch = async (vin: string): Promise<boolean> => {
  try {
    const clean = cleanVIN(vin);
    await api.delete(SERVICE_ENDPOINTS.VIN_HISTORY_DELETE(clean));
    return true;
  } catch (err: any) {
    const msg = err?.response?.data?.message || 'Could not remove this VIN search.';
    throw new Error(msg);
  }
};

/**
 * POST /api/v1/vehicles/vin-history/initiate/
 */
export const initiateVINPayment = async (rawVin: string): Promise<InitiateVINPaymentResult> => {
  const { valid, error, clean } = validateVIN(rawVin);
  if (!valid) {
    throw new Error(error || 'Invalid VIN');
  }

  try {
    const res = await api.post<any>(SERVICE_ENDPOINTS.VIN_HISTORY_INITIATE, { vin: clean });
    const data = res?.data?.data || {};

    if (data.already_paid) {
      return {
        alreadyPaid: true,
        paidReport: normalizeBackendPaidReport(data.paid_report),
      };
    }

    if (!data.authorization_url) {
      throw new Error(res?.data?.message || 'Could not start Paystack checkout.');
    }

    return {
      alreadyPaid: false,
      authorizationUrl: data.authorization_url,
      reference: data.reference,
      amount: Number(data.amount || 3000),
      currency: data.currency || 'NGN',
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      'Unable to initialize payment. Please try again.';
    throw new Error(msg);
  }
};

/**
 * POST /api/v1/vehicles/vin-history/verify/
 */
export const verifyVINPayment = async (
  rawVin: string,
  reference: string
): Promise<VerifyVINPaymentResult> => {
  const { valid, error, clean } = validateVIN(rawVin);
  if (!valid) {
    throw new Error(error || 'Invalid VIN');
  }

  try {
    const res = await api.post<any>(SERVICE_ENDPOINTS.VIN_HISTORY_VERIFY, {
      vin: clean,
      reference,
    });
    const data = res?.data?.data || {};
    if (!data.paid_report || typeof data.paid_report !== 'object') {
      throw new Error(
        'Payment verified, but the vehicle history report is still being prepared. Please tap Retry Verification in a moment.'
      );
    }
    const normalized = normalizeBackendPaidReport(data.paid_report);
    if (!normalized) {
      throw new Error('Payment verified, but report data could not be parsed.');
    }

    return {
      vin: data.vin || clean,
      isPaid: Boolean(data.is_paid ?? true),
      paidAt: data.paid_at || null,
      paidReport: normalized,
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      'Could not verify payment yet. Tap retry to verify again.';
    throw new Error(msg);
  }
};

// ============================================================================
// Barcode Extractor & WhatsApp-Ready Share Formatter
// ============================================================================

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
