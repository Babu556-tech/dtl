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

  // Normalize column names from diverse government/distributor Excel formats
  const normalizeRow = (rawRow) => {
    const keys = Object.keys(rawRow);
    let brand_name = '';
    let quantity = null;
    let unit_price = null;
    let status = 'in_stock';

    for (const key of keys) {
      const lowerKey = key.toLowerCase().trim().replace(/[\s_-]/g, '');
      const val = rawRow[key];

      if (['medicinename', 'brandname', 'itemname', 'drugname', 'item', 'medicine', 'name'].includes(lowerKey)) {
        brand_name = String(val).trim();
      } else if (['quantity', 'qty', 'stock', 'availableqty', 'count', 'closingstock'].includes(lowerKey)) {
        quantity = isNaN(parseInt(val, 10)) ? null : parseInt(val, 10);
      } else if (['price', 'unitprice', 'amount', 'mrp', 'rate', 'cost'].includes(lowerKey)) {
        const parsed = parseFloat(val);
        unit_price = isNaN(parsed) ? null : parsed;
      } else if (['status', 'availability', 'stockstatus'].includes(lowerKey)) {
        const lowerVal = String(val).toLowerCase().trim();
        if (lowerVal.includes('out') || lowerVal === '0') status = 'out_of_stock';
        else if (lowerVal.includes('low')) status = 'low';
        else status = 'in_stock';
      }
    }

    // Auto-derive status from quantity if not explicitly provided
    if (quantity !== null) {
      if (quantity === 0) status = 'out_of_stock';
      else if (quantity < 20) status = 'low';
      else status = 'in_stock';
    }

    return { brand_name, quantity, unit_price, status };
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setError(null);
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

        const mapped = rawJson
          .map(normalizeRow)
          .filter(r => r.brand_name && r.brand_name.length > 1);

        if (mapped.length === 0) {
          setError('No valid medicine records found in the Excel sheet. Please ensure columns include "Medicine Name" and "Quantity".');
        } else {
          setParsedRows(mapped);
        }
      } catch (err) {
        console.error('Excel parse error:', err);
        setError('Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls spreadsheet.');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleApplyUpdate = async () => {
    if (parsedRows.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.importStockCsv(facilityId, parsedRows);
      setSuccessResult(res.message);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Failed to sync Excel inventory');
    } finally {
      setSubmitting(false);
    }
  };

  // Download sample template
  const downloadSampleTemplate = () => {
    const sampleData = [
      { 'Medicine Name': 'Paracetamol 650mg', 'Quantity': 100, 'Price': 25, 'Status': 'In Stock' },
      { 'Medicine Name': 'Metformin 500mg', 'Quantity': 50, 'Price': 0, 'Status': 'In Stock' },
      { 'Medicine Name': 'Azithromycin 500mg', 'Quantity': 10, 'Price': 70, 'Status': 'Low Stock' }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Facility_Stock');
    XLSX.writeFile(wb, 'facility_stock_template.xlsx');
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                      Detected {parsedRows.length} Medicine Records:
                    </div>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
                      <span style={{ background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '8px' }}>
                        {parsedRows.filter(r => r.status === 'in_stock').length} In Stock
                      </span>
                      <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '8px' }}>
                        {parsedRows.filter(r => r.status === 'low').length} Low
                      </span>
                      <span style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '8px' }}>
                        {parsedRows.filter(r => r.status === 'out_of_stock').length} Out
                      </span>
                    </div>
                  </div>

                  <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px', marginBottom: '20px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                      <thead style={{ background: '#f1f5f9', position: 'sticky', top: 0 }}>
                        <tr>
                          <th style={{ padding: '8px 12px' }}>Medicine</th>
                          <th style={{ padding: '8px 12px' }}>Parsed Qty</th>
                          <th style={{ padding: '8px 12px' }}>Amount (₹)</th>
                          <th style={{ padding: '8px 12px' }}>Derived Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRows.slice(0, 50).map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                            <td style={{ padding: '8px 12px', fontWeight: 600 }}>{r.brand_name}</td>
                            <td style={{ padding: '8px 12px' }}>{r.quantity !== null ? r.quantity : 'Status Only'}</td>
                            <td style={{ padding: '8px 12px' }}>{r.unit_price !== null ? (r.unit_price === 0 ? 'Free (₹0)' : `₹${r.unit_price}`) : '—'}</td>
                            <td style={{ padding: '8px 12px' }}>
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
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    onClick={handleApplyUpdate}
                    disabled={submitting}
                    style={{
                      width: '100%',
                      background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                      color: 'white',
                      border: 'none',
                      padding: '14px',
                      borderRadius: '14px',
                      fontWeight: 800,
                      fontSize: '15px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 14px rgba(5, 150, 105, 0.3)'
                    }}
                  >
                    <span>{submitting ? 'Syncing Records...' : `Apply Weekly Excel Update (${parsedRows.length} Items)`}</span>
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
