/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ExternalLink,
  Landmark,
  Sparkles,
  Utensils,
  Compass,
  Building2,
  ChevronDown,
  Search,
  ArrowLeft,
  Map as MapIcon,
} from 'lucide-react';
import {
  INDIA_REGIONS,
  INDIA_MAP_LABEL,
  IndiaRegion,
  buildGoogleMapsSearchUrl,
} from './constants';
import {
  WORLD_COUNTRIES,
  WORLD_BASE_VIEWBOX,
  WORLD_SPHERE_PATH,
  WORLD_GRATICULE_PATH,
  COUNTRY_VIEWBOX,
  WorldCountryItem,
  buildCountryScene,
} from './data/worldMap';
import { cn } from './utils';

type MapScope =
  | { type: 'world' }
  | { type: 'india' }
  | { type: 'country'; countryId: string };

const INDIA_BASE_VIEWBOX = { x: 0, y: 0, width: 612, height: 696 };
const LONG_PRESS_MS = 550;

interface ExplorerTarget {
  id: string;
  name: string;
  subtitle: string;
  capital: string;
  hasCapital: boolean;
  capitalQuery: string;
  locationQuery: string;
  canFocusCountry?: boolean;
  isIndia?: boolean;
}

export default function App() {
  const [mapScope, setMapScope] = useState<MapScope>({ type: 'world' });

  // Separate selection lists for World/Countries vs India States
  const [selectedCountryIds, setSelectedCountryIds] = useState<string[]>([]);
  const [activeCountryId, setActiveCountryId] = useState<string | null>(null);

  const [selectedIndiaIds, setSelectedIndiaIds] = useState<string[]>([]);
  const [activeIndiaId, setActiveIndiaId] = useState<string | null>(null);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pressingId, setPressingId] = useState<string | null>(null);

  // Country selector dropdown state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Zoom & Pan state in SVG viewBox coordinates
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  } | null>(null);

  // Long-press handling refs
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const baseViewBox =
    mapScope.type === 'world'
      ? WORLD_BASE_VIEWBOX
      : mapScope.type === 'india'
        ? INDIA_BASE_VIEWBOX
        : COUNTRY_VIEWBOX;

  const countryScene = useMemo(() => {
    if (mapScope.type !== 'country') return null;
    return buildCountryScene(mapScope.countryId);
  }, [mapScope]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return WORLD_COUNTRIES;
    return WORLD_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setPressingId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!pickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pickerOpen]);

  useEffect(() => {
    if (pickerOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setCountrySearch('');
    }
  }, [pickerOpen]);

  const resetViewport = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredId(null);
    clearLongPress();
  }, [clearLongPress]);

  const switchToWorld = useCallback(() => {
    setMapScope({ type: 'world' });
    setPickerOpen(false);
    resetViewport();
  }, [resetViewport]);

  const switchToCountry = useCallback(
    (countryId: string) => {
      const country = WORLD_COUNTRIES.find((c) => c.id === countryId);
      if (!country) return;

      setPickerOpen(false);
      resetViewport();

      if (country.cca2 === 'IN' || country.ccn3 === '356') {
        setMapScope({ type: 'india' });
        return;
      }

      setMapScope({ type: 'country', countryId: country.id });
      setSelectedCountryIds((prev) =>
        prev.includes(country.id) ? prev : [...prev, country.id]
      );
      setActiveCountryId(country.id);
    },
    [resetViewport]
  );

  const currentSelectedIds =
    mapScope.type === 'india' ? selectedIndiaIds : selectedCountryIds;

  const removeSelection = useCallback(
    (id: string) => {
      if (mapScope.type === 'india') {
        setSelectedIndiaIds((prev) => {
          const next = prev.filter((item) => item !== id);
          setActiveIndiaId((curr) =>
            curr === id ? (next.length > 0 ? next[next.length - 1] : null) : curr
          );
          return next;
        });
      } else {
        setSelectedCountryIds((prev) => {
          const next = prev.filter((item) => item !== id);
          setActiveCountryId((curr) =>
            curr === id ? (next.length > 0 ? next[next.length - 1] : null) : curr
          );
          return next;
        });
      }
    },
    [mapScope.type]
  );

  const startLongPress = useCallback(
    (id: string, onlyIfSelected: boolean) => {
      clearLongPress();
      longPressTriggeredRef.current = false;

      if (onlyIfSelected && !currentSelectedIds.includes(id)) {
        return;
      }

      setPressingId(id);
      longPressTimerRef.current = setTimeout(() => {
        longPressTriggeredRef.current = true;
        removeSelection(id);
        setPressingId(null);
      }, LONG_PRESS_MS);
    },
    [clearLongPress, currentSelectedIds, removeSelection]
  );

  const handleRegionClick = useCallback(
    (id: string) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      if (longPressTriggeredRef.current) {
        longPressTriggeredRef.current = false;
        return;
      }
      if (mapScope.type === 'india') {
        setSelectedIndiaIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        setActiveIndiaId(id);
      } else {
        setSelectedCountryIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        setActiveCountryId(id);
      }
    },
    [mapScope.type]
  );

  const resetAll = useCallback(() => {
    if (mapScope.type === 'india') {
      setSelectedIndiaIds([]);
      setActiveIndiaId(null);
    } else {
      setSelectedCountryIds([]);
      setActiveCountryId(null);
    }
  }, [mapScope.type]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, targetZoom: number) => {
      const viewW = baseViewBox.width / targetZoom;
      const viewH = baseViewBox.height / targetZoom;
      const maxX = baseViewBox.width - viewW;
      const maxY = baseViewBox.height - viewH;
      return {
        x: Math.max(0, Math.min(maxX, nextX)),
        y: Math.max(0, Math.min(maxY, nextY)),
      };
    },
    [baseViewBox.height, baseViewBox.width]
  );

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clampedZoom = Math.max(1, Math.min(6, Number(nextZoom.toFixed(2))));
      const currentW = baseViewBox.width / zoom;
      const currentH = baseViewBox.height / zoom;
      const nextW = baseViewBox.width / clampedZoom;
      const nextH = baseViewBox.height / clampedZoom;

      const centerX = pan.x + currentW / 2;
      const centerY = pan.y + currentH / 2;

      const nextPan = clampPan(centerX - nextW / 2, centerY - nextH / 2, clampedZoom);
      setZoom(clampedZoom);
      setPan(nextPan);
    },
    [baseViewBox.height, baseViewBox.width, clampPan, pan.x, pan.y, zoom]
  );

  const handleSvgPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (zoom <= 1) return;
      isDraggingRef.current = true;
      didDragRef.current = false;
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!isDraggingRef.current || !dragStartRef.current || !svgRef.current) return;
      const dxPx = e.clientX - dragStartRef.current.clientX;
      const dyPx = e.clientY - dragStartRef.current.clientY;

      if (Math.abs(dxPx) > 5 || Math.abs(dyPx) > 5) {
        didDragRef.current = true;
        clearLongPress();
      }

      if (didDragRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        const viewW = baseViewBox.width / zoom;
        const viewH = baseViewBox.height / zoom;
        const dxSvg = (dxPx / rect.width) * viewW;
        const dySvg = (dyPx / rect.height) * viewH;
        const clamped = clampPan(
          dragStartRef.current.panX - dxSvg,
          dragStartRef.current.panY - dySvg,
          zoom
        );
        setPan(clamped);
      }
    },
    [baseViewBox.height, baseViewBox.width, clampPan, clearLongPress, zoom]
  );

  const handleSvgPointerUp = useCallback(() => {
    isDraggingRef.current = false;
    dragStartRef.current = null;
  }, []);

  const currentViewBox = `${pan.x} ${pan.y} ${baseViewBox.width / zoom} ${baseViewBox.height / zoom}`;

  // Derive hovered item label
  const hoveredDisplay = useMemo(() => {
    if (!hoveredId) return null;
    if (mapScope.type === 'india') {
      const r = INDIA_REGIONS.find((x) => x.id === hoveredId);
      return r ? { name: r.name, capital: r.capital } : null;
    }
    const c = WORLD_COUNTRIES.find((x) => x.id === hoveredId);
    return c ? { name: c.name, capital: c.capital } : null;
  }, [hoveredId, mapScope.type]);

  // Derive selected list items in unified format
  const selectedItems: ExplorerTarget[] = useMemo(() => {
    if (mapScope.type === 'india') {
      return selectedIndiaIds
        .map((id) => INDIA_REGIONS.find((r) => r.id === id))
        .filter((r): r is IndiaRegion => Boolean(r))
        .map((r) => ({
          id: r.id,
          name: r.name,
          subtitle: `Capital: ${r.capital}`,
          capital: r.capital,
          hasCapital: true,
          capitalQuery: `${r.capitalSearchQuery}, India`,
          locationQuery: `${r.name}, India`,
          canFocusCountry: false,
        }));
    }

    return selectedCountryIds
      .map((id) => WORLD_COUNTRIES.find((c) => c.id === id))
      .filter((c): c is WorldCountryItem => Boolean(c))
      .map((c) => ({
        id: c.id,
        name: c.name,
        subtitle: c.hasCapital ? `Capital: ${c.capital}` : c.region,
        capital: c.capital,
        hasCapital: c.hasCapital,
        capitalQuery: `${c.capital}, ${c.name}`,
        locationQuery: c.name,
        canFocusCountry:
          mapScope.type === 'world' ||
          (mapScope.type === 'country' && mapScope.countryId !== c.id),
        isIndia: c.cca2 === 'IN' || c.ccn3 === '356',
      }));
  }, [mapScope, selectedCountryIds, selectedIndiaIds]);

  const activeItemId = mapScope.type === 'india' ? activeIndiaId : activeCountryId;
  const resolvedActiveItem: ExplorerTarget | undefined =
    selectedItems.find((item) => item.id === activeItemId) ??
    selectedItems[selectedItems.length - 1];

  const totalCountInView =
    mapScope.type === 'india' ? INDIA_REGIONS.length : WORLD_COUNTRIES.length;

  const currentScopeLabel =
    mapScope.type === 'world'
      ? 'World'
      : mapScope.type === 'india'
        ? 'India (States)'
        : countryScene?.targetCountry.name || 'Country';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Globe className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap">
              Maps
            </h1>
          </div>

          {/* World / Country Switcher + Reset */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={switchToWorld}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600',
                mapScope.type === 'world'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              )}
            >
              <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>World</span>
            </button>

            {/* Searchable Country Picker */}
            <div className="relative" ref={pickerRef}>
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                aria-expanded={pickerOpen}
                aria-haspopup="listbox"
                className={cn(
                  'inline-flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap max-w-[180px] sm:max-w-[230px] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600',
                  mapScope.type !== 'world'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                )}
              >
                <span className="truncate">
                  {mapScope.type === 'world' ? 'Select Country' : currentScopeLabel}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </button>

              {pickerOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="p-2.5 border-b border-slate-200 bg-slate-50">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        placeholder="Search country or capital..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100" role="listbox">
                    <button
                      type="button"
                      onClick={switchToWorld}
                      className={cn(
                        'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors cursor-pointer',
                        mapScope.type === 'world' && 'bg-emerald-50/70'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Globe className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            World Map
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            All {WORLD_COUNTRIES.length} countries &amp; territories
                          </div>
                        </div>
                      </div>
                    </button>

                    {filteredCountries.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        No countries match &ldquo;{countrySearch}&rdquo;
                      </div>
                    ) : (
                      filteredCountries.map((country) => {
                        const isIndia = country.cca2 === 'IN' || country.ccn3 === '356';
                        const isCurrent =
                          (mapScope.type === 'india' && isIndia) ||
                          (mapScope.type === 'country' && mapScope.countryId === country.id);
                        return (
                          <button
                            key={country.id}
                            type="button"
                            onClick={() => switchToCountry(country.id)}
                            className={cn(
                              'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors cursor-pointer',
                              isCurrent && 'bg-emerald-50/70'
                            )}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {country.name}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {country.hasCapital
                                  ? `${country.capital} · ${country.region}`
                                  : country.region}
                              </div>
                            </div>
                            {isIndia && (
                              <span className="text-[11px] font-medium text-emerald-700 shrink-0">
                                36 states
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={resetAll}
              disabled={selectedItems.length === 0}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600',
                selectedItems.length > 0
                  ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 cursor-pointer'
                  : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
              )}
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Interactive Map Stage */}
          <section
            aria-label="Interactive Map"
            className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
          >
            {/* Stage Toolbar */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div className="min-w-0 flex items-center gap-2.5 text-sm">
                {mapScope.type !== 'world' && (
                  <button
                    type="button"
                    onClick={switchToWorld}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>World</span>
                  </button>
                )}
                <div className="min-w-0 flex items-center gap-2 truncate">
                  <span className="font-medium text-slate-900 truncate">
                    {hoveredDisplay
                      ? hoveredDisplay.name
                      : mapScope.type === 'world'
                        ? 'Hover or click any country'
                        : mapScope.type === 'india'
                          ? 'India · Hover or click any state'
                          : `${countryScene?.targetCountry.name ?? 'Country'} · Click to select`}
                  </span>
                  {hoveredDisplay && hoveredDisplay.capital && (
                    <span className="hidden sm:inline text-xs text-slate-500 truncate">
                      · Capital: {hoveredDisplay.capital}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Map zoom controls">
                <button
                  type="button"
                  onClick={() => applyZoom(zoom - 0.5)}
                  disabled={zoom <= 1}
                  aria-label="Zoom out"
                  title="Zoom out"
                  className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-600 w-10 text-center select-none">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(zoom + 0.5)}
                  disabled={zoom >= 6}
                  aria-label="Zoom in"
                  title="Zoom in"
                  className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={resetViewport}
                    aria-label="Reset zoom"
                    title="Reset zoom"
                    className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer ml-1"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* SVG Map Canvas */}
            <div className="p-3 sm:p-5 bg-[#EBF2F7] flex items-center justify-center select-none">
              <svg
                ref={svgRef}
                viewBox={currentViewBox}
                role="img"
                aria-label={
                  mapScope.type === 'world'
                    ? 'Interactive World Map'
                    : mapScope.type === 'india'
                      ? INDIA_MAP_LABEL
                      : `Map of ${countryScene?.targetCountry.name ?? 'Country'}`
                }
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerLeave={() => {
                  handleSvgPointerUp();
                  clearLongPress();
                  setHoveredId(null);
                }}
                className={cn(
                  'w-full h-auto max-h-[640px] touch-manipulation',
                  zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                )}
              >
                {/* World Map Mode */}
                {mapScope.type === 'world' && (
                  <>
                    <path
                      d={WORLD_SPHERE_PATH}
                      fill="#F8FBFE"
                      stroke="#CBD5E1"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={WORLD_GRATICULE_PATH}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth={0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                    {WORLD_COUNTRIES.map((country) => {
                      const isSelected = selectedCountryIds.includes(country.id);
                      const isActive = resolvedActiveItem?.id === country.id;
                      const isHovered = hoveredId === country.id;
                      const isPressing = pressingId === country.id;

                      let fillColor = '#FFFFFF';
                      let strokeColor = '#64748B';

                      if (isPressing) {
                        fillColor = '#FCA5A5';
                        strokeColor = '#DC2626';
                      } else if (isActive) {
                        fillColor = '#047857';
                        strokeColor = '#ECFDF5';
                      } else if (isSelected) {
                        fillColor = isHovered ? '#047857' : '#059669';
                        strokeColor = '#ECFDF5';
                      } else if (isHovered) {
                        fillColor = '#D1FAE5';
                        strokeColor = '#059669';
                      }

                      return (
                        <path
                          key={country.id}
                          d={country.worldPath}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={isHovered || isSelected ? 1.1 : 0.6}
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                          tabIndex={0}
                          role="button"
                          aria-pressed={isSelected}
                          aria-label={`${country.name}${country.hasCapital ? `, Capital: ${country.capital}` : ''}${isSelected ? ' (selected)' : ''}`}
                          onMouseEnter={() => setHoveredId(country.id)}
                          onMouseLeave={() => {
                            setHoveredId((curr) => (curr === country.id ? null : curr));
                            clearLongPress();
                          }}
                          onPointerDown={(e) => {
                            if (e.button !== 0 && e.pointerType === 'mouse') return;
                            startLongPress(country.id, true);
                          }}
                          onPointerUp={clearLongPress}
                          onPointerCancel={clearLongPress}
                          onClick={() => handleRegionClick(country.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (isSelected) {
                                removeSelection(country.id);
                              } else {
                                handleRegionClick(country.id);
                              }
                            }
                          }}
                          className="cursor-pointer transition-colors duration-150 outline-none focus-visible:stroke-slate-900 focus-visible:stroke-2"
                        >
                          <title>
                            {country.hasCapital
                              ? `${country.name} · Capital: ${country.capital}`
                              : country.name}
                          </title>
                        </path>
                      );
                    })}
                  </>
                )}

                {/* India Detailed State-Borders Mode */}
                {mapScope.type === 'india' &&
                  INDIA_REGIONS.map((region) => {
                    const isSelected = selectedIndiaIds.includes(region.id);
                    const isActive = resolvedActiveItem?.id === region.id;
                    const isHovered = hoveredId === region.id;
                    const isPressing = pressingId === region.id;

                    let fillColor = '#FFFFFF';
                    let strokeColor = '#64748B';

                    if (isPressing) {
                      fillColor = '#FCA5A5';
                      strokeColor = '#DC2626';
                    } else if (isActive) {
                      fillColor = '#047857';
                      strokeColor = '#ECFDF5';
                    } else if (isSelected) {
                      fillColor = isHovered ? '#047857' : '#059669';
                      strokeColor = '#ECFDF5';
                    } else if (isHovered) {
                      fillColor = '#D1FAE5';
                      strokeColor = '#059669';
                    }

                    return (
                      <path
                        key={region.id}
                        id={region.id}
                        d={region.path}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={isHovered || isSelected ? 1.15 : 0.75}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                        tabIndex={0}
                        role="button"
                        aria-pressed={isSelected}
                        aria-label={`${region.name}, Capital: ${region.capital}${isSelected ? ' (selected)' : ''}`}
                        onMouseEnter={() => setHoveredId(region.id)}
                        onMouseLeave={() => {
                          setHoveredId((curr) => (curr === region.id ? null : curr));
                          clearLongPress();
                        }}
                        onPointerDown={(e) => {
                          if (e.button !== 0 && e.pointerType === 'mouse') return;
                          startLongPress(region.id, true);
                        }}
                        onPointerUp={clearLongPress}
                        onPointerCancel={clearLongPress}
                        onClick={() => handleRegionClick(region.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (isSelected) {
                              removeSelection(region.id);
                            } else {
                              handleRegionClick(region.id);
                            }
                          }
                        }}
                        className="cursor-pointer transition-colors duration-150 outline-none focus-visible:stroke-slate-900 focus-visible:stroke-2"
                      >
                        <title>{`${region.name} · Capital: ${region.capital}`}</title>
                      </path>
                    );
                  })}

                {/* Single Focused Country Mode (for any country in the world) */}
                {mapScope.type === 'country' && countryScene && (
                  <>
                    <path
                      d={countryScene.graticulePath}
                      fill="none"
                      stroke="#DCE6F0"
                      strokeWidth={0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                    {countryScene.items.map(({ country, path, isTarget }) => {
                      const isSelected = selectedCountryIds.includes(country.id);
                      const isActive = resolvedActiveItem?.id === country.id;
                      const isHovered = hoveredId === country.id;
                      const isPressing = pressingId === country.id;

                      let fillColor = isTarget ? '#FFFFFF' : '#F1F5F9';
                      let strokeColor = isTarget ? '#475569' : '#CBD5E1';

                      if (isPressing) {
                        fillColor = '#FCA5A5';
                        strokeColor = '#DC2626';
                      } else if (isActive) {
                        fillColor = '#047857';
                        strokeColor = '#ECFDF5';
                      } else if (isSelected) {
                        fillColor = isHovered ? '#047857' : '#059669';
                        strokeColor = '#ECFDF5';
                      } else if (isHovered) {
                        fillColor = '#D1FAE5';
                        strokeColor = '#059669';
                      }

                      return (
                        <path
                          key={country.id}
                          d={path}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={
                            isTarget || isHovered || isSelected ? 1.25 : 0.7
                          }
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                          tabIndex={0}
                          role="button"
                          aria-pressed={isSelected}
                          aria-label={`${country.name}${country.hasCapital ? `, Capital: ${country.capital}` : ''}${isSelected ? ' (selected)' : ''}`}
                          onMouseEnter={() => setHoveredId(country.id)}
                          onMouseLeave={() => {
                            setHoveredId((curr) => (curr === country.id ? null : curr));
                            clearLongPress();
                          }}
                          onPointerDown={(e) => {
                            if (e.button !== 0 && e.pointerType === 'mouse') return;
                            startLongPress(country.id, true);
                          }}
                          onPointerUp={clearLongPress}
                          onPointerCancel={clearLongPress}
                          onClick={() => handleRegionClick(country.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (isSelected) {
                                removeSelection(country.id);
                              } else {
                                handleRegionClick(country.id);
                              }
                            }
                          }}
                          className="cursor-pointer transition-colors duration-150 outline-none focus-visible:stroke-slate-900 focus-visible:stroke-2"
                        >
                          <title>
                            {country.hasCapital
                              ? `${country.name} · Capital: ${country.capital}`
                              : country.name}
                          </title>
                        </path>
                      );
                    })}
                  </>
                )}
              </svg>
            </div>

            {/* Clean Footer Legend */}
            <div className="px-4 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {mapScope.type === 'india'
                  ? 'Click any state to select & inspect'
                  : 'Click any country to select & inspect'}
              </span>
              <span>Long press a selected region or name to delete</span>
            </div>
          </section>

          {/* Selected Places & Google Maps Explorer */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
            {/* Active Google Maps Explorer Card */}
            {resolvedActiveItem && (
              <section
                aria-label="Explore in Google Maps"
                className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-emerald-700">
                      Google Maps Explorer
                    </p>
                    <h2 className="text-lg font-semibold text-slate-900 truncate mt-0.5">
                      {resolvedActiveItem.name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 truncate">
                      {resolvedActiveItem.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {resolvedActiveItem.canFocusCountry && (
                      <button
                        type="button"
                        onClick={() => switchToCountry(resolvedActiveItem.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        title={
                          resolvedActiveItem.isIndia
                            ? 'Open India state borders map'
                            : `Focus ${resolvedActiveItem.name} on map`
                        }
                      >
                        <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{resolvedActiveItem.isIndia ? 'States' : 'View Map'}</span>
                      </button>
                    )}

                    <a
                      href={buildGoogleMapsSearchUrl(resolvedActiveItem.locationQuery)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {resolvedActiveItem.hasCapital && (
                    <a
                      href={buildGoogleMapsSearchUrl(resolvedActiveItem.capitalQuery)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Building2
                          className="w-4 h-4 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 truncate">
                            Capital City
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {resolvedActiveItem.capital}
                          </div>
                        </div>
                      </div>
                      <ExternalLink
                        className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  )}

                  <a
                    href={buildGoogleMapsSearchUrl(
                      `famous tourist attractions and special places in ${resolvedActiveItem.locationQuery}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors text-left group',
                      !resolvedActiveItem.hasCapital && 'sm:col-span-2'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          Special Places
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Top attractions
                        </div>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  <a
                    href={buildGoogleMapsSearchUrl(
                      `heritage monuments and historic sites in ${resolvedActiveItem.locationQuery}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Landmark className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          Heritage Sites
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Monuments &amp; landmarks
                        </div>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  <a
                    href={buildGoogleMapsSearchUrl(
                      `famous local food and markets in ${resolvedActiveItem.locationQuery}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Utensils className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          Food &amp; Markets
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Local specialties
                        </div>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  <a
                    href={buildGoogleMapsSearchUrl(
                      `national parks and natural wonders in ${resolvedActiveItem.locationQuery}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sm:col-span-2 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Compass className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          Nature, Parks &amp; Scenic Spots in {resolvedActiveItem.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Redirect to Google Maps
                        </div>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </section>
            )}

            {/* Numbered Selected List */}
            <section
              aria-label="Selected Places"
              className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {mapScope.type === 'india' ? 'Selected States' : 'Selected Countries'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedItems.length === 0
                      ? 'Nothing selected yet'
                      : `${selectedItems.length} of ${totalCountInView} selected · long press to delete`}
                  </p>
                </div>
                {selectedItems.length > 0 && (
                  <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
                    {Math.round((selectedItems.length / totalCountInView) * 100)}%
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                <AnimatePresence initial={false}>
                  {selectedItems.length === 0 ? (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="px-5 py-12 text-center"
                    >
                      <p className="text-sm font-medium text-slate-700">
                        Click on the map to begin
                      </p>
                      <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                        {mapScope.type === 'india'
                          ? 'Click any Indian state to highlight it, see its capital, and explore special places on Google Maps.'
                          : 'Click any country on the world map, or pick a country above, to see its capital and open Google Maps.'}
                      </p>
                    </motion.div>
                  ) : (
                    selectedItems.map((item, index) => {
                      const isPressingRow = pressingId === item.id;
                      const isActiveRow = resolvedActiveItem?.id === item.id;
                      return (
                        <motion.div
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: 12 }}
                          transition={{ duration: 0.16 }}
                          onClick={() => {
                            if (longPressTriggeredRef.current) {
                              longPressTriggeredRef.current = false;
                              return;
                            }
                            if (mapScope.type === 'india') {
                              setActiveIndiaId(item.id);
                            } else {
                              setActiveCountryId(item.id);
                            }
                          }}
                          onMouseEnter={() => setHoveredId(item.id)}
                          onMouseLeave={() => {
                            setHoveredId((curr) => (curr === item.id ? null : curr));
                            clearLongPress();
                          }}
                          onPointerDown={(e) => {
                            if (e.button !== 0 && e.pointerType === 'mouse') return;
                            startLongPress(item.id, false);
                          }}
                          onPointerUp={clearLongPress}
                          onPointerCancel={clearLongPress}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            removeSelection(item.id);
                          }}
                          className={cn(
                            'group flex items-center justify-between gap-3 px-5 py-3.5 transition-colors select-none cursor-pointer',
                            isPressingRow
                              ? 'bg-red-50 text-red-900'
                              : isActiveRow
                                ? 'bg-emerald-50/70 text-slate-900'
                                : 'hover:bg-slate-50 text-slate-900'
                          )}
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <span className="text-sm font-mono tabular-nums font-medium text-emerald-700 w-6 shrink-0 pt-0.5">
                              {index + 1}.
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">
                                {item.name}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={buildGoogleMapsSearchUrl(
                                item.hasCapital ? item.capitalQuery : item.locationQuery
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Open ${item.hasCapital ? item.capital : item.name} in Google Maps`}
                              title={`Open ${item.hasCapital ? item.capital : item.name} in Google Maps`}
                              className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSelection(item.id);
                              }}
                              aria-label={`Remove ${item.name}`}
                              title={`Remove ${item.name}`}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
