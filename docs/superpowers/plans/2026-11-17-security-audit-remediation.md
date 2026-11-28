# Security Audit Remediation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:using-superpowers`, `superpowers:test-driven-development`, `superpowers:surgical-patch`, `superpowers:verification-before-completion`, and `caveman` (full mode: terse fragments, no filler/articles, exact code/commands, no tool narration). Save plan to `docs/superpowers/plans/2026-11-17-security-audit-remediation.md` and maintain `task.md` artifact in `C:/Users/User/.gemini/antigravity/brain/6f206d32-dc3b-4c89-91e5-cc7b54906095/task.md`.

**Goal:** Fix all confirmed and source-traced vulnerabilities from `SECURITY_AUDIT_REPORT.md` across `backend/`, `frontend/`, and repo config with unit tests and build verification.

**Architecture:** Enforce permission, `fcId` tenant ownership, state preconditions, server-side financial totals, and export bounds in backend controllers/services. Align frontend permission guards and proxy `X-Forwarded-For` handling. Test via `node:test` + `ts-node` with in-process model stubs (no live DB/network calls).

**Tech Stack:** Node.js 22 (`node:test`), TypeScript 5.8, Express 5, Sequelize 6, Zod 4, ExcelJS, Next.js 14.2.5.

**Spec:** `C:/Users/User/.gemini/antigravity/brain/6f206d32-dc3b-4c89-91e5-cc7b54906095/SECURITY_AUDIT_REPORT.md`

## Global Constraints

- Never call live endpoints or remote Supabase DB in tests; stub Sequelize methods in-process.
- Preserve API response shapes and status codes for authorized callers.
- Exclude `src/__tests__` in `backend/tsconfig.json` so `npm run build` in `backend/` and `frontend/` exits 0.
- Do not run `git filter-repo` or `git commit` unless asked; only `git rm --cached backend/prod_backup.json`.
- Keep all chat responses in `caveman` full mode (no articles, no filler, no tool narration).

---

### Task 0: Save Plan & Task Artifact

**Files:**
- Create: `docs/superpowers/plans/2026-11-17-security-audit-remediation.md`
- Create Artifact: `C:/Users/User/.gemini/antigravity/brain/6f206d32-dc3b-4c89-91e5-cc7b54906095/task.md`

- [ ] **Step 1: Write this caveman plan to `docs/superpowers/plans/2026-11-17-security-audit-remediation.md`.**
- [ ] **Step 2: Write `task.md` checklist artifact for Tasks 0-7; mark items `[x]` as completed.**

---

### Task 1: Repo & Docker Hygiene (`repo/prod-backup-json-committed`)

**Files:**
- Modify: `.gitignore:36-38`
- Modify: `backend/.dockerignore:1-4`
- Untrack: `backend/prod_backup.json`
- Delete: `.worktrees/dashboard-v2/frontend/src/app/api/test` and `test_proxy`

- [ ] **Step 1: Append backup ignore rules to `.gitignore` and `backend/.dockerignore`**

Append to `.gitignore`:
```gitignore
# Backups & sensitive dumps
/backend/prod_backup.json
*backup*.json
```

Replace `backend/.dockerignore`:
```dockerignore
node_modules
npm-debug.log
.git
.env
.env.*
prod_backup.json
*backup*.json
scripts
src/__tests__
```

- [ ] **Step 2: Untrack `backend/prod_backup.json` and delete worktree debug routes**

Run:
```powershell
git rm --cached backend/prod_backup.json
Remove-Item -Force -Recurse ".worktrees/dashboard-v2/frontend/src/app/api/test" -ErrorAction SilentlyContinue
Remove-Item -Force -Recurse ".worktrees/dashboard-v2/frontend/src/app/api/test_proxy" -ErrorAction SilentlyContinue
```

- [ ] **Step 3: Verify untracked**

Run: `git ls-files backend/prod_backup.json`
Expected: Empty output.

---

### Task 2: Auth Re-Sign & Approval State Guard (`auth/stateless-jwt-resign-privilege-persistence`)

**Files:**
- Modify: `backend/tsconfig.json:14`
- Modify: `backend/src/controllers/UserController.ts:1-47`
- Modify: `backend/src/controllers/AuthController.ts:44-49`
- Modify: `backend/src/services/AuthService.ts:112-134`
- Test: `backend/src/__tests__/auth-user-security.test.ts`

- [ ] **Step 1: Exclude `src/__tests__` in `backend/tsconfig.json`**

Change line 14 of `backend/tsconfig.json`:
```json
    "exclude": ["node_modules", "dist", "src/__tests__"],
```

- [ ] **Step 2: Write failing test `backend/src/__tests__/auth-user-security.test.ts`**

```ts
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
```

- [ ] **Step 3: Run test, verify FAIL**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/auth-user-security.test.ts"`

- [ ] **Step 4: Patch `UserController.ts`, `AuthController.ts`, `AuthService.ts`**

In `backend/src/controllers/UserController.ts`:
- Import `FamilyCell` from `../models`, `getPermissionsForRoles` from `../types`, `ForbiddenError` from `../errors/AppError`.
- In `updateProfile`:
```ts
      const user = await User.findByPk(userId, {
        include: [
          {
            model: Role,
            as: "roles",
            attributes: ["name"],
            through: { attributes: [] },
          },
          {
            model: FamilyCell,
            as: "familyCell",
            attributes: ["grade", "name"],
          },
        ],
      });
      if (!user) throw new NotFoundError("User not found");
      if (user.status !== "approved") {
        throw new ForbiddenError("Your account is no longer approved.");
      }

      if (name !== undefined) user.name = name;
      if (dob !== undefined) user.dob = dob as any;

      await user.save();

      const roleNames = user.roles?.map((r: any) => r.name) ?? [];
      const permissions = getPermissionsForRoles(roleNames);

      const updatedUserPayload = {
        userId: user.id,
        username: user.username,
        name: user.name || user.username,
        dob: user.dob,
        roles: roleNames,
        permissions,
        gender: user.gender,
        grade: (user as any).familyCell?.grade || null,
        fcId: user.fcId,
      };
```

In `backend/src/controllers/AuthController.ts:44-49`:
```ts
  @Get("me")
  @Middleware(authMiddleware)
  private getMe(req: AuthenticatedRequest, res: Response): void {
    const { userId, username, name, roles, permissions, gender, grade, dob, fcId } = req.user!;
    res.json({ id: userId, username, name, roles, permissions, gender, grade, dob, fcId });
  }
```

In `backend/src/services/AuthService.ts:112-116`:
```ts
  static async approveUser(id: number, data: { roleIds: number[], fcId?: number, createFc?: boolean, fcGrade?: number, gender?: string }) {
    const user = await User.findByPk(id);
    if (!user) throw new NotFoundError("User not found");
    if (user.status !== "pending") {
      throw new BadRequestError("User is not in a pending state.");
    }
```

- [ ] **Step 5: Re-run test, verify PASS**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/auth-user-security.test.ts"`

---

### Task 3: Attendance FC Ownership & History RBAC (`attendance/cross-fc-submit-and-history-idor`)

**Files:**
- Modify: `backend/src/services/AttendanceService.ts:7, 41-55`
- Modify: `backend/src/controllers/AttendanceController.ts:58-97`
- Test: `backend/src/__tests__/attendance-security.test.ts`

- [ ] **Step 1: Write failing test `backend/src/__tests__/attendance-security.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test, verify FAIL**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/attendance-security.test.ts"`

- [ ] **Step 3: Patch `AttendanceService.ts` and `AttendanceController.ts`**

In `backend/src/services/AttendanceService.ts`:
- Line 7: `import { NotFoundError, ForbiddenError } from "../errors/AppError";`
- Lines 41-50:
```ts
  static async submitAttendance(leaderId: number, date: string, attendances: any[]) {
    const transaction = await sequelize.transaction();

    try {
      const leader = await User.findByPk(leaderId, {
        include: [{ model: Member, as: "members", attributes: ["id"] }],
        transaction,
      });
      if (!leader) throw new NotFoundError("Leader not found");

      const ownedMemberIds = new Set<number>(
        ((leader as any).members || []).map((m: Member) => m.id)
      );
      const inputMemberIds = attendances.map((a) => a.memberId);
      if (inputMemberIds.some((id: number) => !ownedMemberIds.has(id))) {
        throw new ForbiddenError("You do not have permission to modify attendance for one or more members");
      }
```

In `backend/src/controllers/AttendanceController.ts:58-97`:
- Replace `requirePermission(PERMISSIONS.ATTENDANCE_VIEW)` on both `getMonthlyHistory` and `getHistory` with `requirePermission(PERMISSIONS.FCL_VIEW_SUMMARY)`.

- [ ] **Step 4: Re-run test, verify PASS**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/attendance-security.test.ts"`

---

### Task 4: FCL Deletion Ownership, State Check, Birthday Filter & Scoping (`fcl/member-deletion-idor-and-state-bypass` & `fcl/unapproved-user-birthday-feed-and-endpoint-scoping`)

**Files:**
- Modify: `backend/src/controllers/FclController.ts:72-95`
- Modify: `backend/src/services/FclService.ts:345-430`
- Modify: `backend/src/controllers/FamilyCellController.ts:1-12`
- Test: `backend/src/__tests__/fcl-security.test.ts`

- [ ] **Step 1: Write failing test `backend/src/__tests__/fcl-security.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test, verify FAIL**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/fcl-security.test.ts"`

- [ ] **Step 3: Patch `FclController.ts`, `FclService.ts`, `FamilyCellController.ts`**

In `backend/src/controllers/FclController.ts`:
- Line 73 (`getFclWeeklyStats`): `requirePermission(PERMISSIONS.FCL_VIEW_SUMMARY)`.
- Lines 84-95 (`requestDeleteMember`): extract `leaderId = req.user?.userId` (throw `BadRequestError("Unauthorized")` if absent) and call `await FclService.requestDeleteMember(leaderId, id, reason)`.

In `backend/src/services/FclService.ts`:
- `requestDeleteMember(leaderId: number, memberId: number, reason: string)`: query `User.findByPk(leaderId, { include: [{ model: Member, as: "members", where: { id: memberId }, required: false }] })`, throw `ForbiddenError("You do not have permission to request deletion for this member")` if `ownedMembers.length === 0`.
- `approveDeleteMember(memberId: number)`: check `if (member.status !== "pending_deletion") throw new BadRequestError("Member is not pending deletion");`.
- `getBirthdays(fcId: number | null)`: add `AND status = 'approved'` to `users` SELECT.

In `backend/src/controllers/FamilyCellController.ts`:
- Add `requirePermission([PERMISSIONS.APPROVAL_VIEW, PERMISSIONS.APPROVAL_MANAGE, PERMISSIONS.FCL_VIEW_SUMMARY])` to `@Get()`.

- [ ] **Step 4: Re-run test, verify PASS**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/fcl-security.test.ts"`

---

### Task 5: Sports Totals & Cash Adjustment RBAC (`sports/cash-adjustment-admin-bypass` & `sports/report-client-controlled-totals-and-negatives`)

**Files:**
- Modify: `backend/src/types/permissions.ts:1-42`
- Modify: `frontend/src/types/auth.types.ts:1-20`
- Modify: `backend/src/controllers/CashAdjustmentController.ts:25-48`
- Modify: `backend/src/dtos/SportReport.dto.ts:11-26`
- Modify: `backend/src/services/SportReportService.ts:98-108`
- Test: `backend/src/__tests__/sports-security.test.ts`

- [ ] **Step 1: Write failing test `backend/src/__tests__/sports-security.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test, verify FAIL**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/sports-security.test.ts"`

- [ ] **Step 3: Patch `permissions.ts`, `auth.types.ts`, `CashAdjustmentController.ts`, `SportReport.dto.ts`, `SportReportService.ts`**

- Add `CASH_ADJUSTMENT_MANAGE: "sports:manage_adjustments"` to `PERMISSIONS` in `backend/src/types/permissions.ts` and `frontend/src/types/auth.types.ts`.
- Require `PERMISSIONS.CASH_ADJUSTMENT_MANAGE` on `@Post("")` and `@Delete(":id")` in `backend/src/controllers/CashAdjustmentController.ts`.
- Enforce `.int().min(0)` on all numeric fields in `backend/src/dtos/SportReport.dto.ts`.
- Add `SportReportService.computeFinancialTotals` and call it in `createReport` and `updateReport` in `backend/src/services/SportReportService.ts`.

- [ ] **Step 4: Re-run test, verify PASS**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/sports-security.test.ts"`

---

### Task 6: Export Date Bounds, Formula Escape & Schema Fix (`fcl/export-unbounded-date-range-and-formula-injection`)

**Files:**
- Modify: `backend/src/controllers/ExportController.ts:12-35`
- Modify: `backend/src/services/ExportService.ts:1-165`
- Test: `backend/src/__tests__/export-security.test.ts`

- [ ] **Step 1: Write failing test `backend/src/__tests__/export-security.test.ts`**

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { ExportController } from "../controllers/ExportController";
import { ExportService } from "../services/ExportService";
import { BadRequestError } from "../errors/AppError";

test("ExportController.exportExcel rejects unbounded or invalid ranges", async () => {
  const controller = new ExportController();
  const callExport = async (query: Record<string, string>) => {
    let capturedErr: any = null;
    await (controller as any).exportExcel(
      { query } as any,
      {} as any,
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
});

test("ExportService.sanitizeExcelText prefixes leading formula chars", () => {
  assert.equal(ExportService.sanitizeExcelText("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(ExportService.sanitizeExcelText("+SUM(1,1)"), "'+SUM(1,1)");
  assert.equal(ExportService.sanitizeExcelText("-1+1"), "'-1+1");
  assert.equal(ExportService.sanitizeExcelText("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  assert.equal(ExportService.sanitizeExcelText("Normal Name"), "Normal Name");
});
```

- [ ] **Step 2: Run test, verify FAIL**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/export-security.test.ts"`

- [ ] **Step 3: Patch `ExportController.ts` and `ExportService.ts`**

- In `ExportController.ts`: require `1 <= sm, em <= 12`, `2020 <= sy, ey <= 2100`, `monthSpan >= 0`, and `monthSpan <= 24`.
- In `ExportService.ts`: add `static sanitizeExcelText(value: unknown): string`, query `FamilyCell.findAll` once outside the month loop (with `leaders` and `members`), and sanitize leader/member names before assigning cell values.

- [ ] **Step 4: Re-run test, verify PASS**

Run: `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/export-security.test.ts"`

---

### Task 7: Frontend Guards, Proxy Header Sanitization, DB TLS & Build Gate

**Files:**
- Modify: `frontend/src/app/api/[...path]/route.ts:40-47`
- Modify: `frontend/src/app/fcl/leaders/page.tsx:60-63`
- Modify: `frontend/src/app/approval/page.tsx:52-69`
- Modify: `backend/src/config/db.ts:21-24`

- [ ] **Step 1: Strip untrusted `x-forwarded-for` in `frontend/src/app/api/[...path]/route.ts`**

Forward only `x-vercel-forwarded-for` (first hop) or `x-real-ip` as `x-forwarded-for`.

- [ ] **Step 2: Tighten permission checks in `fcl/leaders/page.tsx` and `approval/page.tsx`**

- `fcl/leaders/page.tsx:60`: `const canViewSummary = hasPermission(PERMISSIONS.FCL_VIEW_SUMMARY);`
- `approval/page.tsx:52-68`: guard `fetchPendingUsers` / `fetchApprovedUsers` with `if (!canAccessApproval) return [];`, and guard `getRoles()` / `getFamilyCells()` in `useEffect` with `if (!canManageApproval) return;`.

- [ ] **Step 3: Support configurable strict TLS verification in `backend/src/config/db.ts`**

Set `rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === "true"` and pass `ca: process.env.SUPABASE_CA_CERT` when set.

- [ ] **Step 4: Run all tests and full builds**

Run:
1. `cmd /c "cd backend && npx ts-node --transpile-only src/__tests__/auth-user-security.test.ts && npx ts-node --transpile-only src/__tests__/attendance-security.test.ts && npx ts-node --transpile-only src/__tests__/fcl-security.test.ts && npx ts-node --transpile-only src/__tests__/sports-security.test.ts && npx ts-node --transpile-only src/__tests__/export-security.test.ts"`
2. `cmd /c "cd backend && npm run build"`
3. `cmd /c "cd frontend && npm run build"`

Expected: All 5 test suites PASS, `backend` build exits 0, `frontend` build exits 0.
