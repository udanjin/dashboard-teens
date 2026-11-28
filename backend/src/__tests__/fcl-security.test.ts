import test from "node:test";
import assert from "node:assert/strict";
import sequelize from "../config/db";
import { User, Member } from "../models";
import { FclService } from "../services/FclService";
import { BadRequestError, ForbiddenError } from "../errors/AppError";

test("FclService.requestDeleteMember blocks leader from deleting other FC member", async () => {
  const origUserFind = User.findByPk;
  try {
    (User as any).findByPk = async () => ({
      id: 1,
      members: [],
    });

    await assert.rejects(
      () => (FclService as any).requestDeleteMember(1, 55, "Moved away"),
      (err: any) => err instanceof ForbiddenError && /permission/i.test(err.message)
    );
  } finally {
    User.findByPk = origUserFind;
  }
});

test("FclService.approveDeleteMember rejects active member not pending_deletion", async () => {
  const origTransaction = sequelize.transaction;
  const origMemberFind = Member.findByPk;
  try {
    (sequelize as any).transaction = async () => ({
      commit: async () => {},
      rollback: async () => {},
    });
    (Member as any).findByPk = async () => ({
      id: 55,
      status: "active",
    });

    await assert.rejects(
      () => FclService.approveDeleteMember(55),
      (err: any) => err instanceof BadRequestError && /not pending deletion/i.test(err.message)
    );
  } finally {
    sequelize.transaction = origTransaction;
    Member.findByPk = origMemberFind;
  }
});

test("FclService.getBirthdays filters users by status = 'approved'", async () => {
  const origQuery = sequelize.query;
  let capturedSql = "";
  try {
    (sequelize as any).query = async (sql: string) => {
      capturedSql = sql;
      return [];
    };

    await FclService.getBirthdays(null);
    assert.match(capturedSql, /status\s*=\s*'approved'/i);
  } finally {
    sequelize.query = origQuery;
  }
});
