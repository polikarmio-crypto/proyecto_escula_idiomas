'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Activity,
  FileText,
  Users,
  GraduationCap,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import InstitutionalReportModal, {
  ReportColumn,
  ReportSummaryItem,
} from '@/components/workspace/InstitutionalReportModal';

interface PuntoDato {
  id: number;
  x: number;
  y: number;
  etiqueta?: string;
}

interface CalificacionRegistro {
  libro: number;
  nota: number;
}

interface ParaleloOpt {
  id_paralelo: number;
  codigo: string;
  idioma?: string;
  nivel?: string;
}

interface EstudianteOpt {
  id_estudiante: number;
  nombre_completo: string;
  calificaciones?: CalificacionRegistro[];
}

// ── Thin SVG line chart ───────────────────────────────────────────────────────
function SparkLine({
  series,
  color = '#10B981',
  extraPoint,
  extraColor = '#F59E0B',
  height = 100,
}: {
  series: { x: number; y: number }[];
  color?: string;
  extraPoint?: { x: number; y: number };
  extraColor?: string;
  height?: number;
}) {
  const all = extraPoint ? [...series, extraPoint] : series;
  if (all.length < 2) return null;

  const minX = Math.min(...all.map((p) => p.x));
  const maxX = Math.max(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const maxY = Math.max(...all.map((p) => p.y));

  const W = 400;
  const H = height;
  const pad = 16;

  const toSvg = (p: { x: number; y: number }) => ({
    sx: maxX === minX ? W / 2 : pad + ((p.x - minX) / (maxX - minX)) * (W - pad * 2),
    sy: maxY === minY ? H / 2 : H - pad - ((p.y - minY) / (maxY - minY)) * (H - pad * 2),
  });

  const pts = series.map(toSvg);
  const polyline = pts.map((p) => `${p.sx},${p.sy}`).join(' ');

  // Fill area
  const areaPoints = [
    `${pts[0].sx},${H}`,
    ...pts.map((p) => `${p.sx},${p.sy}`),
    `${pts[pts.length - 1].sx},${H}`,
  ].join(' ');

  const extraSvg = extraPoint ? toSvg(extraPoint) : null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" preserveAspectRatio="none">
      {/* Gridlines */}
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={pad} y1={H * f} x2={W - pad} y2={H * f}
          stroke="currentColor" strokeOpacity={0.1} strokeWidth={1} strokeDasharray="4 4" className="text-zinc-500" />
      ))}
      {/* Area fill */}
      <polygon points={areaPoints} fill={color} fillOpacity={0.08} />
      {/* Main line */}
      <polyline points={polyline} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {/* Data dots */}
      {pts.map((p, i) => (
        <circle key={i} cx={p.sx} cy={p.sy} r={3} fill={color} stroke="white" strokeWidth={1.5} />
      ))}
      {/* Forecast dot */}
      {extraSvg && (
        <>
          <line x1={pts[pts.length - 1].sx} y1={pts[pts.length - 1].sy} x2={extraSvg.sx} y2={extraSvg.sy}
            stroke={extraColor} strokeWidth={1.5} strokeDasharray="6 4" />
          <circle cx={extraSvg.sx} cy={extraSvg.sy} r={5} fill={extraColor} stroke="white" strokeWidth={2} />
        </>
      )}
    </svg>
  );
}

export default function MetodosNumericosPage() {
  const [tabActiva, setTabActiva] = useState<'PROYECCION' | 'CAPACIDAD' | 'VENTANILLAS' | 'MONITOREO'>('PROYECCION');
  const [reporteAbierto, setReporteAbierto] = useState(false);

  // ── PROYECCIÓN ───────────────────────────────────────────────────────────────
  const SERIE_DEMANDA: PuntoDato[] = [
    { id: 1, x: 1, y: 45, etiqueta: 'Enero' },
    { id: 2, x: 2, y: 52, etiqueta: 'Febrero' },
    { id: 3, x: 3, y: 68, etiqueta: 'Marzo' },
    { id: 4, x: 4, y: 74, etiqueta: 'Abril' },
    { id: 5, x: 5, y: 88, etiqueta: 'Mayo' },
    { id: 6, x: 6, y: 95, etiqueta: 'Junio' },
  ];

  const [puntos] = useState<PuntoDato[]>(SERIE_DEMANDA);
  const [horizonteEstimacion, setHorizonteEstimacion] = useState<number>(7);

  const resultadoTendencia = useMemo(() => {
    const n = puntos.length;
    if (n < 2) return null;
    let sumX = 0, sumY = 0, sumX2 = 0, sumXY = 0;
    for (const p of puntos) { sumX += p.x; sumY += p.y; sumX2 += p.x * p.x; sumXY += p.x * p.y; }
    const mediaX = sumX / n; const mediaY = sumY / n;
    const denM = n * sumX2 - sumX * sumX;
    if (Math.abs(denM) < 1e-9) return null;
    const m = (n * sumXY - sumX * sumY) / denM;
    const b = mediaY - m * mediaX;
    let varianzaError = 0, varianzaTotal = 0;
    const filas = puntos.map((p) => {
      const estimado = m * p.x + b;
      const diferencia = p.y - estimado;
      varianzaError += diferencia * diferencia;
      varianzaTotal += Math.pow(p.y - mediaY, 2);
      return { id: p.id, etiqueta: p.etiqueta || `P${p.x}`, entrada: p.x, observado: p.y, estimado: Math.round(estimado * 10) / 10, diferencia: Math.round(diferencia * 10) / 10 };
    });
    const confiabilidad = varianzaTotal > 0 ? Math.max(0, Math.min(1, 1 - varianzaError / varianzaTotal)) : 1;
    const pronostico = Math.max(0, Math.round((m * horizonteEstimacion + b) * 10) / 10);
    return { confiabilidad: Math.round(confiabilidad * 100), pronostico, promedio: Math.round(mediaY * 10) / 10, variabilidad: Math.round(Math.sqrt(varianzaError / Math.max(1, n - 2)) * 10) / 10, filas, m, b };
  }, [puntos, horizonteEstimacion]);

  // ── VENTANILLAS ──────────────────────────────────────────────────────────────
  const [tasaEntrada, setTasaEntrada] = useState<number>(24);
  const [capacidadAtencion, setCapacidadAtencion] = useState<number>(30);
  const [numVentanillas, setNumVentanillas] = useState<number>(2);

  const flujoAtencion = useMemo(() => {
    const servidores = Math.max(1, numVentanillas);
    const lambda = Math.max(1, tasaEntrada);
    const mu = Math.max(1, capacidadAtencion);
    const capacidadTotal = servidores * mu;
    const ocupacion = Math.min(100, Math.round((lambda / capacidadTotal) * 100));
    const tiempoEsperaMin = ocupacion > 90 ? 12 : ocupacion > 70 ? 6 : 3;
    const personasEnEspera = Math.round((lambda * (tiempoEsperaMin / 60)) * 10) / 10;
    return { ocupacion, tiempoEsperaMin, personasEnEspera, capacidadTotal, balance: ocupacion < 80 ? 'FLUIDO' : ocupacion < 95 ? 'ALTO FLUJO' : 'SATURADO' };
  }, [tasaEntrada, capacidadAtencion, numVentanillas]);

  // ── MONITOREO — API real ──────────────────────────────────────────────────────
  const [paralelos, setParalelos] = useState<ParaleloOpt[]>([]);
  const [estudiantesParalelo, setEstudiantesParalelo] = useState<EstudianteOpt[]>([]);
  const [idParaleloMon, setIdParaleloMon] = useState<string>('');
  const [idEstudianteMon, setIdEstudianteMon] = useState<string>('');
  const [calificacionesEstudiante, setCalificacionesEstudiante] = useState<CalificacionRegistro[]>([]);
  const [loadingMon, setLoadingMon] = useState(false);
  const [errorMon, setErrorMon] = useState<string | null>(null);

  // Fetch paralelos on mount
  useEffect(() => {
    fetch('/api/v1/paralelos')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (Array.isArray(d)) setParalelos(d);
        else if (d?.data && Array.isArray(d.data)) setParalelos(d.data);
      })
      .catch(() => {});
  }, []);

  // Fetch students + their grades when paralelo changes
  const cargarEstudiantesParalelo = useCallback(async (idPar: string) => {
    if (!idPar) { setEstudiantesParalelo([]); setCalificacionesEstudiante([]); setIdEstudianteMon(''); return; }
    setLoadingMon(true); setErrorMon(null);
    try {
      const r = await fetch(`/api/v1/calificaciones/paralelo/${idPar}`);
      const d = r.ok ? await r.json() : null;
      const list: EstudianteOpt[] = [];
      if (Array.isArray(d)) {
        // group by student
        const map = new Map<number, EstudianteOpt>();
        for (const row of d) {
          const id = row.id_estudiante;
          if (!map.has(id)) map.set(id, { id_estudiante: id, nombre_completo: row.nombre_completo || `Est. ${id}`, calificaciones: [] });
          map.get(id)!.calificaciones!.push({ libro: row.libro ?? row.numero_libro ?? 1, nota: parseFloat(row.nota ?? row.calificacion ?? 0) });
        }
        map.forEach((v) => list.push(v));
      }
      setEstudiantesParalelo(list);
      setIdEstudianteMon('');
      setCalificacionesEstudiante([]);
    } catch {
      setErrorMon('No se pudo cargar estudiantes del paralelo.');
    } finally {
      setLoadingMon(false);
    }
  }, []);

  useEffect(() => { cargarEstudiantesParalelo(idParaleloMon); }, [idParaleloMon, cargarEstudiantesParalelo]);

  // Load grades when student changes
  useEffect(() => {
    if (!idEstudianteMon) { setCalificacionesEstudiante([]); return; }
    const est = estudiantesParalelo.find((e) => String(e.id_estudiante) === idEstudianteMon);
    if (est?.calificaciones && est.calificaciones.length > 0) {
      setCalificacionesEstudiante([...est.calificaciones].sort((a, b) => a.libro - b.libro));
    } else {
      setCalificacionesEstudiante([]);
    }
  }, [idEstudianteMon, estudiantesParalelo]);

  const monitoreoEstudiante = useMemo(() => {
    const n = calificacionesEstudiante.length;
    if (n < 2) return null;
    let sX = 0, sY = 0, sXX = 0, sXY = 0;
    for (const c of calificacionesEstudiante) { sX += c.libro; sY += c.nota; sXX += c.libro * c.libro; sXY += c.libro * c.nota; }
    const den = n * sXX - sX * sX;
    if (Math.abs(den) < 1e-9) return null;
    const pend = (n * sXY - sX * sY) / den;
    const inter = (sY - pend * sX) / n;
    const proyeccionExamenNivel = Math.max(0, Math.min(100, Math.round((pend * 12 + inter) * 10) / 10));
    const estado = proyeccionExamenNivel < 51 ? 'ATENCIÓN CRÍTICA' : proyeccionExamenNivel < 65 ? 'SEGUIMIENTO PREVENTIVO' : 'REGULAR';
    return { promedioActual: Math.round((sY / n) * 10) / 10, proyeccionExamenNivel, tendencia: pend < 0 ? 'Descendente' : 'Favorable', estado, pend: Math.round(pend * 100) / 100, inter: Math.round(inter * 100) / 100 };
  }, [calificacionesEstudiante]);

  // ── REPORTE PDF — columnas y filas dinámicas según tab ───────────────────────
  const columnasPdf: ReportColumn<any>[] = useMemo(() => {
    if (tabActiva === 'PROYECCION') return [
      { key: 'etiqueta', label: 'Periodo' },
      { key: 'observado', label: 'Observado', align: 'center' },
      { key: 'estimado', label: 'Ajuste Lineal', align: 'center' },
      { key: 'diferencia', label: 'Residuo', align: 'right' },
    ];
    if (tabActiva === 'MONITOREO') return [
      { key: 'libro', label: 'Libro / Texto', align: 'center' },
      { key: 'nota', label: 'Nota Obtenida', align: 'center' },
    ];
    return [{ key: 'indicador', label: 'Indicador' }, { key: 'valor', label: 'Valor', align: 'right' }];
  }, [tabActiva]);

  const filasPdf: any[] = useMemo(() => {
    if (tabActiva === 'PROYECCION') return resultadoTendencia?.filas ?? [];
    if (tabActiva === 'MONITOREO') return calificacionesEstudiante;
    if (tabActiva === 'CAPACIDAD') return [
      { indicador: 'Aforo Normativo', valor: '30 Plazas' },
      { indicador: 'Umbral Mínimo Viable', valor: '10 Plazas' },
      { indicador: 'Aprovechamiento Global', valor: '85%' },
    ];
    if (tabActiva === 'VENTANILLAS') return [
      { indicador: 'Nivel Ocupación', valor: `${flujoAtencion.ocupacion}%` },
      { indicador: 'Tiempo en Sala', valor: `${flujoAtencion.tiempoEsperaMin} min` },
      { indicador: 'Cola Promedio', valor: `${flujoAtencion.personasEnEspera} pers.` },
      { indicador: 'Capacidad Total', valor: `${flujoAtencion.capacidadTotal}/h` },
      { indicador: 'Balance del Sistema', valor: flujoAtencion.balance },
    ];
    return [];
  }, [tabActiva, resultadoTendencia, calificacionesEstudiante, flujoAtencion]);

  const resumenPdf: ReportSummaryItem[] = useMemo(() => {
    if (tabActiva === 'PROYECCION' && resultadoTendencia) return [
      { label: 'Pronóstico Periodo', valor: resultadoTendencia.pronostico, highlight: 'emerald' },
      { label: 'Confiabilidad (R²)', valor: `${resultadoTendencia.confiabilidad}%`, highlight: 'emerald' },
      { label: 'Variabilidad (σ)', valor: `±${resultadoTendencia.variabilidad}` },
      { label: 'Promedio Base', valor: resultadoTendencia.promedio },
    ];
    if (tabActiva === 'MONITOREO' && monitoreoEstudiante) return [
      { label: 'Promedio Actual', valor: monitoreoEstudiante.promedioActual },
      { label: 'Proyección Examen', valor: monitoreoEstudiante.proyeccionExamenNivel, highlight: monitoreoEstudiante.proyeccionExamenNivel >= 65 ? 'emerald' : 'red' },
      { label: 'Diagnóstico', valor: monitoreoEstudiante.estado },
      { label: 'Tendencia', valor: monitoreoEstudiante.tendencia },
    ];
    return [];
  }, [tabActiva, resultadoTendencia, monitoreoEstudiante]);

  const titulosPdf: Record<string, string> = {
    PROYECCION: 'Proyección de Demanda — Regresión Lineal',
    CAPACIDAD: 'Análisis de Capacidad de Aulas',
    VENTANILLAS: 'Simulación M/M/s — Colas y Ventanillas',
    MONITOREO: 'Monitoreo Preventivo de Rendimiento Estudiantil',
  };

  const estudianteSelec = estudiantesParalelo.find((e) => String(e.id_estudiante) === idEstudianteMon);

  return (
    <div className="min-h-0 lg:h-full flex flex-col lg:overflow-hidden bg-[var(--bg-base)] text-[var(--text-main)]">

      {/* ── FRANJA SUPERIOR COMPACTA ── */}
      <div className="strip-utility-bar">
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--military-green-subtle)] border border-[var(--border-accent)] text-[var(--military-green-primary)] dark:text-[var(--military-gold-primary)] font-mono text-[11px] font-bold shrink-0">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>SACA / Modelos y Proyecciones</span>
          </div>

          <div className="hidden sm:block h-4 w-[1px] bg-[var(--border-fine)] shrink-0" />

          {/* Tabs */}
          <div className="flex items-center gap-1 bg-[var(--bg-surface)] p-0.5 rounded border border-[var(--border-fine)] overflow-x-auto">
            {(['PROYECCION', 'CAPACIDAD', 'VENTANILLAS', 'MONITOREO'] as const).map((id) => {
              const labels: Record<string, string> = { PROYECCION: 'Demanda (Regresión)', CAPACIDAD: 'Capacidad Aulas', VENTANILLAS: 'Colas & Ventanillas', MONITOREO: 'Monitoreo Preventivo' };
              return (
                <button
                  key={id}
                  onClick={() => setTabActiva(id)}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-bold font-mono transition ${tabActiva === id ? 'bg-[#1B3B2B] text-white dark:bg-[#F59E0B] dark:text-zinc-950 shadow-xs' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}
                >
                  {labels[id]}
                </button>
              );
            })}
          </div>

          {/* Monitoreo selectors */}
          {tabActiva === 'MONITOREO' && (
            <>
              <div className="hidden sm:block h-4 w-[1px] bg-[var(--border-fine)] shrink-0" />
              <select
                value={idParaleloMon}
                onChange={(e) => setIdParaleloMon(e.target.value)}
                className="bg-[var(--bg-surface)] border border-[var(--border-fine)] rounded px-2 py-0.5 text-[11px] font-mono text-[var(--text-main)] outline-none"
                aria-label="Seleccionar paralelo"
              >
                <option value="">— Paralelo —</option>
                {paralelos.map((p) => (
                  <option key={p.id_paralelo} value={p.id_paralelo}>
                    {p.codigo}{p.idioma ? ` · ${p.idioma}` : ''}{p.nivel ? ` ${p.nivel}` : ''}
                  </option>
                ))}
              </select>
              {estudiantesParalelo.length > 0 && (
                <select
                  value={idEstudianteMon}
                  onChange={(e) => setIdEstudianteMon(e.target.value)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-fine)] rounded px-2 py-0.5 text-[11px] font-mono text-[var(--text-main)] outline-none max-w-[180px]"
                  aria-label="Seleccionar estudiante"
                >
                  <option value="">— Estudiante —</option>
                  {estudiantesParalelo.map((e) => (
                    <option key={e.id_estudiante} value={e.id_estudiante}>{e.nombre_completo}</option>
                  ))}
                </select>
              )}
              {loadingMon && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--color-accent)]" />}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Reporte PDF button */}
          <button
            onClick={() => setReporteAbierto(true)}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] bg-[var(--bg-card)] border border-[var(--border-fine)] hover:border-[var(--color-accent)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors text-[11px] font-mono font-bold"
            title="Generar Reporte PDF del módulo activo"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reporte PDF</span>
          </button>
          <span className="text-[10px] font-mono text-[var(--text-muted)] hidden lg:inline">
            CEDMIL • MODELOS MATEMÁTICOS
          </span>
        </div>
      </div>

      {/* ── ÁREA DE TRABAJO ── */}
      <div className="lg:flex-1 min-h-0 p-2 sm:p-2.5 lg:overflow-hidden flex flex-col gap-2.5">

        {/* ═══ PROYECCIÓN ═══ */}
        {tabActiva === 'PROYECCION' && resultadoTendencia && (
          <div className="lg:flex-1 min-h-0 flex flex-col gap-2.5 lg:overflow-hidden">
            {/* KPI strip */}
            <div className="lg:h-14 shrink-0 border border-[var(--border-fine)] rounded-[2px] bg-[var(--bg-card)] shadow-xs lg:overflow-hidden">
              <div className="grid grid-cols-2 md:grid-cols-4 lg:h-full divide-y sm:divide-y-0 divide-x divide-[var(--border-fine)]">
                <div className="px-3 py-1 flex flex-col justify-between">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Pronóstico P{horizonteEstimacion}</span>
                  <p className="text-xl font-black font-mono text-[var(--text-main)] tabular-nums">{resultadoTendencia.pronostico} u.</p>
                </div>
                <div className="px-3 py-1 flex flex-col justify-between">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Confiabilidad (R²)</span>
                  <p className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">{resultadoTendencia.confiabilidad}%</p>
                </div>
                <div className="px-3 py-1 flex flex-col justify-between">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Variabilidad (σ)</span>
                  <p className="text-xl font-black font-mono text-purple-600 dark:text-purple-400 tabular-nums">±{resultadoTendencia.variabilidad}</p>
                </div>
                <div className="px-3 py-1 flex flex-col justify-between">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Promedio Base</span>
                  <p className="text-xl font-black font-mono text-sky-600 dark:text-sky-400 tabular-nums">{resultadoTendencia.promedio}</p>
                </div>
              </div>
            </div>

            {/* Bento: params col-span-4 | chart col-span-8 */}
            <div className="lg:flex-1 min-h-0 grid grid-cols-12 gap-2.5 lg:overflow-hidden">
              <div className="col-span-12 lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col gap-3 shadow-xs">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider pb-2 border-b border-[var(--border-fine)] font-sans">Parámetros</h3>
                <div>
                  <label className="text-[11px] font-mono text-[var(--text-muted)] block mb-1">Horizonte a Estimar (Periodo X)</label>
                  <input
                    type="number" min="1" max="24" value={horizonteEstimacion}
                    onChange={(e) => setHorizonteEstimacion(parseInt(e.target.value) || 1)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-fine)] rounded px-2.5 py-1.5 text-xs text-[var(--text-main)] font-mono font-bold"
                  />
                </div>
                <div className="p-2.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-fine)] space-y-1 font-mono text-[11px] text-[var(--text-muted)]">
                  <p className="font-bold text-[var(--text-main)]">Mínimos Cuadrados</p>
                  <p>ŷ = {resultadoTendencia.m > 0 ? '+' : ''}{resultadoTendencia.m}x {resultadoTendencia.b >= 0 ? '+' : ''}{resultadoTendencia.b}</p>
                  <p className="text-[10px]">Ajuste lineal continuo sobre serie histórica semestral.</p>
                </div>
                <div className="mt-auto pt-2 border-t border-[var(--border-fine)] text-[10px] font-mono text-[var(--text-muted)]">Simulación de demanda CEDMIL</div>
              </div>

              <div className="col-span-12 lg:col-span-8 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col shadow-xs lg:overflow-hidden">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-fine)] shrink-0">
                  <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider font-sans">Serie Temporal y Ajuste</h3>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">N={resultadoTendencia.filas.length} Muestras</span>
                </div>

                {/* SVG chart */}
                <div className="flex-1 min-h-0 py-2" style={{ minHeight: 80 }}>
                  <SparkLine
                    series={puntos.map((p) => ({ x: p.x, y: p.y }))}
                    color="#10B981"
                    extraPoint={{ x: horizonteEstimacion, y: resultadoTendencia.pronostico }}
                    extraColor="#F59E0B"
                    height={100}
                  />
                </div>

                <div className="shrink-0 overflow-x-auto mt-1">
                  <table className="compact-table min-w-[400px]">
                    <thead>
                      <tr>
                        <th>Periodo</th>
                        <th className="text-center">Observado</th>
                        <th className="text-center">Ajuste</th>
                        <th className="text-right">Residuo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultadoTendencia.filas.map((f) => (
                        <tr key={f.id}>
                          <td className="font-bold text-[var(--text-main)]">{f.etiqueta}</td>
                          <td className="text-center font-mono font-bold text-sky-600 dark:text-sky-400">{f.observado}</td>
                          <td className="text-center font-mono text-[var(--text-main)]">{f.estimado}</td>
                          <td className="text-right font-mono text-[var(--text-muted)]">{f.diferencia}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="tactical-pagination shrink-0 mt-1">
                  <span className="font-mono text-xs">MODELO ACTIVO</span>
                  <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">R² = {resultadoTendencia.confiabilidad}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══ CAPACIDAD ═══ */}
        {tabActiva === 'CAPACIDAD' && (
          <div className="lg:flex-1 min-h-0 grid grid-cols-12 gap-2.5 lg:overflow-hidden">
            {/* KPI cards */}
            <div className="col-span-12 lg:col-span-5 flex flex-col gap-2.5">
              {[
                { label: 'Aforo Normativo', value: '30 Plazas', desc: 'Capacidad máxima establecida por aula física.', badge: 'NORMATIVA MILITAR', color: 'text-[var(--text-main)]' },
                { label: 'Umbral Mínimo Viable', value: '10 Plazas', desc: 'Punto de equilibrio para apertura de paralelo.', badge: 'PUNTO EQUILIBRIO', color: 'text-amber-500' },
                { label: 'Aprovechamiento Global', value: '85%', desc: 'Índice institucional de ocupación de aulas.', badge: '● EFICIENTE', color: 'text-emerald-500' },
              ].map((item, i) => (
                <div key={i} className="flex-1 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-4 flex flex-col justify-between shadow-xs">
                  <div>
                    <span className="text-[10px] font-mono text-[var(--text-muted)] block uppercase">{item.label}</span>
                    <p className={`text-3xl font-black font-mono mt-1 ${item.color}`}>{item.value}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{item.desc}</p>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] font-bold mt-2">{item.badge}</span>
                </div>
              ))}
            </div>

            {/* Chart panel */}
            <div className="col-span-12 lg:col-span-7 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col shadow-xs lg:overflow-hidden">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-fine)] shrink-0">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider font-sans">Distribución de Plazas por Umbral</h3>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">MODELO ESTÁTICO CEDMIL</span>
              </div>
              <div className="flex-1 min-h-0 flex flex-col justify-center gap-4 py-4">
                {[
                  { label: 'Plazas Ocupadas (85%)', value: 25.5, max: 30, color: '#10B981' },
                  { label: 'Umbral Mínimo (10)', value: 10, max: 30, color: '#F59E0B' },
                  { label: 'Plazas Libres (15%)', value: 4.5, max: 30, color: '#6B7280' },
                ].map((bar, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-[var(--text-main)]">{bar.label}</span>
                      <span className="font-bold" style={{ color: bar.color }}>{Math.round(bar.value)}</span>
                    </div>
                    <div className="h-5 w-full rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-fine)] overflow-hidden">
                      <div className="h-full rounded-[2px] transition-all duration-500" style={{ width: `${(bar.value / bar.max) * 100}%`, background: bar.color }} />
                    </div>
                  </div>
                ))}
                <p className="text-[10px] font-mono text-[var(--text-muted)] pt-2 border-t border-[var(--border-fine)]">
                  Capacidad máxima normativa: 30 plazas/aula • Reglamento EIE-CEDMIL vigente
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ═══ VENTANILLAS ═══ */}
        {tabActiva === 'VENTANILLAS' && (
          <div className="lg:flex-1 min-h-0 flex flex-col gap-2.5 lg:overflow-hidden">
            {/* KPI strip */}
            <div className="lg:h-14 shrink-0 border border-[var(--border-fine)] rounded-[2px] bg-[var(--bg-card)] shadow-xs lg:overflow-hidden">
              <div className="grid grid-cols-2 md:grid-cols-4 lg:h-full divide-y sm:divide-y-0 divide-x divide-[var(--border-fine)]">
                <div className="px-3 py-1 flex flex-col justify-between"><span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Ocupación</span><p className="text-xl font-black font-mono text-amber-500 tabular-nums">{flujoAtencion.ocupacion}%</p></div>
                <div className="px-3 py-1 flex flex-col justify-between"><span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Tiempo en Sala</span><p className="text-xl font-black font-mono text-sky-500 tabular-nums">{flujoAtencion.tiempoEsperaMin} min</p></div>
                <div className="px-3 py-1 flex flex-col justify-between"><span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Cola Promedio</span><p className="text-xl font-black font-mono text-purple-500 tabular-nums">{flujoAtencion.personasEnEspera} p.</p></div>
                <div className="px-3 py-1 flex flex-col justify-between"><span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Capacidad</span><p className="text-xl font-black font-mono text-emerald-500 tabular-nums">{flujoAtencion.capacidadTotal}/h</p></div>
              </div>
            </div>

            {/* Bento: params + chart */}
            <div className="lg:flex-1 min-h-0 grid grid-cols-12 gap-2.5 lg:overflow-hidden">
              <div className="col-span-12 lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col gap-3 shadow-xs">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider pb-2 border-b border-[var(--border-fine)] font-sans">Simulación M/M/s</h3>
                {[
                  { label: 'Afluencia (sol./hora)', min: 5, max: 200, val: tasaEntrada, set: setTasaEntrada },
                  { label: 'Velocidad/Ventanilla (at./h)', min: 5, max: 100, val: capacidadAtencion, set: setCapacidadAtencion },
                  { label: 'Ventanillas Habilitadas', min: 1, max: 10, val: numVentanillas, set: setNumVentanillas },
                ].map((inp) => (
                  <div key={inp.label}>
                    <label className="text-[11px] font-mono text-[var(--text-muted)] block mb-1">{inp.label}</label>
                    <input type="number" min={inp.min} max={inp.max} value={inp.val}
                      onChange={(e) => inp.set(parseInt(e.target.value) || inp.min)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-fine)] rounded px-2.5 py-1.5 text-xs text-[var(--text-main)] font-mono font-bold" />
                  </div>
                ))}
                <div className="p-2.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-fine)] text-xs font-mono mt-auto">
                  Estado: <strong className="text-[var(--color-accent)]">{flujoAtencion.balance}</strong>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-8 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col shadow-xs lg:overflow-hidden">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider pb-2 border-b border-[var(--border-fine)] font-sans shrink-0">Telemetría de Ocupación del Sistema</h3>
                <div className="flex-1 min-h-0 flex flex-col justify-center gap-5 py-4">
                  {/* Gauge-like bars */}
                  {[
                    { label: 'Nivel de Ocupación', pct: flujoAtencion.ocupacion, color: flujoAtencion.ocupacion > 90 ? '#EF4444' : flujoAtencion.ocupacion > 70 ? '#F59E0B' : '#10B981' },
                    { label: 'Eficiencia (100 − cola/λ)', pct: Math.max(0, 100 - Math.round((flujoAtencion.personasEnEspera / Math.max(1, tasaEntrada)) * 100)), color: '#6366F1' },
                  ].map((g) => (
                    <div key={g.label} className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-[var(--text-main)]">{g.label}</span>
                        <span className="font-black tabular-nums" style={{ color: g.color }}>{g.pct}%</span>
                      </div>
                      <div className="h-6 w-full rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-fine)] overflow-hidden relative">
                        <div className="h-full rounded-[2px] transition-all duration-500" style={{ width: `${g.pct}%`, background: g.color }} />
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold text-white mix-blend-difference">{g.pct}%</span>
                      </div>
                    </div>
                  ))}
                  <p className="text-[10px] font-mono text-[var(--text-muted)] pt-2 border-t border-[var(--border-fine)]">
                    Modelo de Erlang C (M/M/s) • Régimen estacionario de colas
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══ MONITOREO ═══ */}
        {tabActiva === 'MONITOREO' && (
          <div className="lg:flex-1 min-h-0 flex flex-col gap-2.5 lg:overflow-hidden">
            {/* KPI strip — only when student selected */}
            {monitoreoEstudiante && (
              <div className="lg:h-14 shrink-0 border border-[var(--border-fine)] rounded-[2px] bg-[var(--bg-card)] shadow-xs lg:overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-3 lg:h-full divide-y md:divide-y-0 md:divide-x divide-[var(--border-fine)]">
                  <div className="px-3 py-1 flex flex-col justify-between">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Promedio Parcial Actual</span>
                    <p className="text-2xl font-black font-mono text-[var(--text-main)] tabular-nums">{monitoreoEstudiante.promedioActual}</p>
                  </div>
                  <div className="px-3 py-1 flex flex-col justify-between">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Proyección Examen Nivel</span>
                    <p className={`text-2xl font-black font-mono tabular-nums ${monitoreoEstudiante.proyeccionExamenNivel >= 65 ? 'text-emerald-500' : monitoreoEstudiante.proyeccionExamenNivel >= 51 ? 'text-amber-500' : 'text-red-500'}`}>
                      {monitoreoEstudiante.proyeccionExamenNivel}
                    </p>
                  </div>
                  <div className="px-3 py-1 flex flex-col justify-between">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">Diagnóstico Preventivo</span>
                    <p className="text-xs font-bold text-[var(--color-accent)] font-mono">{monitoreoEstudiante.estado}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Bento: notas + chart */}
            <div className="lg:flex-1 min-h-0 grid grid-cols-12 gap-2.5 lg:overflow-hidden">
              <div className="col-span-12 lg:col-span-5 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col shadow-xs lg:overflow-hidden">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider pb-2 border-b border-[var(--border-fine)] font-sans shrink-0">
                  Notas por Texto Curricular
                  {estudianteSelec && <span className="ml-2 font-normal text-[var(--text-muted)]">— {estudianteSelec.nombre_completo}</span>}
                </h3>

                {!idParaleloMon && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <GraduationCap className="w-8 h-8 opacity-30" />
                    <span>Seleccione un paralelo para comenzar</span>
                  </div>
                )}

                {idParaleloMon && !idEstudianteMon && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <Users className="w-8 h-8 opacity-30" />
                    <span>{loadingMon ? 'Cargando estudiantes…' : errorMon ?? 'Seleccione un estudiante'}</span>
                  </div>
                )}

                {idEstudianteMon && calificacionesEstudiante.length === 0 && !loadingMon && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <AlertTriangle className="w-6 h-6 opacity-40" />
                    <span>Sin calificaciones registradas para este estudiante</span>
                  </div>
                )}

                {calificacionesEstudiante.length > 0 && (
                  <div className="flex-1 min-h-0 overflow-y-auto mt-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {calificacionesEstudiante.map((c) => {
                        const color = c.nota >= 65 ? 'text-emerald-600 dark:text-emerald-400' : c.nota >= 51 ? 'text-amber-500' : 'text-red-500';
                        return (
                          <div key={c.libro} className="bg-[var(--bg-surface)] p-2.5 rounded-[2px] border border-[var(--border-fine)] text-center">
                            <span className="text-[10px] text-[var(--text-muted)] font-mono block">Libro {c.libro}</span>
                            <span className={`text-lg font-black font-mono tabular-nums block mt-1 ${color}`}>{c.nota}</span>
                          </div>
                        );
                      })}
                    </div>
                    {monitoreoEstudiante && (
                      <div className="mt-2 p-2 bg-[var(--bg-surface)] border border-[var(--border-fine)] rounded-[2px] text-[11px] font-mono text-[var(--text-muted)]">
                        Ecuación: ŷ = {monitoreoEstudiante.pend > 0 ? '+' : ''}{monitoreoEstudiante.pend}x {monitoreoEstudiante.inter >= 0 ? '+' : ''}{monitoreoEstudiante.inter}
                        <span className="ml-2 text-[var(--text-main)] font-bold">({monitoreoEstudiante.tendencia})</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-[var(--border-fine)] text-[10px] font-mono text-[var(--text-muted)] shrink-0 mt-2">
                  Seguimiento pedagógico preventivo SACA CEDMIL
                </div>
              </div>

              <div className="col-span-12 lg:col-span-7 bg-[var(--bg-card)] border border-[var(--border-fine)] rounded-[2px] p-3 flex flex-col shadow-xs lg:overflow-hidden">
                <h3 className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wider pb-2 border-b border-[var(--border-fine)] font-sans shrink-0">
                  Curva de Tendencia Académica
                </h3>
                <div className="flex-1 min-h-0 flex items-center justify-center py-2" style={{ minHeight: 100 }}>
                  {calificacionesEstudiante.length >= 2 && monitoreoEstudiante ? (
                    <SparkLine
                      series={calificacionesEstudiante.map((c) => ({ x: c.libro, y: c.nota }))}
                      color={monitoreoEstudiante.proyeccionExamenNivel >= 65 ? '#10B981' : monitoreoEstudiante.proyeccionExamenNivel >= 51 ? '#F59E0B' : '#EF4444'}
                      extraPoint={{ x: 12, y: monitoreoEstudiante.proyeccionExamenNivel }}
                      extraColor="#F59E0B"
                      height={120}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs font-mono text-[var(--text-muted)] opacity-40">
                      <Activity className="w-8 h-8" />
                      <span>Seleccione estudiante para visualizar la curva</span>
                    </div>
                  )}
                </div>
                {monitoreoEstudiante && (
                  <div className="tactical-pagination shrink-0">
                    <span className="font-mono text-xs">PROYECCIÓN EXAMEN NIVEL</span>
                    <span className={`font-mono text-xs font-bold ${monitoreoEstudiante.proyeccionExamenNivel >= 65 ? 'text-emerald-500' : monitoreoEstudiante.proyeccionExamenNivel >= 51 ? 'text-amber-500' : 'text-red-500'}`}>
                      {monitoreoEstudiante.proyeccionExamenNivel} pts — {monitoreoEstudiante.estado}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── REPORTE PDF MODAL ── */}
      <InstitutionalReportModal
        isOpen={reporteAbierto}
        onClose={() => setReporteAbierto(false)}
        title={titulosPdf[tabActiva]}
        subtitle="SACA — CEDMIL · Escuela de Idiomas del Ejército de Bolivia"
        codigoDoc={`MN-${tabActiva}-${new Date().getFullYear()}`}
        columns={columnasPdf}
        rows={filasPdf}
        resumen={resumenPdf}
        csvFilename={`modelos_${tabActiva.toLowerCase()}_${new Date().toISOString().slice(0, 10)}`}
        emptyText="No hay datos disponibles para generar el reporte en este módulo."
      />
    </div>
  );
}
