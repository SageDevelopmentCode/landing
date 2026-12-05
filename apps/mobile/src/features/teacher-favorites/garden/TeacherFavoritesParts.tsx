// Garden UI for the Teacher Favorites screen (parent + staff): teacher picker
// rail, the selected teacher's header card (with Edit for staff who may edit
// it), favorite cards, "no thanks" and the "would make my day" sticky note.
// Data lives in useTeacherFavorites(). CardTitle and Chips are shared with the
// staff editor.
import {
  Display,
  Garden,
  GardenAvatar,
  GardenButton,
  GardenFonts,
  GardenHintBox,
  GardenRadii,
  GardenSkeleton,
  GardenSpace,
  GardenTints,
  HandNote,
  MIN_TAP,
  PressableScale,
  StickyNote,
  gardenCard,
  gardenEnter,
  haptic,
  type GardenTint,
} from "@/components/garden";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import {
  blankQuestionCount,
  cleanFavorites,
  firstNameOf,
  visibleFavoriteCategories,
  type TeacherFavorites,
  type VisibleCategory,
} from "../teacherFavorites";
import type { TeacherFavoritesState } from "../useTeacherFavorites";

const GUTTER = GardenSpace.gutter;

// ─────────────────────────────────────────────────────────────────────────────
// Teacher picker rail
// ─────────────────────────────────────────────────────────────────────────────
export function TeacherPicker({ f, selected: current }: { f: TeacherFavoritesState; selected: TeacherFavorites }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={pk.rail}
    >
      {f.teachers.map((t) => {
        const selected = t.userId === current.userId;
        return (
          <PressableScale
            key={t.fullName}
            haptics={false}
            onPress={() => {
              if (selected) return;
              haptic.select();
              f.select(t.fullName);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${t.fullName}'s favorites`}
            style={pk.chip}
          >
            <View style={[pk.ring, selected && pk.ringOn]}>
              <GardenAvatar name={t.fullName} uri={t.photoUrl} size={56} />
            </View>
            <Text
              style={[pk.name, selected && pk.nameOn]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {firstNameOf(t.fullName)}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const pk = StyleSheet.create({
  rail: { gap: 6, paddingHorizontal: GUTTER - 4, paddingVertical: 4 },
  chip: { width: 80, minHeight: MIN_TAP, alignItems: "center", gap: 6, paddingVertical: 4 },
  ring: { padding: 3, borderRadius: 40, borderWidth: 2.5, borderColor: "transparent" },
  ringOn: { borderColor: Garden.sage },
  name: { fontFamily: GardenFonts.bodySemi, fontSize: 13.5, color: Garden.muted },
  nameOn: { fontFamily: GardenFonts.bodyHeavy, color: Garden.ink },
});

// ─────────────────────────────────────────────────────────────────────────────
// Selected teacher's favorites
// ─────────────────────────────────────────────────────────────────────────────
export function FavoritesBoard({ f, t }: { f: TeacherFavoritesState; t: TeacherFavorites }) {
  const reduce = useReducedMotion();
  const cats = visibleFavoriteCategories(t);
  const noThanks = cleanFavorites(t.favorites.noThanks);
  const enter = (i: number) => (reduce ? undefined : gardenEnter(i, { max: 8 }));
  const editable = f.canEdit(t);
  const own = f.isOwn(t);
  const blanks = editable && own ? blankQuestionCount(t) : 0;

  return (
    // Re-keyed on the teacher so cards re-enter calmly when switching.
    <View key={t.fullName} style={{ paddingHorizontal: GUTTER, gap: 12 }}>
      <Animated.View entering={enter(0)} style={bd.header}>
        <View style={bd.headerTop}>
          <GardenAvatar name={t.fullName} uri={t.photoUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Display size={26} numberOfLines={2}>
              {t.fullName}
            </Display>
            <HandNote size={17}>
              {own ? "a few of your favorite things" : `a few of ${firstNameOf(t.fullName)}’s favorite things`}
            </HandNote>
          </View>
        </View>
        {editable ? (
          <GardenButton
            label={own ? "Edit my favorites" : `Edit ${firstNameOf(t.fullName)}’s favorites`}
            tone="outline"
            size="sm"
            icon="create-outline"
            onPress={() => f.openEditor(t)}
            style={{ alignSelf: "flex-start" }}
          />
        ) : null}
      </Animated.View>

      {blanks > 0 ? (
        <PressableScale
          onPress={() => f.openEditor(t)}
          accessibilityLabel={`${blanks} questions still blank. Add answers.`}
        >
          <GardenHintBox icon="sparkles-outline" tone="sage">
            {blanks === 1 ? "1 question is" : `${blanks} questions are`} still blank. Tap to add answers so
            families know what you love.
          </GardenHintBox>
        </PressableScale>
      ) : null}

      {cats.map((c, idx) => (
        <Animated.View key={c.key} entering={enter(idx + 1)}>
          <FavoriteCard category={c} />
        </Animated.View>
      ))}

      {noThanks.length > 0 ? (
        <Animated.View
          entering={enter(cats.length + 1)}
          style={[bd.card, bd.noThanks]}
          accessible
          accessibilityLabel={`Thanks, but no thanks: ${noThanks.join(", ")}`}
        >
          <CardTitle emoji="🙅" label="Thanks, but no thanks!" tint="coral" onTint />
          <Text style={bd.noThanksBody} maxFontSizeMultiplier={1.4}>
            I have enough of:
          </Text>
          <Chips items={noThanks} tint="coral" onWhite />
        </Animated.View>
      ) : null}

      {t.wish ? (
        <Animated.View entering={enter(cats.length + 2)} style={{ paddingHorizontal: 4, marginTop: 10 }}>
          <StickyNote tilt={1.2}>
            <HandNote size={18} color="#7a5a00">
              would make my day →
            </HandNote>
            <Text style={bd.wish} maxFontSizeMultiplier={1.4}>
              “{t.wish}”
            </Text>
          </StickyNote>
        </Animated.View>
      ) : null}
    </View>
  );
}

function FavoriteCard({ category: c }: { category: VisibleCategory }) {
  const multi = c.rows.some((r) => r.label);
  return (
    <View
      style={bd.card}
      accessible
      accessibilityLabel={`${c.label}: ${c.rows
        .map((r) => (r.label ? `${r.label}, ${r.items.join(", ")}` : r.items.join(", ")))
        .join(". ")}`}
    >
      <CardTitle emoji={c.emoji} label={c.label} tint={c.tint} />
      {multi ? (
        <View style={{ gap: 10, marginTop: 2 }}>
          {c.rows.map((r) => (
            <View key={r.key}>
              {r.label ? (
                <Text style={bd.subLabel} maxFontSizeMultiplier={1.3}>
                  {r.label}
                </Text>
              ) : null}
              <Chips items={r.items} tint={c.tint} />
            </View>
          ))}
        </View>
      ) : (
        <Chips items={c.rows[0].items} tint={c.tint} />
      )}
    </View>
  );
}

export function CardTitle({
  emoji,
  label,
  tint,
  onTint,
}: {
  emoji: string;
  label: string;
  tint: GardenTint;
  /** Card is already tinted, so the bubble goes white. */
  onTint?: boolean;
}) {
  return (
    <View style={bd.titleRow}>
      <View style={[bd.emojiBubble, { backgroundColor: onTint ? Garden.white : GardenTints[tint].bg }]}>
        <Text style={{ fontSize: 18 }} maxFontSizeMultiplier={1.2}>
          {emoji}
        </Text>
      </View>
      <Text style={bd.title} maxFontSizeMultiplier={1.35}>
        {label}
      </Text>
    </View>
  );
}

export function Chips({ items, tint, onWhite }: { items: string[]; tint: GardenTint; onWhite?: boolean }) {
  const c = GardenTints[tint];
  return (
    <View style={bd.chips}>
      {items.map((item) => (
        <View key={item} style={[bd.chip, { backgroundColor: onWhite ? Garden.white : c.bg }]}>
          <Text style={[bd.chipText, { color: c.fg }]} maxFontSizeMultiplier={1.4}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const bd = StyleSheet.create({
  header: {
    ...gardenCard,
    gap: 12,
    padding: 16,
    marginBottom: 4,
  },
  headerTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  card: { ...gardenCard, padding: 16, gap: 10 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  emojiBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: GardenFonts.bodyHeavy, fontSize: 16, color: Garden.ink, flex: 1 },
  subLabel: {
    fontFamily: GardenFonts.bodyBold,
    fontSize: 12.5,
    color: Garden.muted,
    marginBottom: 6,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skelCard: { ...gardenCard, padding: 16, gap: 12 },
  chip: {
    borderRadius: GardenRadii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: "100%",
  },
  chipText: { fontFamily: GardenFonts.bodyBold, fontSize: 14, lineHeight: 19 },
  noThanks: {
    backgroundColor: GardenTints.coral.bg,
    borderColor: "transparent",
  },
  noThanksBody: { fontFamily: GardenFonts.body, fontSize: 13.5, color: Garden.soft, marginTop: -2 },
  wish: {
    fontFamily: GardenFonts.bodySemi,
    fontSize: 15.5,
    lineHeight: 22,
    color: Garden.ink,
    marginTop: 4,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// Loading placeholder (matches the picker rail + header + two cards)
// ─────────────────────────────────────────────────────────────────────────────
export function FavoritesSkeleton() {
  return (
    <View accessibilityLabel="Loading teacher favorites" accessible>
      <View style={[pk.rail, { flexDirection: "row" }]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={pk.chip}>
            <GardenSkeleton width={62} height={62} radius={31} />
            <GardenSkeleton width={44} height={12} />
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: GUTTER, gap: 12, marginTop: 4 }}>
        <View style={[bd.skelCard, { flexDirection: "row", alignItems: "center" }]}>
          <GardenSkeleton width={64} height={64} radius={32} />
          <View style={{ flex: 1, gap: 8 }}>
            <GardenSkeleton width="70%" height={22} />
            <GardenSkeleton width="50%" height={14} />
          </View>
        </View>
        {[0, 1].map((i) => (
          <View key={i} style={bd.skelCard}>
            <GardenSkeleton width="45%" height={18} />
            <GardenSkeleton width="65%" height={32} radius={16} />
          </View>
        ))}
      </View>
    </View>
  );
}
