import React, { useState, useRef } from 'react';
import { apiClient } from '../../shared/api';
import { getTranslatedErrorMessage } from '../../shared/errorMessages';
import { FileSpreadsheet, Upload, CheckCircle2, AlertCircle, X, Download, ArrowRight } from 'lucide-react';

export default function ExcelUploadModal({ facilityId, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [verifiedPhysically, setVerifiedPhysically] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successResult, setSuccessResult] = useState(null);
  const fileInputRef = useRef(null);

  const normalizeAndValidateRows = (rawJson) => {
    const seen = new Set();
    return rawJson.map((rawRow, idx) => {
      const keys = Object.keys(rawRow);
      let brand_name = '';
      let rawQuantity = null;
      let quantity = null;
      let unit_price = null;
      let batch_number = null;
      let explicitStatus = null;
      let rowFacilityId = null;
      const rowErrors = [];

      for (const key of keys) {
        const lowerKey = key.toLowerCase().trim().replace(/[\s_-]/g, '');
        const val = rawRow[key];

        if (['facilityid', 'storeid', 'pharmacyid'].includes(lowerKey)) {
          rowFacilityId = String(val || '').trim();
        } else if (['medicinename', 'brandname', 'itemname', 'drugname', 'item', 'medicine', 'name'].includes(lowerKey)) {
          brand_name = String(val).trim();
        } else if (['quantity', 'qty', 'stock', 'availableqty', 'count', 'closingstock'].includes(lowerKey)) {
          rawQuantity = val;
          if (val !== '' && val !== null && val !== undefined) {
            const num = Number(val);
            if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
              rowErrors.push('Quantity must be a non-negative integer');
            } else {
              quantity = num;
            }
          }
        } else if (['price', 'mrp', 'unitprice', 'rate'].includes(lowerKey)) {
          if (val !== '' && val !== null && val !== undefined) {
            const num = Number(val);
            if (!Number.isFinite(num) || num < 0) {
              rowErrors.push('Price must be >= 0');
            } else {
              unit_price = num;
            }
          }
        } else if (['batch', 'batchnumber', 'batchno'].includes(lowerKey)) {
          batch_number = String(val).trim() || null;
        } else if (['status', 'availability', 'stockstatus'].includes(lowerKey)) {
          const lowerVal = String(val).toLowerCase().trim();
          if (lowerVal) {
            if (lowerVal.includes('out') || lowerVal === '0' || lowerVal === 'out_of_stock') explicitStatus = 'out_of_stock';
            else if (lowerVal.includes('low')) explicitStatus = 'low';
            else if (lowerVal.includes('in') || lowerVal === 'available' || lowerVal === 'in_stock') explicitStatus = 'in_stock';
            else rowErrors.push(`Unknown status "${val}"`);
          }
        }
      }

      if (rowFacilityId && rowFacilityId !== facilityId) {
        rowErrors.push(`Cross-facility row denied (${rowFacilityId})`);
      }

      if (!brand_name || brand_name.length < 2) {
        rowErrors.push('Missing or too short medicine name');
      } else {
        const key = brand_name.toLowerCase();
        if (seen.has(key)) {
          rowErrors.push('Duplicate medicine in sheet');
        }
        seen.add(key);
      }

      let status = explicitStatus || 'in_stock';
      if (!explicitStatus && quantity !== null) {
        if (quantity === 0) status = 'out_of_stock';
        else if (quantity < 20) status = 'low';
        else status = 'in_stock';
      }

      return {
        rowNumber: idx + 1,
        facility_id: rowFacilityId || undefined,
        brand_name,
        rawQuantity,
        quantity,
        unit_price,
        batch_number,
        status,
        valid: rowErrors.length === 0,
        errors: rowErrors
      };
    });
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setError(null);
    setParsedRows([]);
    setFile(selectedFile);
    setLoading(true);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const XLSX = await import('xlsx');
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        const mapped = normalizeAndValidateRows(rawJson);
        if (mapped.length === 0) {
          setError('No rows found in the spreadsheet. Please include "Medicine Name" and "Quantity" columns.');
        } else {
          setParsedRows(mapped);
        }
      } catch (err) {
        console.error('Excel parse error:', err);
        setError('Failed to parse spreadsheet. Ensure it is a valid .xlsx, .xls, or .csv file.');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const invalidRows = parsedRows.filter(r => !r.valid);
  const validRows = parsedRows.filter(r => r.valid);

  const handleApplyUpdate = async () => {
    if (validRows.length === 0 || invalidRows.length > 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const payloadRows = validRows.map(({ facility_id, brand_name, quantity, status, unit_price, batch_number }) => ({
        ...(facility_id ? { facility_id } : {}),
        brand_name,
        quantity,
        status,
        unit_price,
        batch_number
      }));
      const res = await apiClient.importStockCsv(facilityId, payloadRows, verifiedPhysically);
      setSuccessResult(res.message);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(getTranslatedErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const downloadSampleTemplate = async () => {
    const XLSX = await import('xlsx');
    const sampleData = [
      { 'Medicine Name': 'Dolo 650', 'Quantity': 350, 'Unit Price': 30, 'Status': 'In Stock', 'Batch Number': 'DL-2026-A' },
      { 'Medicine Name': 'Calpol 500', 'Quantity': 15, 'Unit Price': 18, 'Status': 'Low Stock', 'Batch Number': 'CP-9081' },
      { 'Medicine Name': 'Azithral 500', 'Quantity': 0, 'Unit Price': 119, 'Status': 'Out of Stock', 'Batch Number': 'AZ-7721' }
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Weekly_Pharmacy_Stock');
    XLSX.writeFile(wb, 'pharmacy_weekly_stock_template.xlsx');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spreadsheet Stock Import"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        padding: '16px'
      }}
    >
      <div style={{
        background: '#ffffff',
        borderRadius: '20px',
        maxWidth: '720px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
      }}>
        <div style={{
          padding: '18px 22px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: '#dcfce7', color: '#166534', padding: '8px', borderRadius: '10px' }}>
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Scoped Excel / CSV Stock Import
              </h2>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                Scoped strictly to Facility ID: <code>{facilityId}</code>
              </div>
            </div>
          </div>
          <button type="button" aria-label="Close import modal" onClick={onClose} style={{ background: '#e2e8f0', border: 'none', borderRadius: '50%', width: '34px', height: '34px', cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '22px' }}>
          {error && (
            <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px', borderRadius: '12px', fontSize: '13px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {successResult ? (
            <div style={{ textAlign: 'center', padding: '24px 10px' }}>
              <CheckCircle2 size={44} color="#059669" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>Spreadsheet Synchronized</h3>
              <p style={{ fontSize: '14px', color: '#475569', marginTop: '6px' }}>{successResult}</p>
              <div style={{ marginTop: '12px', display: 'inline-block', background: verifiedPhysically ? '#ecfdf5' : '#fef3c7', color: verifiedPhysically ? '#065f46' : '#92400e', padding: '6px 14px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
                {verifiedPhysically ? '✓ Freshness verified physically' : 'Imported without physical verification tick (freshness unchanged)'}
              </div>
              <div style={{ marginTop: '20px' }}>
                <button type="button" onClick={onClose} className="btn-primary" style={{ padding: '10px 26px', borderRadius: '10px' }}>
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '14px',
                  padding: '28px 18px',
                  textAlign: 'center',
                  background: '#f8fafc',
                  cursor: 'pointer',
                  marginBottom: '14px'
                }}
              >
                <input
                  ref={fileInputRef}
                  data-testid="excel-file-input"
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <Upload size={32} color="#059669" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                  {file ? file.name : 'Click to upload .xlsx, .xls, or .csv stock file'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', fontSize: '13px' }}>
                <span style={{ color: '#475569' }}>Need a template?</span>
                <button type="button" onClick={downloadSampleTemplate} style={{ background: 'none', border: 'none', color: '#0f766e', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Download size={14} /> Download Sample Template
                </button>
              </div>

              {loading ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#475569' }}>Parsing spreadsheet...</div>
              ) : parsedRows.length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a', marginBottom: '8px' }}>
                    Preview: {parsedRows.length} row(s) ({validRows.length} valid, {invalidRows.length} invalid)
                  </div>

                  {invalidRows.length > 0 && (
                    <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: '10px', fontSize: '12px', marginBottom: '12px' }}>
                      Fix {invalidRows.length} invalid, duplicate, or cross-facility row(s) before committing.
                    </div>
                  )}

                  <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px', marginBottom: '16px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                      <thead style={{ background: '#f1f5f9', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '8px 10px' }}>#</th>
                          <th style={{ padding: '8px 10px' }}>Medicine</th>
                          <th style={{ padding: '8px 10px' }}>Qty</th>
                          <th style={{ padding: '8px 10px' }}>Price</th>
                          <th style={{ padding: '8px 10px' }}>Validation / Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRows.slice(0, 60).map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', background: r.valid ? '#fff' : '#fef2f2' }}>
                            <td style={{ padding: '8px 10px' }}>{r.rowNumber}</td>
                            <td style={{ padding: '8px 10px', fontWeight: 600 }}>{r.brand_name || '—'}</td>
                            <td style={{ padding: '8px 10px' }}>{r.quantity !== null ? r.quantity : '—'}</td>
                            <td style={{ padding: '8px 10px' }}>{r.unit_price !== null ? `₹${r.unit_price}` : '—'}</td>
                            <td style={{ padding: '8px 10px' }}>
                              {r.valid ? (
                                <span className={r.status === 'in_stock' ? 'badge-instock' : r.status === 'low' ? 'badge-low' : 'badge-outofstock'}>
                                  {r.status}
                                </span>
                              ) : (
                                <span style={{ color: '#b91c1c', fontWeight: 700 }}>✕ {r.errors.join('; ')}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mandatory Physical Verification Tick */}
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: verifiedPhysically ? '#ecfdf5' : '#f8fafc',
                    border: `1.5px solid ${verifiedPhysically ? '#10b981' : '#cbd5e1'}`,
                    borderRadius: '10px',
                    padding: '12px',
                    marginBottom: '14px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#0f172a'
                  }}>
                    <input
                      type="checkbox"
                      data-testid="physical-verify-checkbox"
                      checked={verifiedPhysically}
                      onChange={(e) => setVerifiedPhysically(e.target.checked)}
                      style={{ width: '18px', height: '18px' }}
                    />
                    <span>I physically verified these quantities on pharmacy shelves today</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleApplyUpdate}
                    disabled={submitting || invalidRows.length > 0 || validRows.length === 0}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      borderRadius: '12px',
                      padding: '12px',
                      opacity: (submitting || invalidRows.length > 0) ? 0.5 : 1,
                      cursor: (submitting || invalidRows.length > 0) ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <span>
                      {submitting
                        ? 'Importing...'
                        : invalidRows.length > 0
                        ? `Blocked (${invalidRows.length} Invalid Row${invalidRows.length > 1 ? 's' : ''})`
                        : `Commit Import (${validRows.length} Rows)`}
                    </span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
