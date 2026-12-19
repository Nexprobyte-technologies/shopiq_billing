import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, Settings } from 'lucide-react';
import { COMPANY_ADDRESS, COMPANY_GSTIN } from '../shared/catalog.ts';
import type { PaperWidth, StoreSettings } from '../types/shopiq.ts';

interface SettingsViewProps {
  domainLabel: string;
  settings: StoreSettings;
  onSaveSettings: (next: Omit<StoreSettings, 'domainKey'>) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  domainLabel,
  settings,
  onSaveSettings,
  onResetDemoData,
}) => {
  const [shopName, setShopName] = useState(settings.shopName || domainLabel);
  const [shopAddress, setShopAddress] = useState(settings.shopAddress ?? '');
  const [shopPhone, setShopPhone] = useState(settings.shopPhone ?? '');
  const [gstNumber, setGstNumber] = useState(settings.gstNumber ?? '');
  const [gtin, setGtin] = useState(settings.gtin ?? '');
  const [footerMessage, setFooterMessage] = useState(
    settings.footerMessage || 'Thank You! Visit Again!',
  );
  const [taxInfo, setTaxInfo] = useState(settings.taxInfo ?? 'Prices are tax inclusive');
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(
    settings.paperWidth === '58mm' ? '58mm' : '80mm',
  );
  const [gstDefault, setGstDefault] = useState(settings.gstDefault);
  const [thermalDefault, setThermalDefault] = useState(settings.thermalDefault);
  const [lowStockAlert, setLowStockAlert] = useState(settings.lowStockAlert);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [autoBackup, setAutoBackup] = useState(settings.autoBackup);
  const [saving, setSaving] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  useEffect(() => {
    setShopName(settings.shopName || domainLabel);
    setShopAddress(settings.shopAddress ?? '');
    setShopPhone(settings.shopPhone ?? '');
    setGstNumber(settings.gstNumber ?? '');
    setGtin(settings.gtin ?? '');
    setFooterMessage(settings.footerMessage || 'Thank You! Visit Again!');
    setTaxInfo(settings.taxInfo ?? 'Prices are tax inclusive');
    setPaperWidth(settings.paperWidth === '58mm' ? '58mm' : '80mm');
    setGstDefault(settings.gstDefault);
    setThermalDefault(settings.thermalDefault);
    setLowStockAlert(settings.lowStockAlert);
    setWhatsapp(settings.whatsapp);
    setAutoBackup(settings.autoBackup);
  }, [settings, domainLabel]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        shopName,
        shopAddress,
        shopPhone,
        gstNumber,
        gtin,
        footerMessage,
        taxInfo,
        paperWidth,
        gstDefault,
        thermalDefault,
        lowStockAlert,
        whatsapp,
        autoBackup,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl pop">
      <div className="glass card p-5 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl grad2 text-white flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Store Settings</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure billing defaults, GST tax invoice preferences &amp; alerts for {domainLabel}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass card p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Store Display Name
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Low Stock Threshold
            </label>
            <input
              type="number"
              min={1}
              value={lowStockAlert}
              onChange={(e) => setLowStockAlert(Math.max(1, Number(e.target.value) || 10))}
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
              Manual Billing Receipt &amp; Thermal Printer
            </div>
            <p className="text-xs text-slate-500 mt-1">
              These values are printed on every manual billing thermal receipt. Leave optional fields
              blank to omit them.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Shop Address
              </label>
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                placeholder={COMPANY_ADDRESS}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Phone Number
              </label>
              <input
                type="text"
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                placeholder="Shop phone number"
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                GST Number <span className="normal-case text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                placeholder={COMPANY_GSTIN}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                GTIN <span className="normal-case text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={gtin}
                onChange={(e) => setGtin(e.target.value)}
                placeholder="GTIN / barcode reference"
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Default Printer Paper Width
              </label>
              <select
                value={paperWidth}
                onChange={(e) => setPaperWidth(e.target.value === '58mm' ? '58mm' : '80mm')}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold"
              >
                <option value="80mm">80mm thermal paper</option>
                <option value="58mm">58mm thermal paper</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Tax Inclusive / Exclusive Information
              </label>
              <input
                type="text"
                value={taxInfo}
                onChange={(e) => setTaxInfo(e.target.value)}
                placeholder="Prices are tax inclusive"
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Receipt Footer Message
              </label>
              <input
                type="text"
                value={footerMessage}
                onChange={(e) => setFooterMessage(e.target.value)}
                placeholder="Thank You! Visit Again!"
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
          <div>
            <strong>Registered GSTIN (default):</strong>{' '}
            <span className="font-mono">{COMPANY_GSTIN}</span>
          </div>
          <div>
            <strong>Address (default):</strong> {COMPANY_ADDRESS}
          </div>
        </div>

        <div className="space-y-3">
          {[
            {
              label: 'Enable GST Tax Billing by Default',
              desc: 'Apply item-level CGST + SGST slabs automatically in POS cart',
              checked: gstDefault,
              toggle: () => setGstDefault((v) => !v),
            },
            {
              label: 'Default to 80mm Thermal Receipt',
              desc: 'Open thermal POS receipt view immediately after invoice checkout',
              checked: thermalDefault,
              toggle: () => setThermalDefault((v) => !v),
            },
            {
              label: 'Enable WhatsApp Digital Bill Share',
              desc: 'Allow instant formatted WhatsApp bill sharing after checkout',
              checked: whatsapp,
              toggle: () => setWhatsapp((v) => !v),
            },
            {
              label: 'Automatic PostgreSQL Persistence',
              desc: 'Persist invoices, inventory movements, and customer balances on disk',
              checked: autoBackup,
              toggle: () => setAutoBackup((v) => !v),
            },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-white border border-slate-200 cursor-pointer"
            >
              <div>
                <div className="font-bold text-sm text-slate-900">{item.label}</div>
                <div className="text-xs text-slate-500">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={item.toggle}
                className="w-5 h-5 accent-indigo-600 rounded"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
          {!resetConfirm ? (
            <button
              type="button"
              onClick={() => setResetConfirm(true)}
              className="px-4 py-2.5 rounded-2xl border border-rose-200 text-rose-700 bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 hover:bg-rose-100"
            >
              <RotateCcw className="w-4 h-4" /> Reset PostgreSQL Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetDemoData();
                  setResetConfirm(false);
                }}
                className="px-4 py-2.5 rounded-2xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Confirm Reset All Data
              </button>
              <button
                type="button"
                onClick={() => setResetConfirm(false)}
                className="px-3 py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="grad2 text-white px-5 py-3 rounded-2xl text-sm font-extrabold flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
