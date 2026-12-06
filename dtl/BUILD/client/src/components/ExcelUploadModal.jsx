import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { apiClient } from '../services/api';
import { FileSpreadsheet, Upload, CheckCircle2, AlertCircle, X, Download, ArrowRight } from 'lucide-react';

export default function ExcelUploadModal({ facilityId, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successResult, setSuccessResult] = useState(null);
  const fileInputRef = useRef(null);

  // Normalize and validate rows from diverse government/distributor Excel formats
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
      const rowErrors = [];

      for (const key of keys) {
        const lowerKey = key.toLowerCase().trim().replace(/[\s_-]/g, '');
        const val = rawRow[key];

        if (['medicinename', 'brandname', 'itemname', 'drugname', 'item', 'medicine', 'name'].includes(lowerKey)) {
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
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        const mapped = normalizeAndValidateRows(rawJson);

        if (mapped.length === 0) {
          setError('No rows found in the Excel sheet. Please ensure columns include "Medicine Name" and "Quantity".');
        } else {
          setParsedRows(mapped);
        }
      } catch (err) {
        console.error('Excel parse error:', err);
        setError('Failed to parse Excel file. Please ensure it is a valid .xlsx, .xls, or .csv spreadsheet.');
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
      const payloadRows = validRows.map(({ brand_name, quantity, status, unit_price, batch_number }) => ({
        brand_name,
        quantity,
        status,
        unit_price,
        batch_number
      }));
      const res = await apiClient.importStockCsv(facilityId, payloadRows);
      setSuccessResult(res.message);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Failed to sync Excel inventory');
    } finally {
      setSubmitting(false);
    }
  };

  // Download sample pharmacy template
  const downloadSampleTemplate = () => {
    const sampleData = [
      { 'Medicine Name': 'Dolo 650', 'Quantity': 350, 'Status': 'In Stock', 'Batch Number': 'DL-2026-A' },
      { 'Medicine Name': 'Calpol 500', 'Quantity': 15, 'Status': 'Low Stock', 'Batch Number': 'CP-9081' },
      { 'Medicine Name': 'Jan Aushadhi Paracetamol 500', 'Quantity': 600, 'Status': 'In Stock', 'Batch Number': 'JA-4412' },
      { 'Medicine Name': 'Azithromycin 500', 'Quantity': 0, 'Status': 'Out of Stock', 'Batch Number': 'AZ-7721' },
      { 'Medicine Name': 'Metformin 500', 'Quantity': 420, 'Status': 'In Stock', 'Batch Number': 'MT-5501' },
      { 'Medicine Name': 'Pan 40', 'Quantity': 180, 'Status': 'In Stock', 'Batch Number': 'PN-8812' }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Weekly_Pharmacy_Stock');
    XLSX.writeFile(wb, 'pharmacy_weekly_stock_template.xlsx');
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1200,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        maxWidth: '680px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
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
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                Weekly Excel (.xlsx / .xls) Stock Upload
              </h2>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                Upload your pharmacy stock spreadsheet (processed once or twice weekly)
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#e2e8f0',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              padding: '12px 14px',
              borderRadius: '12px',
              fontSize: '13px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {successResult ? (
            <div style={{ textAlign: 'center', padding: '30px 10px' }}>
              <CheckCircle2 size={48} color="#059669" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                Weekly Inventory Synchronized!
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', marginTop: '6px' }}>
                {successResult}
              </p>
              <div style={{ marginTop: '12px', display: 'inline-block', background: '#ecfdf5', color: '#065f46', padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 700 }}>
                ✓ Facility marked "Verified Fresh 🟢"
              </div>
              <div style={{ marginTop: '24px' }}>
                <button
                  onClick={onClose}
                  style={{
                    background: '#059669',
                    color: 'white',
                    border: 'none',
                    padding: '12px 28px',
                    borderRadius: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div>
              {/* File Upload Drop Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '16px',
                  padding: '32px 20px',
                  textAlign: 'center',
                  background: '#f8fafc',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  marginBottom: '16px'
                }}
                onMouseEnter={(e) => e.currentTarget.style.borderColor = '#059669'}
                onMouseLeave={(e) => e.currentTarget.style.borderColor = '#cbd5e1'}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />

                <Upload size={36} color="#059669" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>
                  {file ? file.name : 'Click or drag & drop weekly pharmacy Excel file'}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Supports Microsoft Excel (.xlsx, .xls) and CSV spreadsheets
                </div>
              </div>

              {/* Template Download Shortcut */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>Need a formatted starter sheet?</span>
                <button
                  type="button"
                  onClick={downloadSampleTemplate}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#059669',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Download size={14} /> Download Sample Excel Template
                </button>
              </div>

              {/* Live Preview Table */}
              {loading ? (
                <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '13px' }}>
                  Parsing Excel sheet and detecting columns...
                </div>
              ) : parsedRows.length > 0 ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                      Preview: {parsedRows.length} Row(s) ({validRows.length} valid, {invalidRows.length} invalid)
                    </div>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
                      <span style={{ background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '8px' }}>
                        {validRows.filter(r => r.status === 'in_stock').length} In Stock
                      </span>
                      <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '8px' }}>
                        {validRows.filter(r => r.status === 'low').length} Low
                      </span>
                      <span style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '8px' }}>
                        {validRows.filter(r => r.status === 'out_of_stock').length} Out
                      </span>
                    </div>
                  </div>

                  {invalidRows.length > 0 && (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: '10px', fontSize: '12px', marginBottom: '12px' }}>
                      Fix or remove {invalidRows.length} invalid/duplicate row(s) in your spreadsheet before importing.
                    </div>
                  )}

                  <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px', marginBottom: '20px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                      <thead style={{ background: '#f1f5f9', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '8px 12px' }}>#</th>
                          <th style={{ padding: '8px 12px' }}>Medicine</th>
                          <th style={{ padding: '8px 12px' }}>Parsed Qty</th>
                          <th style={{ padding: '8px 12px' }}>Validation / Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRows.slice(0, 50).map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f8fafc', background: r.valid ? '#ffffff' : '#fef2f2' }}>
                            <td style={{ padding: '8px 12px', color: '#64748b' }}>{r.rowNumber}</td>
                            <td style={{ padding: '8px 12px', fontWeight: 600 }}>{r.brand_name || '—'}</td>
                            <td style={{ padding: '8px 12px' }}>{r.quantity !== null ? r.quantity : (r.rawQuantity !== null && r.rawQuantity !== '' ? String(r.rawQuantity) : 'Status Only')}</td>
                            <td style={{ padding: '8px 12px' }}>
                              {r.valid ? (
                                <span style={{
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  background: r.status === 'in_stock' ? '#dcfce7' : r.status === 'low' ? '#fef3c7' : '#fee2e2',
                                  color: r.status === 'in_stock' ? '#166534' : r.status === 'low' ? '#92400e' : '#991b1b'
                                }}>
                                  {r.status.toUpperCase()}
                                </span>
                              ) : (
                                <span style={{ color: '#b91c1c', fontWeight: 700, fontSize: '11px' }}>
                                  ✕ {r.errors.join('; ')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    onClick={handleApplyUpdate}
                    disabled={submitting || invalidRows.length > 0 || validRows.length === 0}
                    style={{
                      width: '100%',
                      background: invalidRows.length > 0 ? '#94a3b8' : 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                      color: 'white',
                      border: 'none',
                      padding: '14px',
                      borderRadius: '14px',
                      fontWeight: 800,
                      fontSize: '15px',
                      cursor: (submitting || invalidRows.length > 0) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: invalidRows.length > 0 ? 'none' : '0 4px 14px rgba(5, 150, 105, 0.3)'
                    }}
                  >
                    <span>
                      {submitting
                        ? 'Syncing Records...'
                        : invalidRows.length > 0
                        ? `Cannot Import (${invalidRows.length} Invalid Row${invalidRows.length > 1 ? 's' : ''})`
                        : `Apply Weekly Excel Update (${validRows.length} Valid Items)`}
                    </span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
