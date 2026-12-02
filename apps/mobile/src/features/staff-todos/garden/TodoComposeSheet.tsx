// One sheet for a new to-do, editing one (creator / super admin), and a
// read-only detail view (everyone else). Mounted once by TodosChrome along with
// the long-press action menu. The sheet stays open when a save fails; an
// unsaved new draft is kept if the sheet is closed, so nothing typed is lost.
//
// Layout (Reminders-style): a compose card (title + notes), one scrollable
// "Assign to" row, and a details card (due date, priority), with the primary
// action pinned in the footer.
//
// The fields are plain TextInputs, not BottomSheetTextInput: with that one
// focused, the first tap on the footer's Add button was swallowed (only the
// second tap saved). keyboardBehavior="interactive" still lifts the sheet.
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetFooterProps,
} from "@gorhom/bottom-sheet";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { ScrollView as GHScrollView } from "react-native-gesture-handler";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Display,
  Garden,
  GardenActionSheet,
  GardenAvatar,
  GardenButton,
  GardenDateField,
  GardenFonts,
  GardenHintBox,
  GardenIconButton,
  GardenRadii,
  GardenTints,
  HandNote,
  MIN_TAP,
  Pill,
  PressableScale,
  gardenPopIn,
  gardenSheetChrome,
  gardenShadowSm,
  haptic,
  localDateKey,
  type GardenTint,
} from "@/components/garden";
import { joinNames } from "../todoPeople";
import { dueMeta, type Todo } from "../todoUtils";
import type { StaffTodos, TodoDraft } from "../useStaffTodos";
import type { TodosFeedback } from "./useTodosFeedback";

const SUCCESS_HOLD_MS = 650;
const SIDE = 18;

const EMPTY_DRAFT: TodoDraft = {
  title: "",
  notes: "",
  dueDate: "",
  isPriority: false,
  isPrivate: false,
  assigneeIds: [],
};

function draftFrom(todo: Todo, assigneeIds: string[]): TodoDraft {
  return {
    title: todo.title,
    notes: todo.notes ?? "",
    dueDate: todo.dueDate ?? "",
    isPriority: todo.isPriority,
    isPrivate: todo.isPrivate,
    assigneeIds,
  };
}

function addDays(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  return localDateKey(new Date(y, m - 1, d + n, 12));
}

/** "Fri, Dec 5" for a local YYYY-MM-DD key. */
function shortDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

export function TodosChrome({ t, fb }: { t: StaffTodos; fb: TodosFeedback }) {
  return (
    <>
      <TodoComposeSheet t={t} fb={fb} />
      <GardenActionSheet ref={t.actionsRef} />
    </>
  );
}

function TodoComposeSheet({ t, fb }: { t: StaffTodos; fb: TodosFeedback }) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const mode = t.composeMode;
  const todo = t.composeTodo;

  const [draft, setDraft] = useState<TodoDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [focused, setFocused] = useState<"title" | "notes" | null>(null);
  const savingRef = useRef(false);
  const newDraftRef = useRef<TodoDraft>(EMPTY_DRAFT);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesRef = useRef<TextInput>(null);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // Fill the form each time the sheet is opened for something. Assignee checks
  // come from the full batch (including copies the list hides after 30 days),
  // one id per person.
  const batch = todo ? (t.composeBatch?.length ? t.composeBatch : [todo]) : [];
  const batchIds = todo ? [...new Set([todo.assigneeId, ...batch.map((x) => x.assigneeId)])] : [];
  const batchKey = batchIds.join(",");
  useEffect(() => {
    setError(null);
    setSaved(false);
    if (mode === "new") {
      const kept = newDraftRef.current;
      // A kept private draft only takes super admins from the preset: anyone
      // else would be selected but hidden (pickable narrows), and create
      // rejects them. kept.assigneeIds is already narrowed by togglePrivate.
      const allowed = kept.isPrivate ? new Set(t.privatePeople.map((p) => p.id)) : null;
      const preset = allowed ? t.composePreset.filter((id) => allowed.has(id)) : t.composePreset;
      setDraft({ ...kept, assigneeIds: preset.length ? preset : kept.assigneeIds });
    } else if (todo) {
      setDraft(draftFrom(todo, batchKey ? batchKey.split(",") : [todo.assigneeId]));
    }
    // composePreset is a fresh array on every openNew, so this runs per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, todo, t.composePreset, batchKey]);

  const patch = (p: Partial<TodoDraft>) => {
    setError(null);
    setDraft((d) => {
      const next = { ...d, ...p };
      if (mode === "new") newDraftRef.current = next;
      return next;
    });
  };

  const togglePrivate = () => {
    haptic.select();
    const on = !draft.isPrivate;
    if (!on) return patch({ isPrivate: false });
    const allowed = new Set(t.privatePeople.map((p) => p.id));
    patch({ isPrivate: true, assigneeIds: draft.assigneeIds.filter((id) => allowed.has(id)) });
  };

  const togglePerson = (id: string) => {
    haptic.select();
    const has = draft.assigneeIds.includes(id);
    patch({ assigneeIds: has ? draft.assigneeIds.filter((x) => x !== id) : [...draft.assigneeIds, id] });
  };

  // A private to-do can only go to super admins, so the chips narrow to them.
  const pickable = draft.isPrivate ? t.privatePeople : t.people;
  const allIds = pickable.map((p) => p.id);
  const allOn = allIds.length > 0 && allIds.every((id) => draft.assigneeIds.includes(id));
  const toggleAll = () => {
    haptic.select();
    patch({ assigneeIds: allOn ? [] : allIds });
  };

  const submit = useCallback(async () => {
    if (savingRef.current || saved) return;
    if (!draft.title.trim()) {
      haptic.warning();
      setError("Give the to-do a name.");
      return;
    }
    if (!draft.assigneeIds.length) {
      haptic.warning();
      setError("Pick at least one person.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    // batchKey is the assignee list the form was filled from, so the save only
    // removes people unchecked here, not ones another admin added meanwhile.
    const ok =
      mode === "edit" && todo
        ? await fb.save(todo, draft, batchKey ? batchKey.split(",") : [todo.assigneeId])
        : await fb.create(draft);
    savingRef.current = false;
    setSaving(false);
    if (!ok) return; // the sheet stays open; the toast explains
    if (mode === "new") newDraftRef.current = EMPTY_DRAFT;
    setSaved(true);
    closeTimer.current = setTimeout(() => t.closeCompose(), SUCCESS_HOLD_MS);
  }, [draft, mode, todo, fb, t, saved, batchKey]);

  const n = draft.assigneeIds.length;
  const primaryLabel = mode === "edit" ? "Save changes" : n > 1 ? `Add for ${n} people` : "Add to-do";
  const isView = mode === "view";

  // Handwritten live summary under the title (feedback only).
  const summary = (() => {
    if (n === 0) return "pick who it's for ↓";
    const who = (() => {
      if (n === 1 && draft.assigneeIds[0] === t.userId) return "just for you";
      if (allOn && n > 2) return "for everyone";
      const ordered = [...draft.assigneeIds].sort((a, b) => (a === t.userId ? -1 : b === t.userId ? 1 : 0));
      return `for ${joinNames(ordered.map((id) => (id === t.userId ? "you" : t.userName(id))))}`;
    })();
    return draft.isPrivate ? `${who} · private` : who;
  })();

  const renderFooter = (props: BottomSheetFooterProps) => (
    <BottomSheetFooter {...props} bottomInset={0}>
      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {isView && todo ? (
          <GardenButton
            label={todo.completedAt ? "Mark as not done" : "Mark as done"}
            tone={todo.completedAt ? "outline" : "sage"}
            icon={todo.completedAt ? "refresh" : "checkmark"}
            onPress={() => {
              t.closeCompose();
              void fb.toggle(todo);
            }}
            fullWidth
          />
        ) : (
          <GardenButton
            label={primaryLabel}
            tone="coral"
            iconRight={mode === "edit" ? "checkmark" : "add"}
            loading={saving}
            loadingLabel="Saving…"
            success={saved}
            successLabel={mode === "edit" ? "Saved" : "Added"}
            onPress={() => void submit()}
            fullWidth
          />
        )}
      </View>
    </BottomSheetFooter>
  );

  return (
    <BottomSheetModal
      ref={t.composeRef}
      {...gardenSheetChrome}
      snapPoints={["82%", "94%"]}
      enableDynamicSizing={false}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      footerComponent={renderFooter}
      onDismiss={() => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        setSaved(false);
        setFocused(null);
      }}
    >
      <BottomSheetScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <Display size={26}>{mode === "new" ? "New to-do" : mode === "edit" ? "Edit to-do" : "To-do"}</Display>
            {!isView ? (
              <HandNote size={17} color={Garden.sageDeep}>
                {summary}
              </HandNote>
            ) : null}
          </View>
          <GardenIconButton icon="close" label="Close" onPress={t.closeCompose} />
        </View>

        {isView && todo ? <TodoDetail todo={todo} t={t} /> : renderForm()}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );

  function renderForm() {
    const today = t.today;
    const tomorrow = addDays(today, 1);
    const siblingsCount = todo ? batch.filter((x) => x.id !== todo.id).length : 0;
    const due = draft.dueDate;
    const custom = !!due && due !== today && due !== tomorrow;
    const dueValue = due ? dueMeta(due, today).label : "None";
    return (
      <View style={{ gap: 22 }}>
        {/* ── Compose card ─────────────────────────────────── */}
        <View style={[s.card, focused && s.cardFocused]}>
          <TextInput
            value={draft.title}
            onChangeText={(v) => patch({ title: v.replace(/\n/g, " ") })}
            placeholder="What needs doing?"
            placeholderTextColor={Garden.muted}
            autoFocus={mode === "new"}
            multiline
            submitBehavior="submit"
            returnKeyType="next"
            onSubmitEditing={() => notesRef.current?.focus()}
            onFocus={() => setFocused("title")}
            onBlur={() => setFocused((f) => (f === "title" ? null : f))}
            maxLength={200}
            maxFontSizeMultiplier={1.35}
            accessibilityLabel="To-do"
            style={s.titleInput}
          />
          <View style={s.hairline} />
          <View style={s.notesRow}>
            <Ionicons name="reorder-three-outline" size={18} color={Garden.muted} style={{ marginTop: 2 }} />
            <TextInput
              ref={notesRef}
              value={draft.notes}
              onChangeText={(v) => patch({ notes: v })}
              placeholder="Add notes"
              placeholderTextColor={Garden.muted}
              multiline
              onFocus={() => setFocused("notes")}
              onBlur={() => setFocused((f) => (f === "notes" ? null : f))}
              maxLength={2000}
              maxFontSizeMultiplier={1.35}
              accessibilityLabel="Notes (optional)"
              style={s.notesInput}
            />
          </View>
        </View>

        {/* ── Assign to: one scrollable row ────────────────── */}
        <View style={{ gap: 10 }}>
          <View style={s.labelRow}>
            <Text style={s.label} maxFontSizeMultiplier={1.35}>
              Assign to
            </Text>
            {n > 0 ? (
              <Animated.View entering={reduce ? undefined : gardenPopIn()}>
                <Pill tint="sage">{n === 1 ? "1 person" : `${n} people`}</Pill>
              </Animated.View>
            ) : null}
          </View>
          <GHScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={s.assignScroll}
            contentContainerStyle={s.assignRow}
          >
            <AssignChip label="Everyone" icon="people" on={allOn} onPress={toggleAll} />
            {pickable.map((p) => (
              <AssignChip
                key={p.id}
                label={p.id === t.userId ? "Me" : p.firstName}
                a11yLabel={p.id === t.userId ? `${p.name} (you)` : p.name}
                name={p.name}
                uri={p.photoUrl}
                on={draft.assigneeIds.includes(p.id)}
                onPress={() => togglePerson(p.id)}
              />
            ))}
          </GHScrollView>
          {n > 1 ? (
            <Text style={s.helper} maxFontSizeMultiplier={1.35}>
              Each person gets their own copy to check off.
            </Text>
          ) : null}
        </View>

        {/* ── Details card ─────────────────────────────────── */}
        <View style={s.card}>
          <View style={s.detailBlock}>
            <View style={s.rowHead}>
              <IconSquare icon="calendar-outline" tint="sky" />
              <Text style={s.rowLabel} maxFontSizeMultiplier={1.35}>
                Due date
              </Text>
              <Text
                style={[s.rowValue, !!due && { color: Garden.sageDeep }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {dueValue}
              </Text>
            </View>
            <View style={s.chipRow}>
              <DateChip label="None" on={!due} onPress={() => patch({ dueDate: "" })} />
              <DateChip label="Today" on={due === today} onPress={() => patch({ dueDate: today })} />
              <DateChip label="Tomorrow" on={due === tomorrow} onPress={() => patch({ dueDate: tomorrow })} />
              <GardenDateField
                value={due}
                onChange={(v) => patch({ dueDate: v })}
                modalTitle="Due date"
                allowClear
                shortcuts="future"
                minYear={new Date().getFullYear() - 1}
                maxYear={new Date().getFullYear() + 2}
                renderTrigger={(open) => (
                  <DateChip
                    label={custom ? shortDate(due) : "Pick…"}
                    icon="calendar-outline"
                    on={custom}
                    onPress={open}
                    haptics={false}
                    a11yHint="Opens a date picker"
                  />
                )}
              />
            </View>
          </View>

          <View style={s.hairline} />

          <PressableScale
            onPress={() => {
              haptic.select();
              patch({ isPriority: !draft.isPriority });
            }}
            haptics={false}
            pressedScale={0.99}
            accessibilityRole="switch"
            accessibilityState={{ checked: draft.isPriority }}
            accessibilityLabel="Priority"
            accessibilityHint="Priority to-dos sort to the top"
            style={s.priorityRow}
          >
            <IconSquare icon={draft.isPriority ? "flag" : "flag-outline"} tint="coral" />
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={s.rowTitle} maxFontSizeMultiplier={1.35}>
                Priority
              </Text>
              <Text style={s.helper} maxFontSizeMultiplier={1.3}>
                Sorts to the top
              </Text>
            </View>
            <View style={[s.track, draft.isPriority && s.trackOn]}>
              <View style={[s.knob, draft.isPriority && s.knobOn]} />
            </View>
          </PressableScale>

          {t.isSuperAdmin ? (
            <>
              <View style={s.hairline} />
              <PressableScale
                onPress={togglePrivate}
                haptics={false}
                pressedScale={0.99}
                accessibilityRole="switch"
                accessibilityState={{ checked: draft.isPrivate }}
                accessibilityLabel="Private"
                accessibilityHint="Only super admins can see a private to-do"
                style={s.priorityRow}
              >
                <IconSquare icon={draft.isPrivate ? "lock-closed" : "lock-open-outline"} tint="lav" />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={s.rowTitle} maxFontSizeMultiplier={1.35}>
                    Private
                  </Text>
                  <Text style={s.helper} maxFontSizeMultiplier={1.3}>
                    Only super admins can see it
                  </Text>
                </View>
                <View style={[s.track, draft.isPrivate && s.trackPrivate]}>
                  <View style={[s.knob, draft.isPrivate && s.knobOn]} />
                </View>
              </PressableScale>
            </>
          ) : null}
        </View>

        {mode === "edit" && siblingsCount > 0 ? (
          <GardenHintBox icon="people-outline">Changes apply to everyone&apos;s copy.</GardenHintBox>
        ) : null}

        {error ? (
          <Animated.View entering={FadeIn.duration(160)} style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle" size={18} color="#8a5a00" />
            <Text style={s.errorText}>{error}</Text>
          </Animated.View>
        ) : null}
      </View>
    );
  }
}

// ─── Pieces ──────────────────────────────────────────────────────────────────
function IconSquare({ icon, tint }: { icon: IoniconName; tint: GardenTint }) {
  const t = GardenTints[tint];
  return (
    <View style={[s.iconSquare, { backgroundColor: t.bg }]} accessibilityElementsHidden importantForAccessibility="no">
      <Ionicons name={icon} size={17} color={t.fg} />
    </View>
  );
}

function AssignChip({
  label,
  a11yLabel,
  name,
  uri,
  icon,
  on,
  onPress,
}: {
  label: string;
  a11yLabel?: string;
  name?: string;
  uri?: string | null;
  icon?: IoniconName;
  on: boolean;
  onPress: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <PressableScale
      onPress={onPress}
      haptics={false}
      pressedScale={0.95}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={a11yLabel ?? label}
      style={s.assignChip}
    >
      <View style={[s.assignRing, on && s.assignRingOn]}>
        {icon ? (
          <View style={[s.everyone, on && { backgroundColor: Garden.sage, borderColor: Garden.sage }]}>
            <Ionicons name={icon} size={22} color={on ? Garden.white : Garden.sageDeep} />
          </View>
        ) : (
          <GardenAvatar name={name} uri={uri} size={50} />
        )}
        {on && !icon ? (
          <Animated.View entering={reduce ? undefined : gardenPopIn()} style={s.assignCheck}>
            <Ionicons name="checkmark" size={12} color={Garden.white} />
          </Animated.View>
        ) : null}
      </View>
      <Text
        style={[s.assignName, on && { color: Garden.sageDeep, fontFamily: GardenFonts.bodyHeavy }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

function DateChip({
  label,
  on,
  onPress,
  icon,
  haptics = true,
  a11yHint,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  icon?: IoniconName;
  haptics?: boolean;
  a11yHint?: string;
}) {
  return (
    <PressableScale
      onPress={() => {
        if (haptics) haptic.select();
        onPress();
      }}
      haptics={false}
      accessibilityRole="radio"
      accessibilityState={{ selected: on, checked: on }}
      accessibilityLabel={label.replace("…", "")}
      accessibilityHint={a11yHint}
      hitSlop={4}
      style={[s.dateChip, on && s.dateChipOn]}
    >
      {icon ? <Ionicons name={icon} size={14} color={on ? Garden.white : Garden.soft} /> : null}
      <Text style={[s.dateChipText, on && { color: Garden.white }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </PressableScale>
  );
}

// ─── Read-only detail (not the creator) ─────────────────────────────────────
function TodoDetail({ todo, t }: { todo: Todo; t: StaffTodos }) {
  const loaded = t.composeBatch?.length ? t.composeBatch : [todo, ...t.siblingsOf(todo)];
  const assignees = [todo, ...loaded.filter((a) => a.id !== todo.id)];
  const creator = t.userInfo(todo.createdBy);
  const due = todo.dueDate ? dueMeta(todo.dueDate, t.today) : null;
  const added = new Date(todo.createdAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return (
    <View style={{ gap: 22 }}>
      <View style={s.card}>
        <View style={s.detailTitleBlock}>
          <Text style={[s.detailTitle, todo.completedAt && s.detailDone]} maxFontSizeMultiplier={1.4}>
            {todo.title}
          </Text>
          {todo.isPrivate || todo.isPriority || due || todo.completedAt ? (
            <View style={s.chipRow}>
              {todo.isPrivate ? <Pill tint="lav">🔒 Private</Pill> : null}
              {todo.isPriority ? <Pill tint="coral">🚩 Priority</Pill> : null}
              {due ? <Pill tint={due.tint ?? "sky"}>{due.label}</Pill> : null}
              {todo.completedAt ? <Pill tint="sage">Done ✓</Pill> : null}
            </View>
          ) : null}
        </View>
        {todo.notes ? (
          <>
            <View style={s.hairline} />
            <View style={s.notesRow}>
              <Ionicons name="reorder-three-outline" size={18} color={Garden.muted} style={{ marginTop: 2 }} />
              <Text style={[s.notesInput, { paddingVertical: 0 }]} maxFontSizeMultiplier={1.4}>
                {todo.notes}
              </Text>
            </View>
          </>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.label} maxFontSizeMultiplier={1.35}>
          Assigned to
        </Text>
        <View style={s.card}>
          {assignees.map((a, i) => {
            const info = t.userInfo(a.assigneeId);
            return (
              <View key={a.id}>
                {i > 0 ? <View style={s.hairline} /> : null}
                <View style={s.personRow}>
                  <GardenAvatar name={info?.name} uri={info?.photoUrl} size={32} />
                  <Text style={s.personName} numberOfLines={1} maxFontSizeMultiplier={1.35}>
                    {a.assigneeId === t.userId ? "You" : (info?.firstName ?? "Staff")}
                  </Text>
                  {a.completedAt ? <Pill tint="sage">Done ✓</Pill> : <Pill tint="butter">Open</Pill>}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={s.addedRow}>
        <GardenAvatar name={creator?.name} uri={creator?.photoUrl} size={24} />
        <Text style={s.helper} maxFontSizeMultiplier={1.35}>
          {`Added by ${todo.createdBy === t.userId ? "you" : (creator?.firstName ?? "staff")} · ${added}`}
        </Text>
      </View>
      <GardenHintBox icon="lock-closed-outline">
        Only the person who added this to-do can edit or delete it.
      </GardenHintBox>
    </View>
  );
}

const s = StyleSheet.create({
  content: {
    paddingHorizontal: SIDE,
    paddingTop: 2,
    paddingBottom: 140,
    gap: 18,
  },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  footer: {
    paddingHorizontal: SIDE,
    paddingTop: 12,
    backgroundColor: Garden.cream,
    borderTopWidth: 1,
    borderTopColor: Garden.line,
  },
  card: {
    backgroundColor: Garden.white,
    borderRadius: GardenRadii.md,
    borderWidth: 1.5,
    borderColor: Garden.line,
    ...gardenShadowSm,
  },
  cardFocused: { borderColor: Garden.sage },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Garden.line,
    marginHorizontal: 16,
  },
  titleInput: {
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 18,
    lineHeight: 24,
    color: Garden.ink,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    minHeight: 56,
  },
  notesRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  notesInput: {
    flex: 1,
    fontFamily: GardenFonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: Garden.soft,
    minHeight: 44,
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: "top",
  },
  label: {
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 15,
    color: Garden.ink,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 26,
  },
  helper: {
    fontFamily: GardenFonts.bodySemi,
    fontSize: 12.5,
    color: Garden.muted,
  },
  // Full-bleed so chips scroll edge to edge, while lining up with the content.
  assignScroll: { marginHorizontal: -SIDE },
  assignRow: {
    paddingHorizontal: SIDE - 4,
    gap: 4,
  },
  assignChip: {
    width: 70,
    alignItems: "center",
    gap: 6,
    paddingVertical: 2,
    minHeight: MIN_TAP,
  },
  assignRing: {
    borderRadius: 999,
    padding: 2.5,
    borderWidth: 2.5,
    borderColor: "transparent",
  },
  assignRingOn: { borderColor: Garden.sage },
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
  assignCheck: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Garden.sage,
    borderWidth: 2,
    borderColor: Garden.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  assignName: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 13,
    color: Garden.soft,
  },
  detailBlock: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 12,
  },
  rowHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconSquare: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 15,
    color: Garden.ink,
  },
  rowLabel: {
    flex: 1,
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 15,
    color: Garden.ink,
  },
  rowValue: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 14,
    color: Garden.muted,
    maxWidth: "45%",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  dateChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: GardenRadii.pill,
    backgroundColor: Garden.cream,
    borderWidth: 1.5,
    borderColor: Garden.line,
  },
  dateChipOn: { backgroundColor: Garden.sage, borderColor: Garden.sage },
  dateChipText: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 13,
    color: Garden.ink,
  },
  priorityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 14,
  },
  track: {
    width: 46,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#e5dccd",
    padding: 3,
  },
  trackOn: { backgroundColor: Garden.coralDeep },
  trackPrivate: { backgroundColor: GardenTints.lav.fg },
  knob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Garden.white,
  },
  knobOn: { transform: [{ translateX: 18 }] },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: GardenRadii.sm,
    backgroundColor: GardenTints.butter.bg,
  },
  errorText: {
    flex: 1,
    fontFamily: GardenFonts.bodyBold,
    fontSize: 14,
    color: "#8a5a00",
  },
  detailTitleBlock: {
    padding: 16,
    gap: 10,
  },
  detailTitle: {
    fontFamily: GardenFonts.bodyHeavy,
    fontSize: 18,
    lineHeight: 24,
    color: Garden.ink,
  },
  detailDone: { color: Garden.muted, textDecorationLine: "line-through" },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  personName: {
    flex: 1,
    fontFamily: GardenFonts.bodyBold,
    fontSize: 15,
    color: Garden.ink,
  },
  addedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
