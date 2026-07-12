export type SizeChartUnit = 'cm' | 'in';

export interface SizeChartRow {
  id?: string;
  sizeLabel: string;
  chest?: number | null;
  waist?: number | null;
  hip?: number | null;
  length?: number | null;
  sleeve?: number | null;
  displayOrder: number;
}

export interface SizeChart {
  id: string;
  name: string;
  description?: string | null;
  unit: SizeChartUnit;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  rows: SizeChartRow[];
}

export interface SizeChartSummary {
  id: string;
  name: string;
  unit: SizeChartUnit;
  isActive: boolean;
  rowCount: number;
}

export interface SizeChartSave {
  name: string;
  description?: string;
  unit: SizeChartUnit;
  isActive: boolean;
  rows: SizeChartRow[];
}
