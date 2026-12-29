import assert from "node:assert/strict";
import test from "node:test";
import { bakery, PLACES, placeOf } from "../src/lib/campus.js";
import { cgpa, course, gpa, gradeFor, merit, needed, percent } from "../src/lib/grades.js";
import { distance, find, paperParts, score, toCourses } from "../src/lib/search.js";

const P = (subject, code, type = "Mid", year = 2025, teacher = "") => ({ subject, code, slug: code.toLowerCase().replace(/\W/g, ""), type, year, teacher, semester: "" });
const papers = [P("Object Oriented Programming", "CSC241"), P("OOP", "CSC241", "Final", 2024), P("Discrete Structure", "CSC102"), P("Database Systems", "CSC270", "Final", 2026, "Dr. Ahmed Khan"), P("Digital Logic Design", "EE241"), P("Islamic Studies", "HUM112")];
const names = (q) => find(papers, q, paperParts).map((p) => p.subject);

test("one letter already finds papers that start with it", () => {
  assert.deepEqual(new Set(names("d")), new Set(["Discrete Structure", "Database Systems", "Digital Logic Design"]));
  assert.ok(names("o").includes("OOP"));
});
test("codes, initials, teachers and mixed words", () => {
  assert.ok(names("csc-241").length === 2 && names("CSC 241").length === 2);
  assert.ok(names("dld")[0] === "Digital Logic Design");
  assert.ok(names("oop").length === 2);
  assert.deepEqual(names("ahmed"), ["Database Systems"]);
  assert.deepEqual(names("oop final 2024"), ["OOP"]);
});
test("typing mistakes still work, nonsense does not", () => {
  assert.ok(names("databse").includes("Database Systems"));
  assert.ok(names("discreet").includes("Discrete Structure"));
  assert.deepEqual(names("zzzzqq"), []);
  assert.equal(names("").length, papers.length);
  assert.equal(score("(((", [["x", 1]]), 1);
  assert.equal(distance("abc", "abd"), 1);
});
test("papers group by course", () => assert.equal(toCourses(papers)[0].papers.length, 2));

const full = { type: "theory-3", quizzes: [[10, 10]], assignments: [[10, 10]], mid: [25, 25], final: [50, 50], labs: [["", ""]], labMid: ["", 25], labFinal: ["", 50] };
test("grades", () => {
  assert.equal(course(full).total, 100);
  assert.deepEqual([85, 84.99, 50, 49.99].map((p) => gradeFor(p).grade), ["A", "A-", "D", "F"]);
  assert.equal(percent([[5, 10], ["", 10], [30, 20]]).toFixed(2), "83.33");
  const lab = course({ ...full, type: "blended-4" });
  assert.deepEqual([lab.grade, lab.failed], ["F", ["lab"]]);
  assert.equal(gpa([{ credits: 3, gp: 4 }, { credits: 1, gp: 0 }]).value, 3);
  assert.equal(cgpa(3, 30, 4, 10), 3.25);
});
test("marks needed in the terminal", () => {
  const c = { ...full, quizzes: [[5, 10]], assignments: [[5, 10]], mid: [12.5, 25] };
  assert.equal(needed(c, 50), 25);
  assert.equal(needed(c, 85), null);
  assert.equal(needed({ ...full, final: ["", 50] }, 50), 0);
});
test("merit", () => { assert.equal(merit(80, 70, 60).total, 66); assert.equal(merit(500, -5, "x").total, 10); });

test("every course code has a building in the 3D campus", () => {
  assert.deepEqual(["CSC241", "csc-102", "EE241", "CPE342", "CSE305", "CSC-232-CSC-432", "MTH104", "HUM 120", "MGT101", "", null].map(placeOf), ["b2", "b2", "b1", "b1", "b2", "b2", "b3", "b3", "b3", "b3", "b3"]);
  assert.equal(new Set(PLACES.map((p) => p.id)).size, 6);
});

test("cookies: three for each different exam, none for the same one twice", () => {
  const by = (uploader, name, p) => ({ ...p, uploader, by: name });
  const list = bakery([by("1", "Ali", papers[0]), by("1", "Ali", papers[0]), by("1", "Ali", papers[1]), by("2", "Sara", papers[2]), { ...papers[3], uploader: null }]);
  assert.deepEqual(list.map((b) => [b.name, b.cookies]), [["Ali", 6], ["Sara", 3]]);
});

test("campus: the way goes around walls and stays on campus", async () => {
  const { crossing, inside, makeGuide, pushOut } = await import("../src/ui/walk.js");
  const yard = [[0, 0], [60, 0], [60, 60], [0, 60]], wall = [[20, 10], [30, 10], [30, 60], [20, 60]], way = makeGuide(yard, [wall])([5, 40], [50, 40]);
  assert.deepEqual(way.at(-1), [50, 40]);
  let from = [5, 40]; for (const to of way) { for (let k = 0; k <= 50; k++) assert.ok(!inside([from[0] + ((to[0] - from[0]) * k) / 50, from[1] + ((to[1] - from[1]) * k) / 50], wall)); from = to; }
  const out = pushOut(21, 40, wall, 1); assert.ok(Math.abs(out[0] - 19) < 1e-6 && out[1] === 40);
  assert.equal(pushOut(10, 40, wall, 1), null);
  assert.equal(crossing(5, 40, 1, 0, wall), 15);
});
