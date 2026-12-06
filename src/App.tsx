import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { MEMES_DATA } from './data/memes';
import { MemeItem, MemeCategory } from './types/meme';
import { REGION_CITY_MAP } from './constants/regions';
import { Header } from './components/Header/Header';
import { MemeMap } from './components/Map/MemeMap';
import { MemeSidebar, SortOption } from './components/Sidebar/MemeSidebar';
import { MemeDetailModal } from './components/Modal/MemeDetailModal';
import { AboutModal } from './components/Modal/AboutModal';
import { SubmitMemeModal } from './components/Modal/SubmitMemeModal';
import { calculateDistanceKm, formatDistance, findNearestMeme } from './utils/geo';
import { normalizeSearchText } from './utils/html';
import { Radar, AlertCircle, CheckCircle2, X } from 'lucide-react';

// Backward-compatible ID aliases for deep links
const MEME_ID_ALIASES: Record<string, string> = {
  'genghis-linkou-shot': 'gencghis-linkou-shot',
};

const findMemeByHash = (hash: string): MemeItem | null => {
  if (!hash.startsWith('#meme-')) return null;
  try {
    const rawId = decodeURIComponent(hash.slice('#meme-'.length));
    const resolvedId = MEME_ID_ALIASES[rawId] ?? rawId;
    return MEMES_DATA.find((m) => m.id === resolvedId) ?? null;
  } catch {
    return null;
  }
};

export const App: React.FC = () => {
  const [selectedMeme, setSelectedMeme] = useState<MemeItem | null>(null);
  const [selectionSeq, setSelectionSeq] = useState(0);
  const [modalMeme, setModalMeme] = useState<MemeItem | null>(null);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MemeCategory | 'all'>('all');
  const [selectedRegion, setSelectedRegion] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('oldest');
  const [tileTheme, setTileTheme] = useState<'dark' | 'light' | 'satellite'>('dark');
  const [resetViewTrigger, setResetViewTrigger] = useState(0);

  // User Geolocation State for Nearest Meme Radar
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const focusMeme = useCallback((meme: MemeItem) => {
    setSelectedMeme(meme);
    setSelectionSeq((n) => n + 1);
  }, []);

  // Handle URL deep link on mount & listen for hashchange (e.g. #meme-jiutian-xuannv)
  useEffect(() => {
    const syncFromHash = () => {
      const found = findMemeByHash(window.location.hash);
      if (found) {
        focusMeme(found);
        setModalMeme(found);
      } else {
        setModalMeme(null);
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [focusMeme]);

  // Keep URL hash synchronized when opening / closing MemeDetailModal
  const handleOpenModal = useCallback((meme: MemeItem) => {
    setModalMeme(meme);
    const nextHash = `#meme-${encodeURIComponent(meme.id)}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalMeme(null);
    if (window.location.hash.startsWith('#meme-')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  // Click a #tag inside MemeDetailModal to filter instantly
  const handleTagClick = useCallback(
    (tag: string) => {
      setSearchQuery(tag);
      setSelectedCategory('all');
      setSelectedRegion('all');
      handleCloseModal();
      if (window.innerWidth < 768) {
        setIsSidebarOpen(true);
      }
    },
    [handleCloseModal]
  );

  // Filtered Memes (passed to MemeMap so changing sort order never wipes markers or closes popups)
  const filteredMemes = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);

    return MEMES_DATA.filter((meme) => {
      if (selectedCategory !== 'all' && meme.category !== selectedCategory) {
        return false;
      }

      if (selectedRegion !== 'all') {
        const citiesInRegion = REGION_CITY_MAP[selectedRegion] || [];
        if (!citiesInRegion.includes(meme.city)) {
          return false;
        }
      }

      if (normalizedQuery) {
        const searchableFields = [
          meme.title,
          meme.subtitle,
          meme.description,
          meme.originStory,
          meme.locationName,
          meme.address,
          meme.city,
          meme.district,
          ...meme.quotes,
          ...meme.tags,
        ];
        return searchableFields.some((field) =>
          normalizeSearchText(field).includes(normalizedQuery)
        );
      }

      return true;
    });
  }, [selectedCategory, selectedRegion, searchQuery]);

  // Keep latest filteredMemes accessible inside async geolocation callbacks
  const filteredMemesRef = useRef(filteredMemes);
  filteredMemesRef.current = filteredMemes;

  // Sorted Memes (passed to MemeSidebar)
  const sortedMemes = useMemo(() => {
    return [...filteredMemes].sort((a, b) => {
      if (sortBy === 'nearest' && userLocation) {
        const distA = calculateDistanceKm(userLocation, a.coordinates);
        const distB = calculateDistanceKm(userLocation, b.coordinates);
        return distA - distB;
      }
      if (sortBy === 'popular') {
        return (b.popularityScore ?? 0) - (a.popularityScore ?? 0) || b.year - a.year;
      }
      if (sortBy === 'oldest') return a.year - b.year;
      return b.year - a.year;
    });
  }, [filteredMemes, sortBy, userLocation]);

  // GPS Nearest Meme Radar Action
  const handleLocateNearest = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNotice({
        message: '您的瀏覽器不支援 GPS 地理定位功能',
        type: 'error',
      });
      return;
    }

    setIsLocating(true);
    setLocationNotice({
      message: '正在以 GPS 探測您的即時位置...',
      type: 'info',
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userCoord: [number, number] = [
          position.coords.latitude,
          position.coords.longitude,
        ];
        setUserLocation(userCoord);
        setIsLocating(false);
        setSortBy('nearest');

        const currentFiltered = filteredMemesRef.current;
        const needsFilterReset = currentFiltered.length === 0;
        const pool = needsFilterReset ? MEMES_DATA : currentFiltered;
        if (needsFilterReset) {
          setSearchQuery('');
          setSelectedCategory('all');
          setSelectedRegion('all');
        }

        const nearestResult = findNearestMeme(userCoord, pool);
        if (nearestResult) {
          focusMeme(nearestResult.meme);
          setLocationNotice({
            message: `已鎖定位置！離你最近的迷因是「${nearestResult.meme.title}」（${formatDistance(nearestResult.distanceKm)}）`,
            type: 'success',
          });
        }
      },
      (error) => {
        setIsLocating(false);
        let msg = '無法取得定位資訊，請稍後再試。';
        if (error.code === error.PERMISSION_DENIED) {
          msg = '定位權限已被拒絕。請在瀏覽器設定中允許位置存取權限。';
        } else if (error.code === error.TIMEOUT) {
          msg = '定位逾時，請檢查裝置的 GPS 訊號與網路連線。';
        }
        setLocationNotice({
          message: msg,
          type: 'error',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, [focusMeme]);

  // Clear GPS Location (only reset sortBy when currently sorted by GPS distance)
  const handleClearLocation = useCallback(() => {
    setUserLocation(null);
    setSortBy((prev) => (prev === 'nearest' ? 'oldest' : prev));
    setLocationNotice(null);
  }, []);

  // Auto-dismiss location notice after 5 seconds
  useEffect(() => {
    if (!locationNotice || locationNotice.type === 'info') return;
    const timer = setTimeout(() => {
      setLocationNotice(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [locationNotice]);

  // Random Teleport Action
  const handleRandomTeleport = useCallback(() => {
    const needsFilterReset = filteredMemes.length === 0;
    const pool = needsFilterReset ? MEMES_DATA : filteredMemes;
    if (pool.length === 0) return;

    if (needsFilterReset) {
      setSearchQuery('');
      setSelectedCategory('all');
      setSelectedRegion('all');
    }

    let targetMeme: MemeItem;
    if (pool.length > 1 && selectedMeme) {
      const candidates = pool.filter((m) => m.id !== selectedMeme.id);
      targetMeme = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      targetMeme = pool[Math.floor(Math.random() * pool.length)];
    }

    focusMeme(targetMeme);
    setIsSidebarOpen(false);
  }, [filteredMemes, selectedMeme, focusMeme]);

  // Reset to full island view
  const handleResetView = useCallback(() => {
    setSelectedMeme(null);
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedRegion('all');
    setResetViewTrigger((c) => c + 1);
  }, []);

  const handleToggleTileTheme = () => {
    setTileTheme((current) => {
      if (current === 'dark') return 'light';
      if (current === 'light') return 'satellite';
      return 'dark';
    });
  };

  return (
    <div className="flex flex-col w-screen app-viewport-height overflow-hidden bg-[#0B0F17] relative">
      {/* Top Navbar */}
      <Header
        totalCount={MEMES_DATA.length}
        filteredCount={filteredMemes.length}
        onRandomTeleport={handleRandomTeleport}
        onResetView={handleResetView}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenSubmit={() => setIsSubmitOpen(true)}
        tileTheme={tileTheme}
        onToggleTileTheme={handleToggleTileTheme}
        userLocation={userLocation}
        isLocating={isLocating}
        onLocateNearest={handleLocateNearest}
        onClearLocation={handleClearLocation}
      />

      {/* Main Workspace (Sidebar + Leaflet Map) */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* Left Filter & Card Drawer */}
        <MemeSidebar
          memes={sortedMemes}
          selectedMeme={selectedMeme}
          onSelectMeme={(meme) => {
            focusMeme(meme);
            setIsSidebarOpen(false);
          }}
          onOpenModal={handleOpenModal}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onRandomTeleport={handleRandomTeleport}
          isOpen={isSidebarOpen}
          onToggleOpen={() => setIsSidebarOpen((prev) => !prev)}
          userLocation={userLocation}
          isLocating={isLocating}
          onLocateNearest={handleLocateNearest}
          onClearLocation={handleClearLocation}
        />

        {/* Leaflet Map Stage */}
        <main className="flex-1 h-full relative overflow-hidden">
          {/* Floating GPS Status Toast Notification (Centered inside map stage, below header & mobile drawer backdrop z-30) */}
          {locationNotice && (
            <div className="absolute top-3 inset-x-0 z-[25] flex justify-center px-3 pointer-events-none">
              <div
                role="status"
                aria-live="polite"
                data-testid="location-notice"
                className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/95 backdrop-blur-md border shadow-2xl text-xs md:text-sm ui-slide-down max-w-full ${
                  locationNotice.type === 'error'
                    ? 'border-rose-500/50 text-rose-200 shadow-rose-950/30'
                    : locationNotice.type === 'success'
                    ? 'border-cyan-500/50 text-cyan-200 shadow-cyan-950/30'
                    : 'border-slate-700 text-slate-200 shadow-slate-950/30'
                }`}
              >
                {locationNotice.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                ) : locationNotice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                ) : (
                  <Radar className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                )}
                <span className="font-medium break-words">{locationNotice.message}</span>
                <button
                  type="button"
                  onClick={() => setLocationNotice(null)}
                  className="ml-1 text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0"
                  title="關閉提示"
                  aria-label="關閉定位提示"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <MemeMap
            memes={filteredMemes}
            selectedMeme={selectedMeme}
            selectionSeq={selectionSeq}
            onSelectMeme={focusMeme}
            onOpenModal={handleOpenModal}
            tileTheme={tileTheme}
            resetViewTrigger={resetViewTrigger}
            userLocation={userLocation}
          />
        </main>
      </div>

      {/* Detailed Meme Encyclopedia Modal */}
      <MemeDetailModal
        meme={modalMeme}
        onClose={handleCloseModal}
        userLocation={userLocation}
        onTagClick={handleTagClick}
      />

      {/* About & Code of Conduct Modal */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      {/* User Submission Modal */}
      <SubmitMemeModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
    </div>
  );
};

export default App;
