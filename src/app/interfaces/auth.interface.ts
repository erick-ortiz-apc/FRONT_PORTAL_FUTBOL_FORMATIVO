export type Rol = 'publisher' | 'admin';

export interface Publisher {
  id: number;
  display_name: string;
  email: string;
  profile_image_url?: string;
  is_email_verified?: boolean;
  status_code?: string;
  created_at?: string;
}

export interface Admin {
  id: number;
  email: string;
  display_name: string;
  profile_image_url?: string;
  is_active?: boolean;
  created_at?: string;
}

export interface LoginResponse {
  token: string;
  rol: Rol;
  publisher?: Publisher;
  admin?: Admin;
}

export interface Organization {
  id?: number;
  publisher_id?: number;
  organization_type_id: number;
  org_type_label?: string;
  name: string;
  description?: string;
  logo_url?: string;
  contact_phone?: string;
  contact_email?: string;
}

export interface Venue {
  id?: number;
  organization_id?: number;
  region_id?: number;
  commune_id?: number;
  name: string;
  address_line?: string;
  latitude?: number | null;
  longitude?: number | null;
  region_name?: string;
  commune_name?: string;
}

export interface PublicationTimeSlot {
  id?: number;
  weekday_id: number;
  weekday_label?: string;
  start_slot_label: string;
  end_slot_label: string;
}

export interface PublicationSocialLink {
  id?: number;
  code: string; // 'instagram' | 'facebook' | 'whatsapp' | 'website'
  link: string;
}

export interface Publication {
  id?: number;
  publisher_id?: number;
  organization_id?: number;
  venue_id?: number | null;
  status_id?: number;
  status_code?: string;
  title: string;
  description?: string;
  contact_phone?: string;
  contact_email?: string;
  price_amount?: number | null;
  gender_target?: 'masculino' | 'femenino' | 'mixto';
  image_url?: string;
  created_at?: string;
  reviewed_at?: string | null;
  review_notes?: string;
  // Joined data (list endpoint)
  publisher_name?: string;
  publisher_photo?: string;
  org_name?: string;
  org_type_label?: string;
  address_line?: string;
  region_name?: string;
  commune_name?: string;
  latitude?: number | null;
  longitude?: number | null;
  ages?: string;
  schedule?: string;
  // Detail data (publisher endpoint)
  publication_ages?: { age_id: number; code: string; label: string }[];
  publication_time_slots?: PublicationTimeSlot[];
  social_links?: PublicationSocialLink[];
}
