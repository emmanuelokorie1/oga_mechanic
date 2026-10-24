export interface OrderStatus {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  active: boolean;
  timestamp?: string | null;
}

export interface TrackOrderData {
  id: string;
  mechanic_name: string;
  mechanic_id: string;
  mechanic_phone: string;
  mechanic_image?: string;
  service_type: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  problem_description: string;
  service_address: string;
  preferred_date: string;
  preferred_time_slot: string;
  status: string;
  schedule: boolean;
  notes: string;
  estimated_cost: number | null;
  actual_cost: number | null;
  problem_resolutions?: any[];
  payment_method?: string | null;
  payment_status?: string | null;
  requested_at?: string | null;
  accepted_at?: string | null;
  in_transit_at?: string | null;
  arrived_at?: string | null;
  in_progress_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  verify_completed_at?: string | null;
}
