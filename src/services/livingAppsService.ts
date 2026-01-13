// AUTOMATICALLY GENERATED SERVICE
import { APP_IDS } from '@/types/app';
import type { Kunden, Rechnungen } from '@/types/app';

// Base Configuration
const API_BASE_URL = 'https://my.living-apps.de/rest';

// --- HELPER FUNCTIONS ---
export function extractRecordId(url: string | null | undefined): string | null {
  if (!url) return null;
  // Extrahiere die letzten 24 Hex-Zeichen mit Regex
  const match = url.match(/([a-f0-9]{24})$/i);
  return match ? match[1] : null;
}

export function createRecordUrl(appId: string, recordId: string): string {
  return `https://my.living-apps.de/rest/apps/${appId}/records/${recordId}`;
}

async function callApi(method: string, endpoint: string, data?: any) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',  // Nutze Session Cookies für Auth
    body: data ? JSON.stringify(data) : undefined
  });
  if (!response.ok) throw new Error(await response.text());
  // DELETE returns often empty body or simple status
  if (method === 'DELETE') return true;
  return response.json();
}

export class LivingAppsService {
  // --- KUNDEN ---
  static async getKunden(): Promise<Kunden[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.KUNDEN}/records`);
    return Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    }));
  }
  static async getKundenEntry(id: string): Promise<Kunden | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.KUNDEN}/records/${id}`);
    return { record_id: data.id, ...data };
  }
  static async createKundenEntry(fields: Kunden['fields']) {
    return callApi('POST', `/apps/${APP_IDS.KUNDEN}/records`, { fields });
  }
  static async updateKundenEntry(id: string, fields: Partial<Kunden['fields']>) {
    return callApi('PATCH', `/apps/${APP_IDS.KUNDEN}/records/${id}`, { fields });
  }
  static async deleteKundenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.KUNDEN}/records/${id}`);
  }

  // --- RECHNUNGEN ---
  static async getRechnungen(): Promise<Rechnungen[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.RECHNUNGEN}/records`);
    return Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    }));
  }
  static async getRechnungenEntry(id: string): Promise<Rechnungen | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`);
    return { record_id: data.id, ...data };
  }
  static async createRechnungenEntry(fields: Rechnungen['fields']) {
    return callApi('POST', `/apps/${APP_IDS.RECHNUNGEN}/records`, { fields });
  }
  static async updateRechnungenEntry(id: string, fields: Partial<Rechnungen['fields']>) {
    return callApi('PATCH', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`, { fields });
  }
  static async deleteRechnungenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`);
  }

}