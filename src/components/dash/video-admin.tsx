"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { userOf } from "@/lib/catalog";
import { pick } from "@/lib/feed";
import { fmtDate, num } from "@/lib/format";
import { deleteVideo, hideVideo, useDb } from "@/lib/store";
import type { Video } from "@/lib/types";
import { allVideos, likesOf } from "@/lib/videos";
import { Icon } from "../icons";
import { useAct } from "../providers";
import { Photo } from "../ui";
import { Card, Confirm, DButton, Empty, PageHead, Pill, Table } from "./kit";

export function AdminVideos() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tv = useTranslations("Video");
  const locale = useLocale();
  const db = useDb();
  const rows = allVideos(db);
  const act = useAct();
  const [toDelete, setToDelete] = useState<Video | null>(null);
  return (
    <>
      <PageHead title={t("videosNav")} sub={t("videosSub")} />
      {rows.length === 0 ? (
        <Empty>{tv("none")}</Empty>
      ) : (
        <Card>
          <Table head={[t("fTitle"), t("videoBy"), t("date"), t("videoStats"), t("status"), ""]} minWidth={920}>
            {rows.map((v) => {
              const title = pick(v.title, locale);
              return (
                <tr key={v.id}>
                  <td>
                    <Link href={`/videos/${v.id}`} className="flex items-center gap-3 hover:underline">
                      <span className="relative h-11 w-[72px] shrink-0 overflow-hidden rounded-[8px] bg-panel-soft">
                        <Photo src={v.poster} alt="" fill sizes="72px" className="object-cover" />
                      </span>
                      <span className="line-clamp-2 max-w-[300px] break-words">{title}</span>
                    </Link>
                  </td>
                  <td translate="no">{userOf(db, v.userId)?.name}</td>
                  <td className="num whitespace-nowrap">{fmtDate(v.createdAt, locale)}</td>
                  <td className="num whitespace-nowrap">
                    {num(v.views, locale)} / {num(likesOf(db, v.id), locale)} / {num(v.comments.length, locale)}
                  </td>
                  <td>
                    <Pill tone={v.hidden ? "neutral" : "good"}>{t(v.hidden ? "status_HIDDEN" : "status_ACTIVE")}</Pill>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <DButton variant="quiet" onClick={() => act(() => hideVideo(v.id, !v.hidden), t("saved"))} aria-label={`${t(v.hidden ? "show" : "hide")}: ${title}`}>
                        {t(v.hidden ? "show" : "hide")}
                      </DButton>
                      <DButton variant="quiet" onClick={() => setToDelete(v)} aria-label={`${tc("delete")}: ${title}`}>
                        <Icon name="trash" size={16} />
                      </DButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        </Card>
      )}
      {toDelete && (
        <Confirm
          title={tv("deleteAsk")}
          text={pick(toDelete.title, locale)}
          action={tc("delete")}
          onClose={() => setToDelete(null)}
          onYes={() => {
            act(() => deleteVideo(toDelete.id), tv("deleted"));
            setToDelete(null);
          }}
        />
      )}
    </>
  );
}
