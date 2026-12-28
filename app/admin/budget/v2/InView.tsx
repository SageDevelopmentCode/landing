"use client";

import { BarChart3, ListTree, Users } from "lucide-react";
import { familyRows, isIn, sumCents, totalsBy } from "@/app/lib/budget/money-v2/analyze";
import { STREAMS } from "@/app/lib/budget/money-v2/chart-of-accounts";
import { EmptyState } from "@/app/parent/_garden/states";
import { Panel, Rise } from "../../_garden/kit";
import { RankedBars } from "./charts/RankedBars";
import { TimeChart } from "./charts/TimeChart";
import { Delta, Tile, iconTint, monthPoints, type ViewProps } from "./viewParts";
import { IN_COLOR, STREAM_COLOR, percent, plural, usd } from "./theme";

export function InView(v: ViewProps) {
  const income = v.period.filter(isIn);
  const total = sumCents(income);
  if (income.length === 0) {
    return <EmptyState emoji="💳" title="No payments here yet" body={`Nothing came in during ${v.label}.`} />;
  }

  const families = familyRows(v.period);
  const before = v.previous ? familyRows(v.previous.entries) : null;
  const top5 = sumCents(families.slice(0, 5));
  const streams = STREAMS.filter((s) => v.summary.streams[s.id] !== 0).sort((a, b) => v.summary.streams[b.id] - v.summary.streams[a.id]);
  const usedStreams = STREAMS.filter((s) => v.rows.some((r) => r.streams[s.id] > 0));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Money in" value={usd(total)} onSelect={() => v.open({ title: "Money in", note: v.label, icon: "💚", match: isIn })}>
          {v.previous ? <Delta now={total} before={v.previous.summary.moneyIn} better="up" versus={v.previous.label} /> : plural(income.length, "payment")}
        </Tile>
        <Tile label="Paying families" value={families.length.toLocaleString("en-US")}>
          {before && v.previous ? `${before.length} in ${v.previous.label}` : plural(income.length, "payment")}
        </Tile>
        <Tile label="Average per family" value={usd(total / families.length)}>
          {v.months.length > 1 ? "Across the whole period" : "This month"}
        </Tile>
        <Tile label="From the top 5 families" value={percent(top5, total)}>
          {usd(top5)} of {usd(total)}
        </Tile>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Panel id="v2-streams" title="Where it came from" icon={<ListTree className="h-5 w-5" />}>
          <RankedBars
            label="Revenue streams, largest first"
            color={IN_COLOR}
            total={total}
            rows={streams.map((s) => {
              const types = [...totalsBy(income.filter((e) => e.stream === s.id), (e) => e.typeLabel)].sort((a, b) => b[1] - a[1]);
              return {
                key: s.id,
                label: `${s.emoji} ${s.label}`,
                cents: v.summary.streams[s.id],
                color: STREAM_COLOR[s.id],
                detail: types.map(([label, cents]) => `${label} ${usd(cents)}`).join(" · "),
                onSelect: () => v.open({ title: s.label, note: v.label, icon: s.emoji, match: (e) => e.kind === "in" && e.stream === s.id }),
              };
            })}
          />
        </Panel>
        <Panel id="v2-streams-month" title="Money in by month" icon={<BarChart3 className="h-5 w-5" />} tint={iconTint.sky}>
          <TimeChart
            label="Money in by stream and month"
            mode="stacked"
            height={300}
            series={usedStreams.map((s) => ({ id: s.id, label: s.label, color: STREAM_COLOR[s.id] }))}
            points={monthPoints(v.rows, v.months, (r) => r.streams).map((p) => ({ ...p, note: undefined }))}
            onSelect={v.onPickMonth}
          />
          <p className="mt-2 text-xs font-semibold text-[var(--sf-soft)]">Counted when it’s paid. Tuition paid ahead shows in the month it arrived, not the months it covers.</p>
        </Panel>
      </div>

      <Rise>
        <Panel id="v2-families" title="Who paid" icon={<Users className="h-5 w-5" />} tint={iconTint.lav} note={plural(families.length, "family", "families")}>
          <RankedBars
            label="Families, largest first"
            color={IN_COLOR}
            total={total}
            limit={10}
            rows={families.map((f) => ({
              key: f.key,
              label: f.name,
              cents: f.cents,
              detail: plural(f.count, "payment"),
              onSelect: () => v.open({ title: f.name, note: v.label, icon: "👪", match: (e) => e.kind === "in" && e.familyKey === f.key }),
            }))}
          />
        </Panel>
      </Rise>
    </div>
  );
}
