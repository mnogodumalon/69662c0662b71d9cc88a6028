import { useEffect, useState } from 'react';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Kunden, Rechnungen } from '@/types/app';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Euro, Users, FileText, TrendingUp, TrendingDown, AlertCircle, CheckCircle, Clock, Calendar, PlusCircle } from 'lucide-react';
import { format, isAfter, isBefore, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';

export default function Dashboard() {
  // State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [rechnungen, setRechnungen] = useState<Rechnungen[]>([]);

  // Dialog State für neue Rechnung
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    rechnungsnummer: '',
    rechnungsdatum: format(new Date(), 'yyyy-MM-dd'),
    kunde: '',
    rechnungsbetrag: '',
    steuerbetrag: '',
    gesamtbetrag: '',
    zahlungsstatus: 'offen' as const,
    faelligkeitsdatum: '',
    notizen: ''
  });

  // Daten laden
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const [kundenData, rechnungenData] = await Promise.all([
        LivingAppsService.getKunden(),
        LivingAppsService.getRechnungen()
      ]);
      setKunden(kundenData);
      setRechnungen(rechnungenData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  }

  // Berechnungen für KPIs
  const gesamtumsatz = rechnungen.reduce((sum, r) => sum + (r.fields.gesamtbetrag || 0), 0);
  const offeneRechnungen = rechnungen.filter(r => r.fields.zahlungsstatus === 'offen' || r.fields.zahlungsstatus === 'teilweise_bezahlt');
  const offenerBetrag = offeneRechnungen.reduce((sum, r) => sum + (r.fields.gesamtbetrag || 0), 0);
  const bezahlteRechnungen = rechnungen.filter(r => r.fields.zahlungsstatus === 'bezahlt');
  const bezahlterBetrag = bezahlteRechnungen.reduce((sum, r) => sum + (r.fields.gesamtbetrag || 0), 0);

  // Überfällige Rechnungen
  const heute = new Date();
  const ueberfaelligeRechnungen = rechnungen.filter(r => {
    if (r.fields.zahlungsstatus === 'bezahlt' || r.fields.zahlungsstatus === 'storniert') return false;
    if (!r.fields.faelligkeitsdatum) return false;
    return isBefore(parseISO(r.fields.faelligkeitsdatum), heute);
  });

  // Top Kunden nach Umsatz
  const kundenUmsatz = new Map<string, { kunde: Kunden; umsatz: number; anzahl: number }>();
  rechnungen.forEach(rechnung => {
    const kundeUrl = rechnung.fields.kunde;
    if (!kundeUrl) return;
    const kundeId = extractRecordId(kundeUrl);
    if (!kundeId) return;
    const kunde = kunden.find(k => k.record_id === kundeId);
    if (!kunde) return;

    const current = kundenUmsatz.get(kundeId) || { kunde, umsatz: 0, anzahl: 0 };
    current.umsatz += rechnung.fields.gesamtbetrag || 0;
    current.anzahl += 1;
    kundenUmsatz.set(kundeId, current);
  });
  const topKunden = Array.from(kundenUmsatz.values())
    .sort((a, b) => b.umsatz - a.umsatz)
    .slice(0, 5);

  // Monatliche Umsatzentwicklung
  const monatlicheUmsaetze = new Map<string, number>();
  rechnungen.forEach(rechnung => {
    if (!rechnung.fields.rechnungsdatum) return;
    const datum = parseISO(rechnung.fields.rechnungsdatum);
    const monat = format(datum, 'yyyy-MM');
    monatlicheUmsaetze.set(monat, (monatlicheUmsaetze.get(monat) || 0) + (rechnung.fields.gesamtbetrag || 0));
  });
  const umsatzChartData = Array.from(monatlicheUmsaetze.entries())
    .map(([monat, umsatz]) => ({
      monat: format(parseISO(monat + '-01'), 'MMM yyyy', { locale: de }),
      umsatz
    }))
    .sort((a, b) => a.monat.localeCompare(b.monat))
    .slice(-12); // Letzte 12 Monate

  // Status-Verteilung für Pie Chart
  const statusVerteilung = [
    { name: 'Offen', value: rechnungen.filter(r => r.fields.zahlungsstatus === 'offen').length, color: '#f59e0b' },
    { name: 'Teilweise bezahlt', value: rechnungen.filter(r => r.fields.zahlungsstatus === 'teilweise_bezahlt').length, color: '#3b82f6' },
    { name: 'Bezahlt', value: rechnungen.filter(r => r.fields.zahlungsstatus === 'bezahlt').length, color: '#10b981' },
    { name: 'Überfällig', value: ueberfaelligeRechnungen.length, color: '#ef4444' },
    { name: 'Storniert', value: rechnungen.filter(r => r.fields.zahlungsstatus === 'storniert').length, color: '#6b7280' }
  ].filter(s => s.value > 0);

  // Formular Handlers
  function handleInputChange(field: string, value: string | number) {
    setFormData(prev => ({ ...prev, [field]: value }));

    // Auto-Berechnung Gesamtbetrag
    if (field === 'rechnungsbetrag' || field === 'steuerbetrag') {
      const netto = field === 'rechnungsbetrag' ? parseFloat(value as string) : parseFloat(formData.rechnungsbetrag);
      const steuer = field === 'steuerbetrag' ? parseFloat(value as string) : parseFloat(formData.steuerbetrag);

      if (!isNaN(netto) && !isNaN(steuer)) {
        setFormData(prev => ({
          ...prev,
          [field]: value,
          gesamtbetrag: (netto + steuer).toFixed(2)
        }));
      }
    }
  }

  async function handleCreateRechnung() {
    try {
      setSubmitting(true);

      // Validierung
      if (!formData.rechnungsnummer || !formData.kunde || !formData.rechnungsbetrag) {
        toast.error('Bitte füllen Sie alle Pflichtfelder aus');
        return;
      }

      // Daten für API vorbereiten
      const fields: Rechnungen['fields'] = {
        rechnungsnummer: formData.rechnungsnummer,
        rechnungsdatum: formData.rechnungsdatum,
        kunde: formData.kunde, // Bereits vollständige URL vom Select
        rechnungsbetrag: parseFloat(formData.rechnungsbetrag),
        steuerbetrag: formData.steuerbetrag ? parseFloat(formData.steuerbetrag) : undefined,
        gesamtbetrag: formData.gesamtbetrag ? parseFloat(formData.gesamtbetrag) : undefined,
        zahlungsstatus: formData.zahlungsstatus,
        faelligkeitsdatum: formData.faelligkeitsdatum || undefined,
        notizen: formData.notizen || undefined
      };

      await LivingAppsService.createRechnungenEntry(fields);

      toast.success('Rechnung erfolgreich erstellt');
      setDialogOpen(false);

      // Formular zurücksetzen
      setFormData({
        rechnungsnummer: '',
        rechnungsdatum: format(new Date(), 'yyyy-MM-dd'),
        kunde: '',
        rechnungsbetrag: '',
        steuerbetrag: '',
        gesamtbetrag: '',
        zahlungsstatus: 'offen',
        faelligkeitsdatum: '',
        notizen: ''
      });

      // Daten neu laden
      await loadData();
    } catch (err) {
      toast.error('Fehler beim Erstellen der Rechnung');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  // Status Badge Komponente
  function StatusBadge({ status }: { status: string }) {
    const config = {
      offen: { label: 'Offen', variant: 'default' as const, icon: Clock },
      teilweise_bezahlt: { label: 'Teilweise bezahlt', variant: 'secondary' as const, icon: Clock },
      bezahlt: { label: 'Bezahlt', variant: 'default' as const, icon: CheckCircle },
      ueberfaellig: { label: 'Überfällig', variant: 'destructive' as const, icon: AlertCircle },
      storniert: { label: 'Storniert', variant: 'outline' as const, icon: AlertCircle }
    };

    const conf = config[status as keyof typeof config] || config.offen;
    const Icon = conf.icon;

    return (
      <Badge variant={conf.variant} className="gap-1">
        <Icon className="h-3 w-3" />
        {conf.label}
      </Badge>
    );
  }

  // Loading State
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Spinner className="h-12 w-12 mx-auto mb-4" />
          <p className="text-muted-foreground">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={loadData} className="mt-4">
          Erneut versuchen
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Kunden- und Rechnungsverwaltung</h1>
          <p className="text-muted-foreground">Übersicht über Ihre Kunden und Rechnungen</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="gap-2">
              <PlusCircle className="h-5 w-5" />
              Neue Rechnung
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Neue Rechnung erstellen</DialogTitle>
              <DialogDescription>
                Erstellen Sie eine neue Rechnung für einen Kunden
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {/* Rechnungsnummer */}
              <div className="grid gap-2">
                <Label htmlFor="rechnungsnummer">Rechnungsnummer *</Label>
                <Input
                  id="rechnungsnummer"
                  value={formData.rechnungsnummer}
                  onChange={(e) => handleInputChange('rechnungsnummer', e.target.value)}
                  placeholder="z.B. RE-2025-001"
                />
              </div>

              {/* Rechnungsdatum */}
              <div className="grid gap-2">
                <Label htmlFor="rechnungsdatum">Rechnungsdatum *</Label>
                <Input
                  id="rechnungsdatum"
                  type="date"
                  value={formData.rechnungsdatum}
                  onChange={(e) => handleInputChange('rechnungsdatum', e.target.value)}
                />
              </div>

              {/* Kunde */}
              <div className="grid gap-2">
                <Label htmlFor="kunde">Kunde *</Label>
                <Select value={formData.kunde} onValueChange={(val) => handleInputChange('kunde', val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kunde auswählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {kunden.map(kunde => (
                      <SelectItem
                        key={kunde.record_id}
                        value={`https://my.living-apps.de/rest/apps/69662bed1051684b1431b374/records/${kunde.record_id}`}
                      >
                        {kunde.fields.vorname} {kunde.fields.nachname} ({kunde.fields.kundennummer})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Rechnungsbetrag */}
              <div className="grid gap-2">
                <Label htmlFor="rechnungsbetrag">Rechnungsbetrag (netto) *</Label>
                <Input
                  id="rechnungsbetrag"
                  type="number"
                  step="0.01"
                  value={formData.rechnungsbetrag}
                  onChange={(e) => handleInputChange('rechnungsbetrag', e.target.value)}
                  placeholder="0.00"
                />
              </div>

              {/* Steuerbetrag */}
              <div className="grid gap-2">
                <Label htmlFor="steuerbetrag">Steuerbetrag</Label>
                <Input
                  id="steuerbetrag"
                  type="number"
                  step="0.01"
                  value={formData.steuerbetrag}
                  onChange={(e) => handleInputChange('steuerbetrag', e.target.value)}
                  placeholder="0.00"
                />
              </div>

              {/* Gesamtbetrag */}
              <div className="grid gap-2">
                <Label htmlFor="gesamtbetrag">Gesamtbetrag (brutto)</Label>
                <Input
                  id="gesamtbetrag"
                  type="number"
                  step="0.01"
                  value={formData.gesamtbetrag}
                  onChange={(e) => handleInputChange('gesamtbetrag', e.target.value)}
                  placeholder="Wird automatisch berechnet"
                />
              </div>

              {/* Zahlungsstatus */}
              <div className="grid gap-2">
                <Label htmlFor="zahlungsstatus">Zahlungsstatus</Label>
                <Select value={formData.zahlungsstatus} onValueChange={(val) => handleInputChange('zahlungsstatus', val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="offen">Offen</SelectItem>
                    <SelectItem value="teilweise_bezahlt">Teilweise bezahlt</SelectItem>
                    <SelectItem value="bezahlt">Bezahlt</SelectItem>
                    <SelectItem value="ueberfaellig">Überfällig</SelectItem>
                    <SelectItem value="storniert">Storniert</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Fälligkeitsdatum */}
              <div className="grid gap-2">
                <Label htmlFor="faelligkeitsdatum">Fälligkeitsdatum</Label>
                <Input
                  id="faelligkeitsdatum"
                  type="date"
                  value={formData.faelligkeitsdatum}
                  onChange={(e) => handleInputChange('faelligkeitsdatum', e.target.value)}
                />
              </div>

              {/* Notizen */}
              <div className="grid gap-2">
                <Label htmlFor="notizen">Notizen</Label>
                <Textarea
                  id="notizen"
                  value={formData.notizen}
                  onChange={(e) => handleInputChange('notizen', e.target.value)}
                  placeholder="Optionale Notizen zur Rechnung"
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
                Abbrechen
              </Button>
              <Button onClick={handleCreateRechnung} disabled={submitting}>
                {submitting ? <Spinner className="h-4 w-4 mr-2" /> : null}
                Rechnung erstellen
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gesamtumsatz</CardTitle>
            <Euro className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{gesamtumsatz.toFixed(2)} €</div>
            <p className="text-xs text-muted-foreground">
              {rechnungen.length} Rechnungen gesamt
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Offene Forderungen</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{offenerBetrag.toFixed(2)} €</div>
            <p className="text-xs text-muted-foreground">
              {offeneRechnungen.length} offene Rechnungen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bezahlt</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{bezahlterBetrag.toFixed(2)} €</div>
            <p className="text-xs text-muted-foreground">
              {bezahlteRechnungen.length} bezahlte Rechnungen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Kunden</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kunden.length}</div>
            <p className="text-xs text-muted-foreground">
              Aktive Kunden
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Überfällige Rechnungen Alert */}
      {ueberfaelligeRechnungen.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>{ueberfaelligeRechnungen.length} überfällige Rechnung{ueberfaelligeRechnungen.length > 1 ? 'en' : ''}!</strong>
            {' '}Bitte überprüfen Sie die ausstehenden Zahlungen.
          </AlertDescription>
        </Alert>
      )}

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Umsatzentwicklung */}
        <Card>
          <CardHeader>
            <CardTitle>Umsatzentwicklung</CardTitle>
            <CardDescription>Monatliche Umsätze der letzten 12 Monate</CardDescription>
          </CardHeader>
          <CardContent>
            {umsatzChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={umsatzChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="monat" angle={-45} textAnchor="end" height={80} />
                  <YAxis />
                  <Tooltip formatter={(value) => `${Number(value).toFixed(2)} €`} />
                  <Legend />
                  <Line type="monotone" dataKey="umsatz" stroke="#3b82f6" strokeWidth={2} name="Umsatz" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Keine Umsatzdaten vorhanden
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status-Verteilung */}
        <Card>
          <CardHeader>
            <CardTitle>Rechnungsstatus</CardTitle>
            <CardDescription>Verteilung nach Zahlungsstatus</CardDescription>
          </CardHeader>
          <CardContent>
            {statusVerteilung.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusVerteilung}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry.name}: ${entry.value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusVerteilung.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Keine Statusdaten vorhanden
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Kunden und Neueste Rechnungen */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Top Kunden */}
        <Card>
          <CardHeader>
            <CardTitle>Top 5 Kunden</CardTitle>
            <CardDescription>Nach Gesamtumsatz</CardDescription>
          </CardHeader>
          <CardContent>
            {topKunden.length > 0 ? (
              <div className="space-y-4">
                {topKunden.map((item, index) => (
                  <div key={item.kunde.record_id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-medium">
                          {item.kunde.fields.vorname} {item.kunde.fields.nachname}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.anzahl} Rechnung{item.anzahl > 1 ? 'en' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{item.umsatz.toFixed(2)} €</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Noch keine Kundendaten vorhanden
              </div>
            )}
          </CardContent>
        </Card>

        {/* Neueste Rechnungen */}
        <Card>
          <CardHeader>
            <CardTitle>Neueste Rechnungen</CardTitle>
            <CardDescription>Zuletzt erstellt</CardDescription>
          </CardHeader>
          <CardContent>
            {rechnungen.length > 0 ? (
              <div className="space-y-4">
                {[...rechnungen]
                  .sort((a, b) => new Date(b.createdat).getTime() - new Date(a.createdat).getTime())
                  .slice(0, 5)
                  .map(rechnung => {
                    const kundeUrl = rechnung.fields.kunde;
                    const kundeId = kundeUrl ? extractRecordId(kundeUrl) : null;
                    const kunde = kundeId ? kunden.find(k => k.record_id === kundeId) : null;

                    return (
                      <div key={rechnung.record_id} className="flex items-center justify-between">
                        <div className="space-y-1">
                          <p className="font-medium">{rechnung.fields.rechnungsnummer}</p>
                          <p className="text-sm text-muted-foreground">
                            {kunde ? `${kunde.fields.vorname} ${kunde.fields.nachname}` : 'Unbekannter Kunde'}
                          </p>
                        </div>
                        <div className="text-right space-y-1">
                          <p className="font-semibold">{(rechnung.fields.gesamtbetrag || 0).toFixed(2)} €</p>
                          <StatusBadge status={rechnung.fields.zahlungsstatus || 'offen'} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Noch keine Rechnungen vorhanden
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
