import test from "node:test";
import assert from "node:assert/strict";
import sequelize from "../config/db";
import User from "../models/User";
import { AttendanceService } from "../services/AttendanceService";
import { ForbiddenError } from "../errors/AppError";

test("AttendanceService.submitAttendance rejects memberIds outside leader FC", async () => {
  const origTransaction = sequelize.transaction;
  const origFindByPk = User.findByPk;

  try {
    (sequelize as any).transaction = async () => ({
      commit: async () => {},
      rollback: async () => {},
    });

    (User as any).findByPk = async () => ({
      id: 1,
      fcId: 10,
      members: [{ id: 101 }, { id: 102 }],
    });

    await assert.rejects(
      () =>
        AttendanceService.submitAttendance(1, "2026-11-01", [
          { memberId: 101, status: 0 },
          { memberId: 999, status: 1 },
        ]),
      (err: any) => err instanceof ForbiddenError && /permission/i.test(err.message)
    );
  } finally {
    sequelize.transaction = origTransaction;
    User.findByPk = origFindByPk;
  }
});
