export interface RegionDef {
  id: string;
  label: string;
  cities: string[];
}

export const REGIONS: RegionDef[] = [
  { id: 'all', label: '全台灣', cities: [] },
  { id: 'north', label: '北部', cities: ['台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '宜蘭縣'] },
  { id: 'central', label: '中部', cities: ['台中市', '苗栗縣', '彰化縣', '南投縣', '雲林縣'] },
  { id: 'south', label: '南部', cities: ['高雄市', '台南市', '屏東縣', '嘉義市', '嘉義縣'] },
  { id: 'east', label: '東部', cities: ['花蓮縣', '台東縣'] },
  { id: 'offshore', label: '離島', cities: ['澎湖縣', '金門縣', '連江縣'] },
];

export const REGION_CITY_MAP: Record<string, string[]> = Object.fromEntries(
  REGIONS.filter((r) => r.id !== 'all').map((r) => [r.id, r.cities])
);
