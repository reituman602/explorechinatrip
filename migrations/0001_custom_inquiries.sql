CREATE TABLE IF NOT EXISTS custom_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  trip_vision TEXT NOT NULL,
  party_type TEXT NOT NULL DEFAULT 'unsure'
    CHECK (party_type IN ('solo', 'couple', 'family', 'group', 'unsure')),
  service_scope TEXT NOT NULL DEFAULT 'full_custom'
    CHECK (service_scope IN ('full_custom', 'private_driver_guide', 'route_check')),
  budget_tier_per_person_day TEXT NOT NULL DEFAULT 'unsure'
    CHECK (budget_tier_per_person_day IN ('under_150', 'mid_150_350', 'luxury_350_plus', 'unsure')),
  travel_timeframe TEXT,
  traveler_count INTEGER,
  estimated_days INTEGER,
  estimated_total_usd INTEGER,
  source_page TEXT,
  consent_cross_border INTEGER NOT NULL CHECK (consent_cross_border = 1),
  consent_timestamp TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  routing_bucket TEXT NOT NULL DEFAULT 'qualified_agency_lead'
    CHECK (routing_bucket IN ('diy_self_serve_guide', 'qualified_agency_lead')),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'dispatched', 'replied', 'won', 'closed')),
  ip_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_inquiries_status_created
  ON custom_inquiries (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_expires_at
  ON custom_inquiries (expires_at);

CREATE TABLE IF NOT EXISTS submit_rate_limits (
  ip_hash TEXT NOT NULL,
  window_date TEXT NOT NULL,
  submit_count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, window_date)
);
