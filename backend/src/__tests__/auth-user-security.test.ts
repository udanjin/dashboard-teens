import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { User } from "../models";
import { AuthService } from "../services/AuthService";
import { UserController } from "../controllers/UserController";
import { BadRequestError, ForbiddenError } from "../errors/AppError";

test("AuthService.approveUser rejects non-pending user", async () => {
  const origFindByPk = User.findByPk;
  try {
    (User as any).findByPk = async () => ({
      id: 10,
      username: "already_approved",
      status: "approved",
    });

    await assert.rejects(
      () => AuthService.approveUser(10, { roleIds: [1] }),
      (err: any) => err instanceof BadRequestError && /not in a pending state/i.test(err.message)
    );
  } finally {
    User.findByPk = origFindByPk;
  }
});

test("UserController.updateProfile reloads DB roles/permissions and blocks non-approved status", async () => {
  const origFindByPk = User.findByPk;
  process.env.JWT_SECRET = "test-secret-key-for-unit-test";
  const controller = new UserController();

  try {
    (User as any).findByPk = async () => ({
      id: 5,
      username: "revoked_user",
      name: "Revoked",
      status: "rejected",
      roles: [],
      save: async () => {},
    });

    let capturedError: any = null;
    await controller.updateProfile(
      {
        user: {
          userId: 5,
          username: "revoked_user",
          name: "Revoked",
          roles: ["admin"],
          permissions: ["approval:manage"] as any,
        },
        body: { name: "New Name" },
      } as any,
      {} as any,
      (err: any) => {
        capturedError = err;
      }
    );
    assert.ok(capturedError instanceof ForbiddenError);

    (User as any).findByPk = async () => ({
      id: 6,
      username: "demoted_user",
      name: "Demoted",
      dob: "2008-01-01",
      status: "approved",
      gender: "Male",
      fcId: 3,
      roles: [{ name: "leader" }],
      familyCell: { grade: 10, name: "Grade 10" },
      save: async function () {},
    });

    let cookieToken = "";
    let jsonResponse: any = null;
    const res = {
      cookie: (_name: string, val: string) => {
        cookieToken = val;
      },
      json: (payload: any) => {
        jsonResponse = payload;
      },
    };

    await controller.updateProfile(
      {
        user: {
          userId: 6,
          username: "demoted_user",
          name: "Demoted",
          roles: ["admin"],
          permissions: ["approval:manage"] as any,
        },
        body: { name: "Updated Leader" },
      } as any,
      res as any,
      (err: any) => {
        throw err;
      }
    );

    assert.deepEqual(jsonResponse.user.roles, ["leader"]);
    assert.ok(!jsonResponse.user.permissions.includes("approval:manage"));
    const decoded = jwt.verify(cookieToken, process.env.JWT_SECRET) as any;
    assert.deepEqual(decoded.roles, ["leader"]);
    assert.equal(decoded.fcId, 3);
    assert.equal(decoded.grade, 10);
  } finally {
    User.findByPk = origFindByPk;
  }
});
