'use client';

import React, { useMemo } from 'react';
import { Printer, X, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';

export interface ReportSummaryItem {
  label: string;
  valor: string | number;
  highlight?: 'emerald' | 'amber' | 'red' | 'default';
}

export interface ReportColumn<T = Record<string, any>> {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  render?: (row: T, index: number) => React.ReactNode;
  csvValue?: (row: T, index: number) => string | number;
}

export interface ReportSignature {
  nombre: string;
  cargo: string;
}

interface InstitutionalReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  codigoDoc?: string;
  usuarioEmisor?: string;
  resumen?: ReportSummaryItem[];
  columns: ReportColumn<any>[];
  rows: any[];
  extraHeaderBlock?: React.ReactNode;
  firmas?: ReportSignature[];
  csvFilename?: string;
  loading?: boolean;
  emptyText?: string;
}

const DEFAULT_FIRMAS: ReportSignature[] = [
  { nombre: 'Responsable de Módulo', cargo: 'Elaborado / Verificado por' },
  { nombre: 'Jefatura Académica', cargo: 'V° B° Jefatura de Estudios · EIE' },
  { nombre: 'Dirección General', cargo: 'Comandante / Director EIE - CEDMIL' },
];

export default function InstitutionalReportModal({
  isOpen,
  onClose,
  title,
  subtitle,
  codigoDoc,
  usuarioEmisor,
  resumen = [],
  columns,
  rows,
  extraHeaderBlock,
  firmas = DEFAULT_FIRMAS,
  csvFilename,
  loading = false,
  emptyText = 'No existen registros para los criterios seleccionados.',
}: InstitutionalReportModalProps) {
  const fechaEmision = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('es-BO', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      }).format(new Date());
    } catch {
      return new Date().toLocaleString('es-BO');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadCsv = () => {
    const escapeCell = (val: unknown) => {
      const s = val === null || val === undefined ? '' : String(val);
      const clean = s.replace(/"/g, '""');
      return `"${clean}"`;
    };

    const header = columns.map((c) => escapeCell(c.label)).join(',');
    const body = rows.map((row, idx) =>
      columns
        .map((c) => {
          const val = c.csvValue ? c.csvValue(row, idx) : row[c.key];
          return escapeCell(val);
        })
        .join(',')
    );

    const bom = '\uFEFF';
    const csvContent = bom + [header, ...body].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = csvFilename || `reporte_eie_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const highlightClasses = (h?: ReportSummaryItem['highlight']) => {
    if (h === 'emerald') return 'text-emerald-700';
    if (h === 'amber') return 'text-amber-700';
    if (h === 'red') return 'text-red-700';
    return 'text-neutral-900';
  };

  return (
    <div
      className="printable-report-overlay fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-5xl bg-white text-neutral-900 rounded-xl shadow-2xl border border-neutral-300 overflow-hidden my-auto">
        {/* Barra de acciones superior (oculta al imprimir) */}
        <div className="no-print sticky top-0 bg-neutral-100 px-5 py-3.5 border-b border-neutral-300 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-neutral-900 truncate">
                Previsualización de Documento Institucional
              </h3>
              <p className="text-[11px] text-neutral-600 truncate">
                {title} · {rows.length} registro{rows.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rows.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-800 text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                Exportar CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={loading}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow transition cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-200 transition cursor-pointer"
              aria-label="Cerrar reporte"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Documento Oficial Imprimible */}
        <div className="printable-report bg-white text-neutral-900 p-6 sm:p-8 space-y-5">
          {/* Cinta tricolor institucional */}
          <div className="flex h-1.5 w-full rounded-full overflow-hidden">
            <div className="flex-1 bg-[#D52B1E]" />
            <div className="flex-1 bg-[#F9E300]" />
            <div className="flex-1 bg-[#007934]" />
          </div>

          {/* Cabecera institucional CEDMIL / EIE */}
          <div className="border-b-2 border-neutral-800 pb-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/images/logos/logo-eie.png"
                alt="Escudo Escuela de Idiomas del Ejército"
                className="w-14 h-14 object-contain shrink-0"
              />
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-neutral-600 uppercase">
                  COMANDO DE INSTITUTOS MILITARES · CEDMIL · SACA
                </p>
                <h2 className="text-base font-extrabold tracking-wider text-neutral-900 uppercase">
                  ESCUELA DE IDIOMAS DEL EJÉRCITO DE BOLIVIA
                </h2>
                <h3 className="text-xs font-bold text-emerald-800 tracking-wide uppercase mt-0.5">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-[11px] text-neutral-600 font-medium mt-0.5">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="text-right text-[11px] font-mono text-neutral-700 bg-neutral-50 border border-neutral-300 rounded px-3 py-2 shrink-0">
              {codigoDoc && (
                <div>
                  <span className="font-bold text-neutral-900">DOC:</span> {codigoDoc}
                </div>
              )}
              <div>
                <span className="font-bold text-neutral-900">EMISIÓN:</span> {fechaEmision}
              </div>
              {usuarioEmisor && (
                <div>
                  <span className="font-bold text-neutral-900">OPERADOR:</span> {usuarioEmisor}
                </div>
              )}
            </div>
          </div>

          {/* Bloque adicional opcional (p. ej. datos individuales de ficha/recibo/paralelo) */}
          {extraHeaderBlock}

          {/* KPIs / Resumen */}
          {resumen.length > 0 && (
            <div
              className="grid gap-2.5 bg-neutral-50 p-3.5 rounded-lg border border-neutral-300 text-xs"
              style={{ gridTemplateColumns: `repeat(${Math.min(resumen.length, 4)}, minmax(0, 1fr))` }}
            >
              {resumen.map((item, i) => (
                <div key={i} className="border-r last:border-r-0 border-neutral-200 pr-2">
                  <span className="font-bold text-neutral-600 uppercase text-[10px] block">
                    {item.label}
                  </span>
                  <span className={`font-extrabold text-sm ${highlightClasses(item.highlight)}`}>
                    {item.valor}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Cuerpo tabular o estado de carga */}
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-neutral-600 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
              <span>Compilando documento oficial...</span>
            </div>
          ) : columns.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] border-collapse border border-neutral-400">
                <thead className="bg-neutral-200 text-neutral-900 font-bold uppercase text-[10px]">
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`p-2 border border-neutral-400 ${
                          col.align === 'center'
                            ? 'text-center'
                            : col.align === 'right'
                            ? 'text-right'
                            : 'text-left'
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={columns.length}
                        className="p-6 text-center text-neutral-500 italic border border-neutral-300"
                      >
                        {emptyText}
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr key={idx} className="odd:bg-white even:bg-neutral-50 break-inside-avoid">
                        {columns.map((col) => (
                          <td
                            key={col.key}
                            className={`p-1.5 border border-neutral-300 text-neutral-900 ${
                              col.align === 'center'
                                ? 'text-center'
                                : col.align === 'right'
                                ? 'text-right'
                                : 'text-left'
                            }`}
                          >
                            {col.render ? col.render(row, idx) : row[col.key] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Firmas institucionales */}
          <div className="pt-14 pb-2 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs break-inside-avoid">
            {firmas.map((firma, idx) => (
              <div key={idx}>
                <div className="border-t border-neutral-800 pt-1.5 font-bold text-neutral-900">
                  {firma.nombre}
                </div>
                <div className="text-[10px] text-neutral-600">{firma.cargo}</div>
              </div>
            ))}
          </div>

          <div className="text-center text-[10px] text-neutral-500 border-t border-neutral-200 pt-2 italic">
            Documento Oficial de Control Académico y Administrativo · Sistema SACA - Escuela de Idiomas del Ejército de Bolivia
          </div>
        </div>
      </div>
    </div>
  );
}
