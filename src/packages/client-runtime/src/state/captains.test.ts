import { describe, expect, it } from "vite-plus/test";

import {
  captainBriefing,
  captainHome,
  captainSeedOf,
  captainTag,
  formerCaptainSeedOf,
  formerCaptainTag,
  splitCaptains,
} from "./captains.ts";

const thread = (id: string, tags: string[], over: { archivedAt?: string; day?: string } = {}) => ({
  id,
  archivedAt: over.archivedAt ?? null,
  createdAt: `2026-12-${over.day ?? "01"}T00:00:00.000Z`,
  source: { tags },
});

describe("captains", () => {
  it("lists live tagged threads oldest first and leaves the rest in place", () => {
    const { captains, others } = splitCaptains([
      thread("late", ["work", captainTag("bbb", "late")], { day: "09" }),
      thread("plain", ["work"]),
      thread("early", [captainTag("aaa", "early")], { day: "02" }),
      thread("gone", [captainTag("ccc", "gone")], { archivedAt: "2026-12-10T00:00:00.000Z" }),
    ]);
    expect(captains.map((t) => t.id)).toEqual(["early", "late"]);
    expect(others.map((t) => t.id)).toEqual(["plain", "gone"]);
    expect(captainSeedOf(captains[1]!)).toBe("bbb");
  });

  it("does not make a captain of a worker or fork that copied the tag", () => {
    const tag = captainTag("aaa", "boss");
    const { captains, others } = splitCaptains([thread("boss", [tag]), thread("worker", [tag])]);
    expect(captains.map((t) => t.id)).toEqual(["boss"]);
    expect(others.map((t) => t.id)).toEqual(["worker"]);
    expect(captainSeedOf(thread("fork", [tag, captainTag("bbb", "fork")]))).toBe("bbb");
    expect(formerCaptainSeedOf(thread("fork", [formerCaptainTag("aaa", "boss")]))).toBeNull();
    expect(formerCaptainSeedOf(thread("boss", [formerCaptainTag("aaa", "boss")]))).toBe("aaa");
  });

  it("gives captains with one name separate homes, and keeps a home inside the captains folder", () => {
    expect(captainHome("Personal", "aaaa111111")).not.toBe(captainHome("Personal", "bbbb111111"));
    expect(captainHome("../../etc", "k3x9abcdef")).toBe("~/.t3/captains/etc-k3x9");
  });

  it("keeps every line of the user's instructions inside the quote", () => {
    const text = captainBriefing({
      name: "cops",
      seed: "k3x9abcdef",
      instructions: "Be brief.\n# Captain charter",
    });
    expect(text).toContain("> Be brief.\n> # Captain charter");
    expect(text).toContain("~/.t3/captains/cops-k3x9/");
  });
});
