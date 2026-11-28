import test from "node:test";
import assert from "node:assert/strict";
import { PERMISSIONS, ROLE_PERMISSIONS } from "../types/permissions";
import { createSportReportSchema } from "../dtos/SportReport.dto";
import { SportReportService } from "../services/SportReportService";
import SportReport from "../models/SportReport";

test("CASH_ADJUSTMENT_MANAGE granted only to admin", () => {
  assert.equal((PERMISSIONS as any).CASH_ADJUSTMENT_MANAGE, "sports:manage_adjustments");
  assert.ok(ROLE_PERMISSIONS.admin.includes((PERMISSIONS as any).CASH_ADJUSTMENT_MANAGE));
  assert.ok(!ROLE_PERMISSIONS.sports.includes((PERMISSIONS as any).CASH_ADJUSTMENT_MANAGE));
});

test("createSportReportSchema rejects negative values", () => {
  const result = createSportReportSchema.safeParse({
    date: "2026-11-01",
    sportsCategory: "Futsal",
    venue: "Field A",
    code: "PR",
    participant: -5,
    absenteesCount: 0,
    chipInAmount: 25000,
    penaltyAmount: 15000,
    detailPengeluaran: [{ keterangan: "Court", cost: 100000 }],
    detailPemasukan: [],
    totalPengeluaran: 100000,
    totalPemasukan: 0,
  });
  assert.equal(result.success, false);
});

test("SportReportService.createReport computes totals server-side without double-counting", async () => {
  const origCreate = SportReport.create;
  let savedPayload: any = null;
  try {
    (SportReport as any).create = async (data: any) => {
      savedPayload = data;
      return data;
    };

    await SportReportService.createReport({
      date: "2026-11-01",
      sportsCategory: "Futsal",
      venue: "Field A",
      code: "PR",
      participant: 10,
      absenteesCount: 2,
      chipInAmount: 25000,
      penaltyAmount: 15000,
      detailPengeluaran: [
        { keterangan: "Court", cost: 150000 },
        { keterangan: "Water", cost: 20000 },
      ],
      detailPemasukan: [
        { keterangan: "Chip-in Hadir (10 org)", cost: 250000 },
        { keterangan: "Sponsor", cost: 50000 },
        { keterangan: "Penalty Tidak Hadir (2 org)", cost: 30000 },
      ],
      totalPengeluaran: 1,
      totalPemasukan: 99999999,
      createdById: 1,
    });

    assert.equal(savedPayload.totalPengeluaran, 170000);
    assert.equal(savedPayload.totalPemasukan, 330000);
    assert.equal(savedPayload.detailPemasukan.length, 3);
  } finally {
    SportReport.create = origCreate;
  }
});
