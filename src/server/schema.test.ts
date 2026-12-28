import { PGlite } from "@electric-sql/pglite";
import { expect, it, vi } from "vitest";
import { MIGRATIONS } from "./schema";

vi.setConfig({ testTimeout: 60_000 });

it("moves the advertising and ads of a running site to several places and approval", async () => {
  const q = await PGlite.create();
  for (const sql of MIGRATIONS.slice(0, 2)) await q.exec(sql);
  await q.exec(`
    insert into meta values ('seeded', 'x');
    insert into promos (title, text, link, place, active) values
      ('{"az": "Bir"}', '{"az": "Foto çək, qiyməti yaz — elan dərhal saytda görünür."}', '/', 'ALL', true),
      ('{"az": "İki"}', '{"az": "Öz mətni"}', '/', 'HOME', false),
      ('{"az": "Üç"}', '{"az": ""}', '/', 'SEARCH', true);
    insert into users (name, email, joined_at) values ('A', 'a@a.az', now());
    insert into categories (slug, name_az, name_ru, name_en, icon, sort_order) values ('c', 'c', 'c', 'c', 'c', 1);
    insert into listings (title, description, price, negotiable, delivery, city, category_id, seller_id, phone, created_at) values ('Elan', 'x', 1, false, false, 'Bakı', 1, 1, '1', now());
  `);
  await q.exec(MIGRATIONS[2]);
  const { rows } = await q.query<{ az: string; about: string; places: string[]; active: boolean }>("select title->>'az' as az, text->>'az' as about, places, active from promos order by position, id");
  expect(rows.map((r) => [r.az, r.places, r.active])).toEqual([
    ["FAREO lift sistemləri", ["HOME_TOP", "SHOP", "SEARCH", "LISTING"], true],
    ["Mokka Cake House", ["HOME", "SHOP", "SEARCH", "NEWS"], true],
    ["Bir", ["HOME", "SHOP", "SEARCH"], true],
    ["İki", ["HOME", "SHOP"], false],
    ["Üç", ["SEARCH"], true],
  ]);
  expect(rows.slice(2, 4).map((r) => r.about)).toEqual(["Foto çək, qiyməti yaz — elan təsdiqlənən kimi saytda görünür.", "Öz mətni"]);
  expect((await q.query("select status from listings")).rows).toEqual([{ status: "ACTIVE" }]);
  await q.exec("update listings set status = 'PENDING'");
  await expect(q.exec("update promos set places = array['ALL']")).rejects.toThrow();
  await q.close();
});
