import { expect, test } from "vitest";
import {
  advance,
  item,
  receive,
  review,
  notifications,
  reminders,
} from "./inbox";
import { listDocuments } from "./documents";
import { query } from "./db";
const owner = () => crypto.randomUUID();
test("confident record files once even on replay", async () => {
  const user = owner();
  const id = await receive(
    user,
    "role.txt",
    "Position: Analyst\nCompany: Oak\nLocation: NY\nSalary: 55k\nWorkplace: hybrid\nRequirement: SQL\nResponsibility: Analysis",
  );
  await Promise.all([advance(id), advance(id)]);
  expect((await item(id)).status).toBe("stored");
  expect(await notifications(user)).toHaveLength(1);
});
test("review survives reload, blocks strangers and keeps approved corrections", async () => {
  const user = owner(),
    id = await receive(user, "bill.txt", "Invoice: 584");
  expect(await advance(id)).toBe("awaiting_review");
  expect(await review(owner(), id, true)).toBe(false);
  expect(await review(user, id, true, { total: 50 })).toBe(true);
  expect(await review(user, id, false)).toBe(false);
  expect((await listDocuments(id))[0].record.data).toMatchObject({ total: 50 });
});
test("rejection has no request", async () => {
  const user = owner(),
    id = await receive(user, "a.txt", "Letter");
  await advance(id);
  await review(user, id, false);
  expect((await item(id)).status).toBe("rejected");
  expect(await listDocuments(id)).toHaveLength(0);
});
test("reminds once a day then expires", async () => {
  const user = owner(),
    id = await receive(user, "b.txt", "Invoice: 12");
  await advance(id);
  for (const count of [2, 2, 4]) {
    await query(
      "update inbox set updated=now()-make_interval(days=>$2) where id=$1",
      [id, count],
    );
    await reminders(user);
  }
  expect(await notifications(user)).toHaveLength(2);
  expect((await item(id)).status).toBe("expired");
  expect(await listDocuments(id)).toHaveLength(0);
});
