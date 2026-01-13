// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export interface Kunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kundennummer?: string;
    vorname?: string;
    nachname?: string;
    email?: string;
    telefon?: string;
    strasse?: string;
    hausnummer?: string;
    postleitzahl?: string;
    stadt?: string;
  };
}

export interface Rechnungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    rechnungsnummer?: string;
    rechnungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    kunde?: string; // applookup -> URL zu 'Kunden' Record
    rechnungsbetrag?: number;
    steuerbetrag?: number;
    gesamtbetrag?: number;
    zahlungsstatus?: 'offen' | 'teilweise_bezahlt' | 'bezahlt' | 'ueberfaellig' | 'storniert';
    faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    zahlungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    notizen?: string;
  };
}

export const APP_IDS = {
  KUNDEN: '69662bed1051684b1431b374',
  RECHNUNGEN: '69662bf168c88ebf266e887b',
} as const;

// Helper Types for creating new records
export type CreateKunden = Kunden['fields'];
export type CreateRechnungen = Rechnungen['fields'];