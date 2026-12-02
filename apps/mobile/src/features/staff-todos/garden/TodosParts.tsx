// Staff To-Dos UI: hero, person rail (one list per person + Everyone), the
// Overdue / Today / Upcoming / No date panels, the collapsible Completed panel
// and the to-do rows. Data and writes come from useStaffTodos; feedback from
// useTodosFeedback. See .claude/skills/sagefield-garden-mobile/staff.md.
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import {
  CountBadge,
  Garden,
  GardenAvatar,
  GardenEmpty,
  GardenErrorCard,
  GardenFonts,
  GardenIconButton,
  GardenRadii,
  GardenScreenHero,
  GardenSkeleton,
  GardenSpace,
  GardenTints,
  HandNote,
  MIN_TAP,
  Pill,
  PressableScale,
  gardenEnter,
  gardenLayout,
  gardenPopIn,
  gardenShadowSm,
} from "@/components/garden";
import { dueMeta, type Todo, type TodoGroup } from "../todoUtils";
import type { StaffTodos } from "../useStaffTodos";
import type { TodosFeedback } from "./useTodosFeedback";

const GUTTER = GardenSpace.gutter;

// ─── Hero ────────────────────────────────────────────────────────────────────
export function TodosHero({ fb }: { fb: TodosFeedback }) {
  return (
    <GardenScreenHero
      title="To-Dos"
      hideBack
      right={<GardenIconButton icon="add" tone="coral" label="New to-do" onPress={() => fb.openNew()} />}
    />
  );
}

// ─── Body ────────────────────────────────────────────────────────────────────
export function TodosBody({ t, fb }: { t: StaffTodos; fb: TodosFeedback }) {
  const reduce = useReducedMotion();

  if (!t.loaded) {
    if (t.loadError) {
      return (
        <View style={s.pad}>
          <GardenErrorCard title="We couldn't load to-dos" onRetry={() => void fb.retry()} retrying={fb.retrying} />
        </View>
      );
    }
    return <TodosSkeleton />;
  }

  const forName = t.selectedPerson ? t.selectedPerson.firstName : null;
  const isMe = !!t.selectedPerson && t.selectedPerson.id === t.userId;
  const hasOpen = t.groups.length > 0;

  return (
    <View>
      <PersonRail t={t} fb={fb} />

      <View style={[s.pad, s.noteRow]}>
        <HandNote size={17} color={Garden.sageDeep}>
          {t.openCount === 0
            ? "all clear ✓"
            : `${t.openCount} open${t.doneThisWeek ? ` · ${t.doneThisWeek} done this week` : ""}`}
        </HandNote>
      </View>

      {t.loadError ? (
        <View style={[s.pad, { marginBottom: 12 }]}>
          <GardenErrorCard title="Couldn't refresh to-dos" onRetry={() => void fb.retry()} retrying={fb.retrying} />
        </View>
      ) : null}

      <View style={[s.pad, { gap: 14 }]}>
        <QuickAddRow
          label={forName ? (isMe ? "Add a to-do for yourself…" : `Add a to-do for ${forName}…`) : "Add a to-do for anyone…"}
          onPress={() => fb.openNew()}
        />

        {hasOpen ? (
          t.groups.map((g, i) => (
            <Animated.View key={g.id} entering={reduce ? undefined : gardenEnter(i)} layout={reduce ? undefined : gardenLayout()}>
              <GroupPanel group={g} t={t} fb={fb} />
            </Animated.View>
          ))
        ) : (
          <GardenEmpty
            emoji="🌿"
            title="All caught up! 🌿"
            body={
              forName
                ? isMe
                  ? "Nothing on your list right now."
                  : `Nothing on ${forName}'s list right now.`
                : "Nobody has anything open right now."
            }
            actionLabel="Add a to-do"
            onAction={() => fb.openNew()}
          />
        )}

        {t.doneTodos.length > 0 ? <CompletedPanel t={t} fb={fb} /> : null}
      </View>
    </View>
  );
}

// ─── Person rail ─────────────────────────────────────────────────────────────
function PersonRail({ t, fb }: { t: StaffTodos; fb: TodosFeedback }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={s.rail}
    >
      <PersonChip
        label="Everyone"
        selected={t.selectedId === "all"}
        count={t.everyoneOpen}
        onPress={() => fb.selectPerson("all")}
        icon
      />
      {t.people.map((p) => (
        <PersonChip
          key={p.id}
          label={p.id === t.userId ? `${p.firstName} (you)` : p.firstName}
          shortLabel={p.firstName}
          name={p.name}
          uri={p.photoUrl}
          selected={t.selectedId === p.id}
          count={t.openCounts[p.id] ?? 0}
          onPress={() => fb.selectPerson(p.id)}
        />
      ))}
    </ScrollView>
  );
}

function PersonChip({
  label,
  shortLabel,
  name,
  uri,
  selected,
  count,
  onPress,
  icon,
}: {
  label: string;
  shortLabel?: string;
  name?: string;
  uri?: string | null;
  selected: boolean;
  count: number;
  onPress: () => void;
  icon?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      haptics={false}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${count} open`}
      style={s.chip}
    >
      <View style={[s.chipRing, selected && s.chipRingOn]}>
        {icon ? (
          <View style={[s.everyone, selected && { backgroundColor: GardenTints.sage.bg }]}>
            <Ionicons name="people" size={22} color={Garden.sageDeep} />
          </View>
        ) : (
          <GardenAvatar name={name} uri={uri} size={50} />
        )}
        <View style={s.chipBadge}>
          <CountBadge count={count} color={selected ? Garden.sageDeep : Garden.coralDeep} />
        </View>
      </View>
      <Text
        style={[s.chipLabel, selected && { color: Garden.sageDeep, fontFamily: GardenFonts.bodyHeavy }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
      >
        {shortLabel ?? label}
      </Text>
    </PressableScale>
  );
}

// ─── Quick add ───────────────────────────────────────────────────────────────
function QuickAddRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} pressedScale={0.98} accessibilityLabel={label.replace("…", "")} style={s.quickAdd}>
      <View style={s.quickPlus}>
        <Ionicons name="add" size={20} color={Garden.white} />
      </View>
      <Text style={s.quickText} numberOfLines={1} maxFontSizeMultiplier={1.35}>
        {label}
      </Text>
    </PressableScale>
  );
}

// ─── Panels ──────────────────────────────────────────────────────────────────
function GroupPanel({ group, t, fb }: { group: TodoGroup; t: StaffTodos; fb: TodosFeedback }) {
  const reduce = useReducedMotion();
  const tint = GardenTints[group.tint];
  return (
    <View style={s.panel}>
      <View style={s.panelHead} accessibilityRole="header">
        <View style={[s.dot, { backgroundColor: group.tint === "butter" ? Garden.butterDeep : tint.fg }]} />
        <Text style={s.panelTitle} maxFontSizeMultiplier={1.35}>
          {group.title}
        </Text>
        <Text style={s.panelCount} maxFontSizeMultiplier={1.3}>
          {group.items.length}
        </Text>
      </View>
      {group.items.map((todo, i) => (
        <Animated.View key={todo.id} layout={reduce ? undefined : gardenLayout()}>
          {i > 0 ? <View style={s.divider} /> : null}
          <TodoRowView todo={todo} t={t} fb={fb} />
        </Animated.View>
      ))}
    </View>
  );
}

function CompletedPanel({ t, fb }: { t: StaffTodos; fb: TodosFeedback }) {
  const reduce = useReducedMotion();
  const open = t.showDone;
  return (
    <View style={s.panel}>
      <PressableScale
        onPress={t.toggleShowDone}
        haptics="select"
        pressedScale={0.99}
        accessibilityLabel={`Completed, ${t.doneTodos.length}. ${open ? "Hide" : "Show"}`}
        accessibilityState={{ expanded: open }}
        style={[s.panelHead, { minHeight: MIN_TAP }]}
      >
        <Ionicons name="checkmark-done" size={16} color={Garden.sageDeep} />
        <Text style={s.panelTitle} maxFontSizeMultiplier={1.35}>
          Completed
        </Text>
        <Text style={s.panelCount} maxFontSizeMultiplier={1.3}>
          {t.doneTodos.length}
        </Text>
        <View style={{ flex: 1 }} />
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={Garden.muted} />
      </PressableScale>
      {open
        ? t.doneTodos.map((todo, i) => (
            <Animated.View
              key={todo.id}
              entering={reduce ? undefined : gardenEnter(i, { step: 25 })}
              layout={reduce ? undefined : gardenLayout()}
            >
              {i > 0 ? <View style={s.divider} /> : null}
              <TodoRowView todo={todo} t={t} fb={fb} />
            </Animated.View>
          ))
        : null}
    </View>
  );
}

// ─── Row ─────────────────────────────────────────────────────────────────────
function TodoRowView({ todo, t, fb }: { todo: Todo; t: StaffTodos; fb: TodosFeedback }) {
  const reduce = useReducedMotion();
  const done = !!todo.completedAt;
  const saving = !!t.pending[todo.id];
  const showAssignee = t.selectedId === "all";
  const assignee = t.userInfo(todo.assigneeId);
  const siblings = t.siblingsOf(todo);
  const due = todo.dueDate && !done ? dueMeta(todo.dueDate, t.today) : null;
  const byMe = todo.createdBy === t.userId;
  const creator = byMe ? "you" : t.userName(todo.createdBy);
  const doneBy = todo.completedBy ? (todo.completedBy === t.userId ? "you" : t.userName(todo.completedBy)) : null;
  const highlighted = t.highlightId === todo.id;

  const a11y = [
    todo.title,
    todo.isPrivate ? "private" : null,
    todo.isPriority ? "priority" : null,
    due?.a11y,
    showAssignee && assignee ? `for ${assignee.firstName}` : null,
    done ? (doneBy ? `done by ${doneBy}` : "done") : `added by ${creator}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <View style={[s.row, highlighted && { backgroundColor: GardenTints.butter.bg }]}>
      <Pressable
        onPress={() => void fb.toggle(todo)}
        disabled={saving}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, busy: saving }}
        accessibilityLabel={`${todo.title}${assignee && showAssignee ? `, for ${assignee.firstName}` : ""}`}
        accessibilityHint={done ? "Marks as not done" : "Marks as done"}
        style={s.checkHit}
      >
        <View
          style={[
            s.check,
            todo.isPriority && !done && { borderColor: Garden.coralDeep },
            done && { backgroundColor: Garden.sage, borderColor: Garden.sage },
            saving && { opacity: 0.6 },
          ]}
        >
          {done ? (
            <Animated.View entering={reduce ? undefined : gardenPopIn()}>
              <Ionicons name="checkmark" size={16} color={Garden.white} />
            </Animated.View>
          ) : null}
        </View>
      </Pressable>

      <PressableScale
        onPress={() => void fb.openTodo(todo)}
        onLongPress={() => fb.openActions(todo)}
        delayLongPress={320}
        pressedScale={0.99}
        haptics={false}
        accessibilityLabel={a11y}
        accessibilityHint={t.canEdit(todo) ? "Opens to edit. Long press for more options" : "Opens details"}
        style={s.rowMain}
      >
        <Text
          style={[s.title, done && s.titleDone]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.4}
        >
          {todo.title}
        </Text>
        {todo.notes ? (
          <Text style={s.notes} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {todo.notes}
          </Text>
        ) : null}

        <View style={s.meta}>
          {todo.isPrivate ? <Pill tint="lav">🔒 Private</Pill> : null}
          {todo.isPriority && !done ? (
            <Pill tint="coral">🚩 Priority</Pill>
          ) : null}
          {due ? (
            due.tint ? (
              <Pill tint={due.tint}>{due.label}</Pill>
            ) : (
              <View style={s.dueText}>
                <Ionicons name="calendar-outline" size={12} color={Garden.soft} />
                <Text style={s.metaText} maxFontSizeMultiplier={1.3}>
                  {due.label}
                </Text>
              </View>
            )
          ) : null}
          <View style={s.byline}>
            {!done ? <GardenAvatar name={t.userInfo(todo.createdBy)?.name} uri={t.userInfo(todo.createdBy)?.photoUrl} size={18} style={s.tinyAvatar} /> : null}
            <Text style={s.metaText} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {done ? (doneBy ? `Done by ${doneBy}` : "Done") : `Added by ${creator}`}
            </Text>
          </View>
        </View>

        {siblings.length > 0 && !showAssignee ? (
          <Text style={s.also} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {`also: ${siblings.map((x) => t.userName(x.assigneeId)).join(", ")}`}
          </Text>
        ) : null}
      </PressableScale>

      {showAssignee && assignee ? (
        <View style={s.assignee}>
          <GardenAvatar name={assignee.name} uri={assignee.photoUrl} size={30} />
          <Text style={s.assigneeName} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {todo.assigneeId === t.userId ? "You" : assignee.firstName}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// ─── Skeleton ────────────────────────────────────────────────────────────────
function TodosSkeleton() {
  return (
    <View accessibilityLabel="Loading to-dos" accessible>
      <View style={s.rail}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={[s.chip, { gap: 8 }]}>
            <GardenSkeleton width={56} height={56} radius={28} />
            <GardenSkeleton width={44} height={10} />
          </View>
        ))}
      </View>
      <View style={[s.pad, { gap: 14, marginTop: 14 }]}>
        <GardenSkeleton width="100%" height={52} radius={GardenRadii.md} />
        {[3, 2].map((n, i) => (
          <View key={i} style={[s.panel, { padding: 14, gap: 14 }]}>
            <GardenSkeleton width={90} height={14} />
            {Array.from({ length: n }, (_, j) => (
              <View key={j} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <GardenSkeleton width={24} height={24} radius={12} />
                <View style={{ flex: 1, gap: 6 }}>
                  <GardenSkeleton width="70%" height={14} />
                  <GardenSkeleton width="40%" height={10} />
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pad: { paddingHorizontal: GUTTER },
  noteRow: { marginTop: 2, marginBottom: 12 },
  rail: {
    flexDirection: "row",
    paddingHorizontal: GUTTER - 6,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 2,
  },
  chip: {
    width: 74,
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    minHeight: MIN_TAP,
  },
  chipRing: {
    borderRadius: 999,
    padding: 2.5,
    borderWidth: 2.5,
    borderColor: "transparent",
  },
  chipRingOn: { borderColor: Garden.sage },
  everyone: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Garden.white,
    borderWidth: 1.5,
    borderColor: Garden.line,
    alignItems: "center",
    justifyContent: "center",
  },
  chipBadge: { position: "absolute", top: -4, right: -6 },
  chipLabel: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 13,
    color: Garden.soft,
  },
  quickAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: GardenRadii.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#d9cdb9",
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  quickPlus: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Garden.coralDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  quickText: {
    flex: 1,
    fontFamily: GardenFonts.bodySemi,
    fontSize: 15,
    color: Garden.soft,
  },
  panel: {
    backgroundColor: Garden.white,
    borderRadius: GardenRadii.md + 2,
    borderWidth: 1,
    borderColor: Garden.line,
    ...gardenShadowSm,
  },
  panelHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  panelTitle: {
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 15,
    color: Garden.ink,
  },
  panelCount: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 14,
    color: Garden.muted,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Garden.line,
    marginLeft: 56,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    minHeight: 66,
    paddingRight: 12,
    paddingVertical: 4,
    borderRadius: GardenRadii.md,
  },
  checkHit: {
    width: 52,
    minHeight: MIN_TAP + 8,
    alignItems: "center",
    justifyContent: "center",
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#c9bfae",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Garden.white,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    gap: 3,
  },
  title: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: Garden.ink,
  },
  titleDone: {
    color: Garden.muted,
    textDecorationLine: "line-through",
  },
  notes: {
    fontFamily: GardenFonts.body,
    fontSize: 13.5,
    color: Garden.soft,
  },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  dueText: { flexDirection: "row", alignItems: "center", gap: 4 },
  byline: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  tinyAvatar: { borderWidth: 1 },
  metaText: {
    fontFamily: GardenFonts.bodySemi,
    fontSize: 12.5,
    color: Garden.muted,
  },
  also: {
    fontFamily: GardenFonts.bodySemi,
    fontSize: 12.5,
    color: Garden.muted,
    marginTop: 2,
  },
  assignee: {
    alignItems: "center",
    gap: 2,
    paddingTop: 12,
    width: 54,
  },
  assigneeName: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 11,
    color: Garden.soft,
  },
});
