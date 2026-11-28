import test from "node:test";
import assert from "node:assert/strict";
import { ExportController } from "../controllers/ExportController";
import { ExportService } from "../services/ExportService";
import { BadRequestError } from "../errors/AppError";

test("ExportController.exportExcel rejects unbounded or invalid ranges", async () => {
  const controller = new ExportController();
  const origGenerate = ExportService.generateFclExcel;
  (ExportService as any).generateFclExcel = async () => Buffer.from("");

  try {
    const callExport = async (query: Record<string, string>) => {
      let capturedErr: any = null;
      await (controller as any).exportExcel(
        { query } as any,
        { setHeader: () => {}, send: () => {} } as any,
        (err: any) => {
          capturedErr = err;
        }
      );
      return capturedErr;
    };

    assert.ok(
      (await callExport({ startMonth: "1", startYear: "1000", endMonth: "12", endYear: "9999" })) instanceof BadRequestError
    );
    assert.ok(
      (await callExport({ startMonth: "13", startYear: "2026", endMonth: "1", endYear: "2026" })) instanceof BadRequestError
    );
    assert.ok(
      (await callExport({ startMonth: "6", startYear: "2026", endMonth: "2", endYear: "2026" })) instanceof BadRequestError
    );
  } finally {
    ExportService.generateFclExcel = origGenerate;
  }
});

test("ExportService.sanitizeExcelText prefixes leading formula chars", () => {
  assert.equal(ExportService.sanitizeExcelText("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(ExportService.sanitizeExcelText("+SUM(1,1)"), "'+SUM(1,1)");
  assert.equal(ExportService.sanitizeExcelText("-1+1"), "'-1+1");
  assert.equal(ExportService.sanitizeExcelText("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  assert.equal(ExportService.sanitizeExcelText("Normal Name"), "Normal Name");
});
