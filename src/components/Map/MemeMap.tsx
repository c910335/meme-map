import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { MemeItem } from '../../types/meme';
import { CATEGORIES, getGoogleMapsPlaceUrl, getGoogleMapsDirUrl } from '../../data/memes';
import { calculateDistanceKm, formatDistance } from '../../utils/geo';
import { escapeHtml, formatQuote } from '../../utils/html';

interface MemeMapProps {
  memes: MemeItem[];
  selectedMeme: MemeItem | null;
  selectionSeq?: number;
  onSelectMeme: (meme: MemeItem) => void;
  onOpenModal: (meme: MemeItem) => void;
  tileTheme: 'dark' | 'light' | 'satellite';
  resetViewTrigger?: number;
  userLocation?: [number, number] | null;
}

const TILE_CONFIGS: Record<
  'dark' | 'light' | 'satellite',
  {
    url: string;
    attribution: string;
    maxZoom: number;
    className: string;
  }
> = {
  dark: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> 繁中開放圖資',
    maxZoom: 19,
    className: 'tiles-dark',
  },
  light: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> 繁中開放圖資',
    maxZoom: 19,
    className: 'tiles-light',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      '&copy; <a href="https://www.esri.com" target="_blank" rel="noopener noreferrer">Esri</a> World Imagery 衛星圖資',
    maxZoom: 18,
    className: 'tiles-satellite',
  },
};

const getCategoryIconSvg = (cat: string) => {
  switch (cat) {
    case 'streamer':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19.1"/></svg>`;
    case 'media':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="2.18" ry="2.18"/><line x1="7" x2="7" y1="2" y2="22"/><line x1="17" x2="17" y1="2" y2="22"/><line x1="2" x2="22" y1="12" y2="12"/><line x1="2" x2="7" y1="7" y2="7"/><line x1="2" x2="7" y1="17" y2="17"/><line x1="17" x2="22" y1="17" y2="17"/><line x1="17" x2="22" y1="7" y2="7"/></svg>`;
    case 'politics':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="22" y2="22"/><line x1="6" x2="6" y1="11" y2="18"/><line x1="10" x2="10" y1="11" y2="18"/><line x1="14" x2="14" y1="11" y2="18"/><line x1="18" x2="18" y1="11" y2="18"/><polygon points="12 2 20 7 4 7"/></svg>`;
    case 'society':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`;
    case 'urban':
    default:
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
  }
};

const buildPopupHtml = (meme: MemeItem, userLocation?: [number, number] | null): string => {
  const category = CATEGORIES[meme.category] || CATEGORIES.urban;
  const placeUrl = escapeHtml(getGoogleMapsPlaceUrl(meme));
  const dirUrl = escapeHtml(getGoogleMapsDirUrl(meme));
  const safeId = escapeHtml(meme.id);
  const safeTitle = escapeHtml(meme.title);
  const safeQuote = escapeHtml(formatQuote(meme.quotes[0] || ''));
  const safeDesc = escapeHtml(meme.description);
  const safeLoc = escapeHtml(`${meme.city}${meme.district} · ${meme.locationName}`);
  const safeCatLabel = escapeHtml(category.label);
  const safeYear = escapeHtml(meme.year);

  const distanceBadgeHtml = userLocation
    ? `<span class="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 shadow-sm ml-auto">
         <svg class="w-2.5 h-2.5 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
         ${escapeHtml(formatDistance(calculateDistanceKm(userLocation, meme.coordinates)))}
       </span>`
    : '';

  return `
    <div class="p-3.5 max-w-[min(285px,calc(100vw-36px))] text-slate-100 font-sans">
      <div class="flex items-center gap-2 mb-2 pr-7">
        <span class="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style="background: ${escapeHtml(category.bgColor)}; color: ${escapeHtml(category.textColor)}; border: 1px solid ${escapeHtml(category.borderColor)};">
          ${safeCatLabel}
        </span>
        <span class="text-[11px] font-mono text-slate-400 font-medium">${safeYear} 年</span>
        ${distanceBadgeHtml}
      </div>

      <h3 class="text-sm font-bold text-white leading-tight mb-1 pr-6">
        ${safeTitle}
      </h3>

      <p class="text-[11px] text-amber-300 font-medium italic mb-2 line-clamp-1 border-l-2 border-amber-400/60 pl-1.5 bg-amber-500/10 py-0.5 rounded-r">
        ${safeQuote}
      </p>

      <p class="text-xs text-slate-300 leading-snug line-clamp-2 mb-2.5">
        ${safeDesc}
      </p>

      <div class="text-[11px] text-slate-400 mb-3 flex items-center gap-1">
        <svg class="w-3 h-3 text-cyan-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        <span class="truncate">${safeLoc}</span>
      </div>

      <div class="flex items-center gap-1.5 pt-2 border-t border-slate-700/60">
        <button
          id="popup-btn-detail-${safeId}"
          data-action="open-modal"
          data-meme-id="${safeId}"
          type="button"
          class="flex-1 text-center py-1.5 px-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 active:bg-cyan-500/40 border border-cyan-500/40 text-cyan-300 text-xs font-medium transition-all cursor-pointer active:scale-95"
        >
          迷因百科
        </button>
        <a
          href="${placeUrl}"
          target="_blank"
          rel="noopener noreferrer"
          class="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 !text-slate-200 hover:!text-white text-xs font-medium transition-all flex items-center justify-center gap-1"
          title="在 Google Maps 查看地標位置與街景"
        >
          地標
        </a>
        <a
          href="${dirUrl}"
          target="_blank"
          rel="noopener noreferrer"
          class="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 !text-slate-200 hover:!text-white text-xs font-medium transition-all flex items-center justify-center gap-1"
          title="一鍵以 Google 地圖導航前往"
        >
          導航
        </a>
      </div>
    </div>
  `;
};

const buildMemeIcon = (meme: MemeItem, active: boolean): L.DivIcon => {
  const category = CATEGORIES[meme.category] || CATEGORIES.urban;
  const iconHtml = `
    <div class="meme-marker ${active ? 'active marker-pulse' : ''}" style="width: 36px; height: 36px;">
      <div style="
        background: ${escapeHtml(category.color)};
        box-shadow: 0 0 16px ${escapeHtml(category.color)}88, inset 0 0 8px rgba(0,0,0,0.3);
        border: 2px solid #ffffff;
        width: 36px;
        height: 36px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="transform: rotate(45deg); color: #0f172a; display: flex; align-items: center; justify-content: center;">
          ${getCategoryIconSvg(meme.category)}
        </div>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'custom-meme-icon',
    html: iconHtml,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
};

const setMarkerActiveState = (
  marker: L.Marker | undefined,
  meme: MemeItem | undefined,
  active: boolean
) => {
  if (!marker || !meme) return;
  marker.setZIndexOffset(active ? 1000 : 0);
  marker.setIcon(buildMemeIcon(meme, active));
};

export const MemeMap: React.FC<MemeMapProps> = ({
  memes,
  selectedMeme,
  selectionSeq = 0,
  onSelectMeme,
  onOpenModal,
  tileTheme,
  resetViewTrigger,
  userLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const tileUrlRef = useRef<string | null>(null);
  const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const activeMarkerIdRef = useRef<string | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const pendingPopupCleanupRef = useRef<(() => void) | null>(null);
  const onSelectMemeRef = useRef(onSelectMeme);
  onSelectMemeRef.current = onSelectMeme;
  const onOpenModalRef = useRef(onOpenModal);
  onOpenModalRef.current = onOpenModal;
  const memesRef = useRef(memes);
  memesRef.current = memes;
  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;
  const selectedMemeIdRef = useRef<string | null>(selectedMeme?.id ?? null);
  selectedMemeIdRef.current = selectedMeme?.id ?? null;

  // Single delegated event listener in capture phase for Leaflet popup "迷因百科" buttons
  useEffect(() => {
    const handleDetailClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>('[data-action="open-modal"]');
      if (btn) {
        e.stopPropagation();
        e.preventDefault();
        const memeId = btn.getAttribute('data-meme-id');
        if (memeId) {
          const found = memesRef.current.find((m) => m.id === memeId);
          if (found) {
            onOpenModalRef.current(found);
          }
        }
      }
    };

    document.addEventListener('click', handleDetailClick, true);
    return () => {
      document.removeEventListener('click', handleDetailClick, true);
    };
  }, []);

  // Initialize Map & Cluster Group (TileLayer is managed exclusively by tileTheme effect below)
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const container = mapContainerRef.current as HTMLElement & { _leaflet_id?: number };
    if (container._leaflet_id) {
      delete container._leaflet_id;
    }

    const map = L.map(container, {
      center: [23.85, 120.95],
      zoom: 8,
      minZoom: 7,
      maxZoom: 18,
      zoomControl: false,
    });
    mapInstanceRef.current = map;

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const clusterGroup = new MarkerClusterGroup({
      maxClusterRadius: 42,
      disableClusteringAtZoom: 14,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      clusterLabel: (cluster) => `${cluster.getChildCount()} 處迷因地標叢集`,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const isLarge = count >= 10;
        return L.divIcon({
          html: `<div class="meme-cluster-badge ${isLarge ? 'large' : ''}">${count}</div>`,
          className: 'meme-cluster-icon',
          iconSize: L.point(isLarge ? 46 : 40, isLarge ? 46 : 40),
        });
      },
    });
    map.addLayer(clusterGroup as unknown as L.Layer);
    clusterGroupRef.current = clusterGroup;

    return () => {
      pendingPopupCleanupRef.current?.();
      pendingPopupCleanupRef.current = null;
      clusterGroup.clearLayers();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      tileUrlRef.current = null;
      clusterGroupRef.current = null;
    };
  }, []);

  // Manage Tile Layer: only recreate when tile URL actually changes (dark <-> light reuses OSM tiles)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const config = TILE_CONFIGS[tileTheme];

    if (tileLayerRef.current && tileUrlRef.current === config.url) {
      const layerContainer = tileLayerRef.current.getContainer();
      if (layerContainer) {
        layerContainer.classList.remove('tiles-dark', 'tiles-light', 'tiles-satellite');
        layerContainer.classList.add(config.className);
      }
      return;
    }

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const newTileLayer = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: config.maxZoom,
      className: config.className,
    }).addTo(map);

    tileLayerRef.current = newTileLayer;
    tileUrlRef.current = config.url;
  }, [tileTheme]);

  // Sync Markers ONLY when filtered `memes` set changes (sorting/GPS does not wipe markers or popups)
  useEffect(() => {
    const clusterGroup = clusterGroupRef.current;
    if (!clusterGroup) return;

    clusterGroup.clearLayers();
    markersRef.current.clear();

    const newMarkers: L.Marker[] = [];

    memes.forEach((meme) => {
      const isSelected = selectedMemeIdRef.current === meme.id;

      const marker = L.marker(meme.coordinates, {
        icon: buildMemeIcon(meme, isSelected),
        title: meme.title,
        alt: meme.title,
        zIndexOffset: isSelected ? 1000 : 0,
      });

      marker.bindPopup(buildPopupHtml(meme, userLocationRef.current), {
        closeButton: true,
        autoPan: true,
        maxWidth: 288,
        autoPanPaddingTopLeft: L.point(16, 92),
        autoPanPaddingBottomRight: L.point(16, 24),
      });

      marker.on('click', () => {
        onSelectMemeRef.current(meme);
      });
      marker.on('keypress', (e: L.LeafletKeyboardEvent) => {
        if (e.originalEvent.key === 'Enter' || e.originalEvent.key === ' ') {
          if (e.originalEvent.key === ' ') {
            e.originalEvent.preventDefault();
          }
          onSelectMemeRef.current(meme);
        }
      });

      newMarkers.push(marker);
      markersRef.current.set(meme.id, marker);
    });

    clusterGroup.addLayers(newMarkers);
  }, [memes]);

  // Update Popup distance badges in-place when userLocation changes (without destroying markers/popups)
  useEffect(() => {
    memesRef.current.forEach((meme) => {
      const marker = markersRef.current.get(meme.id);
      if (marker) {
        marker.setPopupContent(buildPopupHtml(meme, userLocation));
      }
    });
  }, [userLocation]);

  // Manage User Location Marker (Pulsing Radar Dot on Map)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (!userLocation) return;

    const userIconHtml = `
      <div class="relative flex items-center justify-center w-8 h-8 pointer-events-auto">
        <span class="absolute w-8 h-8 rounded-full bg-cyan-400/30 animate-ping"></span>
        <span class="absolute w-6 h-6 rounded-full bg-cyan-500/20"></span>
        <span class="relative w-4 h-4 rounded-full bg-cyan-400 border-2 border-white shadow-lg shadow-cyan-500/50"></span>
      </div>
    `;

    const userIcon = L.divIcon({
      className: 'user-location-custom-icon',
      html: userIconHtml,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16],
    });

    const userMarker = L.marker(userLocation, {
      icon: userIcon,
      title: '你的目前位置',
      alt: '你的目前位置',
      zIndexOffset: 1500,
    });

    const userPopupHtml = `
      <div class="p-2.5 text-xs text-slate-100 font-sans text-center">
        <div class="font-bold text-cyan-400 mb-0.5 flex items-center justify-center gap-1">
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
          你的目前位置
        </div>
        <div class="text-[11px] text-slate-400">以此為基準探測全台最近迷因</div>
      </div>
    `;

    userMarker.bindPopup(userPopupHtml, { closeButton: false });
    userMarker.addTo(map);
    userMarkerRef.current = userMarker;

    return () => {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
    };
  }, [userLocation]);

  // Handle selectedMeme highlight, smooth flyTo, and post-moveend popup opening (supports re-selecting same card)
  useEffect(() => {
    const map = mapInstanceRef.current;

    if (activeMarkerIdRef.current && activeMarkerIdRef.current !== selectedMeme?.id) {
      const prevMeme = memesRef.current.find((item) => item.id === activeMarkerIdRef.current);
      setMarkerActiveState(markersRef.current.get(activeMarkerIdRef.current), prevMeme, false);
    }

    pendingPopupCleanupRef.current?.();
    pendingPopupCleanupRef.current = null;

    if (!selectedMeme || !map) {
      activeMarkerIdRef.current = null;
      return;
    }

    activeMarkerIdRef.current = selectedMeme.id;
    const marker = markersRef.current.get(selectedMeme.id);
    setMarkerActiveState(marker, selectedMeme, true);

    const openWhenReady = () => {
      const targetMarker = markersRef.current.get(selectedMeme.id);
      const clusterGroup = clusterGroupRef.current;
      if (!targetMarker || activeMarkerIdRef.current !== selectedMeme.id) {
        pendingPopupCleanupRef.current?.();
        pendingPopupCleanupRef.current = null;
        return;
      }

      // Ignore intermediate moveend events (e.g. from window resize or cancelled prior flyTo)
      const distToTarget = map.getCenter().distanceTo(L.latLng(selectedMeme.coordinates));
      if (distToTarget > 500 || map.getZoom() < 14) {
        return;
      }

      pendingPopupCleanupRef.current?.();
      pendingPopupCleanupRef.current = null;

      const tryOpen = () => {
        if (activeMarkerIdRef.current !== selectedMeme.id) return;
        if (map.hasLayer(targetMarker) && !targetMarker.isPopupOpen()) {
          targetMarker.openPopup();
        }
      };

      if (map.hasLayer(targetMarker)) {
        tryOpen();
        return;
      }

      if (!clusterGroup) return;

      // MarkerClusterGroup may still be finishing its zoom/uncluster animation when flyTo fires moveend
      const clusterEvents = clusterGroup as unknown as L.Evented;
      let fallbackTimer: number | null = null;
      const finishOpen = () => {
        if (fallbackTimer !== null) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        clusterEvents.off('animationend', finishOpen);
        pendingPopupCleanupRef.current = null;
        if (activeMarkerIdRef.current !== selectedMeme.id) return;
        if (map.hasLayer(targetMarker)) {
          tryOpen();
        } else {
          clusterGroup.zoomToShowLayer(
            targetMarker as unknown as Parameters<MarkerClusterGroup['zoomToShowLayer']>[0],
            tryOpen
          );
        }
      };

      clusterEvents.once('animationend', finishOpen);
      fallbackTimer = window.setTimeout(finishOpen, 350);

      pendingPopupCleanupRef.current = () => {
        clusterEvents.off('animationend', finishOpen);
        if (fallbackTimer !== null) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
      };
    };

    const currentCenter = map.getCenter();
    const distMeters = currentCenter.distanceTo(L.latLng(selectedMeme.coordinates));
    const alreadyFocused = map.getZoom() >= 15 && distMeters < 30;

    if (alreadyFocused) {
      openWhenReady();
    } else {
      const cancelPending = () => {
        pendingPopupCleanupRef.current?.();
        pendingPopupCleanupRef.current = null;
      };
      map.stop();
      map.closePopup();
      map.on('moveend', openWhenReady);
      map.once('dragstart', cancelPending);
      pendingPopupCleanupRef.current = () => {
        map.off('moveend', openWhenReady);
        map.off('dragstart', cancelPending);
      };
      map.flyTo(selectedMeme.coordinates, 15, {
        duration: 1.0,
        easeLinearity: 0.25,
      });
    }
  }, [selectedMeme, selectionSeq]);

  // Handle Reset View (Full Taiwan Island overview)
  useEffect(() => {
    if (!resetViewTrigger || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    pendingPopupCleanupRef.current?.();
    pendingPopupCleanupRef.current = null;
    if (activeMarkerIdRef.current) {
      const prevMeme = memesRef.current.find((item) => item.id === activeMarkerIdRef.current);
      setMarkerActiveState(markersRef.current.get(activeMarkerIdRef.current), prevMeme, false);
      activeMarkerIdRef.current = null;
    }
    map.closePopup();
    markersRef.current.forEach((m) => m.closePopup());
    map.flyTo([23.85, 120.95], 8, {
      duration: 1.0,
      easeLinearity: 0.25,
    });
  }, [resetViewTrigger]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none" data-map-theme={tileTheme}>
      <div ref={mapContainerRef} data-map-theme={tileTheme} className="w-full h-full z-10" />

      {/* Floating Map Legend (Bottom Left, visible at lg+ to avoid overlapping attribution on narrow tablet map pane) */}
      <div className="absolute bottom-4 left-4 z-20 hidden lg:flex flex-col gap-1.5 p-2.5 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800/80 shadow-2xl text-xs text-slate-300 pointer-events-auto">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
          迷因地標分類
        </span>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {Object.values(CATEGORIES).map((cat) => (
            <div key={cat.id} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                style={{ backgroundColor: cat.color }}
              />
              <span className="text-[11px] text-slate-300">{cat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
