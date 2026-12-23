import { expect, it } from "vitest";
import { safeNext } from "./safe-next";

it("returns to pages of this site only", () => {
  for (const [next, path] of [["/listing/3", "/listing/3"], ["/ru/cabinet?a=1", "/cabinet?a=1"], ["/az", "/"], ["/en?x=1", "/?x=1"], ["/azure", "/azure"]]) expect(safeNext(next, "/home"), next).toBe(path);
  for (const bad of [null, "", "az", "?x=1", "https://evil.example", "//evil.example", "/\\evil.example", "/az//evil.example", "/ru/\\evil.example", "/\t/evil.example"]) expect(safeNext(bad, "/home"), String(bad)).toBe("/home");
});
