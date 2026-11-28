import { z } from "zod";

export const getSportReportsSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  category: z.string().optional(),
  code: z.string().optional(),
  search: z.string().optional(),
});

export const createSportReportSchema = z.object({
  date: z.string(),
  sportsCategory: z.string(),
  venue: z.string(),
  code: z.string(),
  participant: z.number().int().min(0),
  absenteesCount: z.number().int().min(0).default(0),
  chipInAmount: z.number().int().min(0).default(25000),
  penaltyAmount: z.number().int().min(0).default(15000),
  detailPengeluaran: z.array(z.object({ keterangan: z.string(), cost: z.number().int().min(0) })),
  detailPemasukan: z.array(z.object({ keterangan: z.string(), cost: z.number().int().min(0) })),
  totalPengeluaran: z.number().int().min(0),
  totalPemasukan: z.number().int().min(0),
});

export const updateSportReportSchema = createSportReportSchema.partial();
