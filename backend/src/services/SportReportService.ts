import { Op, Sequelize } from "sequelize";
import SportReport from "../models/SportReport";
import User from "../models/User";
import SportInventory from "../models/SportInventory";
import { NotFoundError } from "../errors/AppError";
import { CashAdjustmentService } from "./CashAdjustmentService";
import { createSportReportSchema, updateSportReportSchema } from "../dtos/SportReport.dto";
import { z } from "zod";

interface SportReportFilters {
  startDate?: string;
  endDate?: string;
  category?: string;
  code?: string;
  search?: string;
}

export class SportReportService {
  static async getAllReports(filters: SportReportFilters) {
    const where: any = {};

    if (filters.category && filters.category !== "All") {
      where.sportsCategory = filters.category;
    }

    if (filters.code && filters.code !== "All") {
      where.code = filters.code;
    }

    if (filters.search) {
      where.venue = { [Op.iLike]: `%${filters.search}%` };
    }

    if (filters.startDate && filters.endDate) {
      where.date = {
        [Op.gte]: new Date(filters.startDate),
        [Op.lte]: new Date(filters.endDate),
      };
    }

    // Parallel queries for extreme efficiency
    const [reports, kpiResult, netAdjustment, inventoryCost] = await Promise.all([
      SportReport.findAll({ 
        where, 
        order: [["date", "DESC"]],
        include: [{ model: User, as: "creator", attributes: ["username"] }] 
      }),
      SportReport.findOne({
        where,
        attributes: [
          [Sequelize.fn("SUM", Sequelize.col("totalPemasukan")), "totalIncome"],
          [Sequelize.fn("SUM", Sequelize.col("totalPengeluaran")), "totalExpenses"],
          [Sequelize.fn("SUM", Sequelize.col("participant")), "totalParticipants"],
          [Sequelize.fn("COUNT", Sequelize.col("id")), "totalEvents"],
        ],
        raw: true,
      }),
      CashAdjustmentService.getNetAdjustment(),
      SportInventory.sum("totalCost"),
    ]);

    const kpisRaw = kpiResult as unknown as {
      totalIncome: string | null;
      totalExpenses: string | null;
      totalParticipants: string | null;
      totalEvents: string | null;
    };

    const totalIncome = Number(kpisRaw?.totalIncome) || 0;
    const totalExpenses = Number(kpisRaw?.totalExpenses) || 0;
    const totalInventoryCost = Number(inventoryCost) || 0;
    const netBalance = totalIncome - totalExpenses + netAdjustment - totalInventoryCost;
    const totalParticipants = Number(kpisRaw?.totalParticipants) || 0;
    const totalEvents = Number(kpisRaw?.totalEvents) || 0;

    return {
      data: reports,
      kpis: {
        totalIncome,
        totalExpenses,
        netBalance,
        netAdjustment,
        totalParticipants,
        totalEvents,
      },
    };
  }

  static async getUniqueVenues() {
    const venues = await SportReport.findAll({
      attributes: [[Sequelize.fn("DISTINCT", Sequelize.col("venue")), "venue"]],
      raw: true,
      order: [["venue", "ASC"]],
    });
    return venues.map((v: any) => v.venue).filter(Boolean);
  }

  static computeFinancialTotals(data: {
    participant: number;
    absenteesCount: number;
    chipInAmount: number;
    penaltyAmount: number;
    detailPengeluaran: { keterangan: string; cost: number }[];
    detailPemasukan: { keterangan: string; cost: number }[];
  }) {
    const customPemasukan = (data.detailPemasukan || []).filter((d) => {
      const ket = d.keterangan || "";
      const isAutoChipIn = /^Chip-in Hadir \(\d+ org\)$/.test(ket);
      const isAutoPenalty = /^Penalty Tidak Hadir \(\d+ org\)$/.test(ket);
      return !isAutoChipIn && !isAutoPenalty;
    });

    const chipInTotal = data.participant * data.chipInAmount;
    const penaltyTotal = data.absenteesCount * data.penaltyAmount;

    const fullPemasukan: { keterangan: string; cost: number }[] = [...customPemasukan];
    if (data.participant > 0) {
      fullPemasukan.unshift({
        keterangan: `Chip-in Hadir (${data.participant} org)`,
        cost: chipInTotal,
      });
    }
    if (data.absenteesCount > 0) {
      fullPemasukan.push({
        keterangan: `Penalty Tidak Hadir (${data.absenteesCount} org)`,
        cost: penaltyTotal,
      });
    }

    const totalPemasukan = fullPemasukan.reduce((sum, item) => sum + item.cost, 0);
    const totalPengeluaran = (data.detailPengeluaran || []).reduce((sum, item) => sum + item.cost, 0);

    return {
      detailPemasukan: fullPemasukan,
      totalPemasukan,
      totalPengeluaran,
    };
  }

  static async createReport(data: z.infer<typeof createSportReportSchema> & { createdById: number }) {
    const computed = SportReportService.computeFinancialTotals(data);
    return await SportReport.create({ ...data, ...computed });
  }

  static async updateReport(id: number, data: z.infer<typeof updateSportReportSchema>) {
    const report = await SportReport.findByPk(id);
    if (!report) {
      throw new NotFoundError("Sport report not found");
    }
    const merged = {
      participant: data.participant ?? report.participant,
      absenteesCount: data.absenteesCount ?? report.absenteesCount,
      chipInAmount: data.chipInAmount ?? report.chipInAmount,
      penaltyAmount: data.penaltyAmount ?? report.penaltyAmount,
      detailPengeluaran: data.detailPengeluaran ?? report.detailPengeluaran,
      detailPemasukan: data.detailPemasukan ?? report.detailPemasukan,
    };
    const computed = SportReportService.computeFinancialTotals(merged);
    return await report.update({ ...data, ...computed });
  }

  static async deleteReport(id: number) {
    const report = await SportReport.findByPk(id);
    if (!report) {
      throw new NotFoundError("Sport report not found");
    }
    await report.destroy();
  }
}
