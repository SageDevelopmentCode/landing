// Staff "Edit favorites" screen. Every question from the favorites form shows,
// in the same order, emoji and tint as the gift guide, so a teacher can change
// answers and fill in the ones they left blank. Draft + save live in
// useTeacherFavoritesEditor(); this file only renders and reacts to results.
import {
  Display,
  Garden,
  GardenButton,
  GardenEmpty,
  GardenErrorCard,
  GardenField,
  GardenFonts,
  GardenHintBox,
  GardenIconButton,
  GardenRadii,
  GardenSkeleton,
  GardenSpace,
  GardenTints,
  HandNote,
  gardenCard,
  haptic,
  useDiscardGuard,
  useToast,
  type GardenTint,
} from "@/components/garden";
import { floatingTabBarStyle } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ADD_PLACEHOLDERS,
  FAVORITE_CATEGORIES,
  FAVORITE_LIMITS,
  firstNameOf,
  type FavoriteListKey,
} from "../teacherFavorites";
import { useTeacherFavoritesEditor, type TeacherFavoritesEditorState } from "../useTeacherFavoritesEditor";
import { CardTitle } from "./TeacherFavoritesParts";

const GUTTER = GardenSpace.gutter;
const BACK_HREF = "/(staff)/teacher-favorites";

/** Same names the add fields use, so a blocked save points at the right list. */
function listLabel(key: FavoriteListKey): string {
  if (key === "noThanks") return "Thanks, but no thanks";
  for (const c of FAVORITE_CATEGORIES) {
    const row = c.rows.find((r) => r.key === key);
    if (row) return row.label ?? c.label;
  }
  return "This list";
}

export function TeacherFavoritesEditor({ userId }: { userId: string | undefined }) {
  const e = useTeacherFavoritesEditor(userId);
  const toast = useToast();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [retrying, setRetrying] = useState(false);

  const first = e.teacher ? firstNameOf(e.teacher.fullName) : "";
  const title = !e.teacher || e.isOwn ? "Edit favorites" : `${first}’s favorites`;

  const guard = useDiscardGuard(e.dirty, {
    message: "Your changes to these favorites will be lost.",
    fallbackHref: BACK_HREF,
  });

  // Full-screen form: hide the floating tab bar while editing.
  useFocusEffect(
    useCallback(() => {
      navigation.getParent()?.setOptions({ tabBarStyle: { display: "none" } });
      return () => navigation.getParent()?.setOptions({ tabBarStyle: floatingTabBarStyle });
    }, [navigation]),
  );

  const handleSave = useCallback(async () => {
    const r = await e.save();
    if (r.ok) {
      haptic.success();
      toast.show({ tone: "success", title: e.isOwn ? "Favorites saved" : `${first}’s favorites saved` });
      guard.leave(() => (router.canGoBack() ? router.back() : router.replace(BACK_HREF as never)));
      return;
    }
    if (r.reason === "full") {
      const only = r.keys.length === 1 ? r.keys[0] : undefined;
      const label = only ? listLabel(only) : null;
      toast.show({
        tone: "info",
        title: label ? `${label} is full` : "A few lists are full",
        message: `Up to ${FAVORITE_LIMITS.items} answers per question. Remove one to add what you typed.`,
      });
      return;
    }
    haptic.error();
    toast.show({
      tone: "error",
      title: "Favorites didn't save",
      message: "Check your connection and try again.",
      action: { label: "Retry", onPress: () => void saveRef.current?.() },
    });
  }, [e, toast, first, guard, router]);

  // Retry calls the latest save (React Compiler: refs are set in effects).
  const saveRef = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    saveRef.current = handleSave;
  }, [handleSave]);

  const ready = !e.loading && !e.error && !!e.draft && e.canEdit;

  return (
    <SafeAreaView style={st.safe} edges={["top", "left", "right"]}>
      <View style={st.nav}>
        <GardenIconButton icon="close" label="Close editor" onPress={guard.back} disabled={e.saving} />
        <Display size={24} style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Display>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 24, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {e.loading ? (
            <EditorSkeleton />
          ) : e.error ? (
            <GardenErrorCard
              title="We couldn't load these favorites"
              body="Check your connection and try again."
              retrying={retrying}
              onRetry={async () => {
                setRetrying(true);
                await e.reload();
                setRetrying(false);
              }}
            />
          ) : !ready ? (
            <GardenEmpty
              emoji="🔒"
              title="You can't edit these favorites"
              body="Teachers can edit their own favorites. Ask a super admin for help with someone else's."
            />
          ) : (
            <EditorBody e={e} />
          )}
        </ScrollView>

        {ready ? (
          <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <GardenButton
              label={e.dirty ? "Save" : "No changes yet"}
              loading={e.saving}
              loadingLabel="Saving…"
              tone="sage"
              icon="checkmark"
              fullWidth
              disabled={!e.dirty}
              onPress={() => void handleSave()}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function EditorBody({ e }: { e: TeacherFavoritesEditorState }) {
  const toast = useToast();
  const draft = e.draft!;

  const add = (key: FavoriteListKey, label: string, text?: string) => {
    const r = e.addItem(key, text);
    if (r === "added") haptic.select();
    else if (r === "duplicate") toast.show({ tone: "info", title: "Already on the list", duration: 1800 });
    else if (r === "full")
      toast.show({
        tone: "info",
        title: `${label} is full`,
        message: `Up to ${FAVORITE_LIMITS.items} answers per question.`,
      });
  };

  const listProps = (key: FavoriteListKey, label: string, tint: GardenTint) => ({
    items: draft.lists[key],
    text: e.pending[key] ?? "",
    placeholder: ADD_PLACEHOLDERS[key],
    tint,
    label,
    onText: (t: string) => e.setPending(key, t),
    onAdd: (text?: string) => add(key, label, text),
    onRemove: (item: string) => {
      haptic.tap();
      e.removeItem(key, item);
    },
  });

  return (
    <>
      <HandNote size={17} style={{ marginTop: -6, marginBottom: 4 }}>
        families see these when picking a gift 🎁
      </HandNote>

      {FAVORITE_CATEGORIES.map((c) => {
        const multi = c.rows.length > 1;
        return (
          <View key={c.key} style={st.card}>
            <CardTitle emoji={c.emoji} label={c.label} tint={c.tint} />
            {c.rows.map((r) => (
              <ListEditor
                key={r.key}
                subLabel={multi ? r.label : undefined}
                {...listProps(r.key, r.label ?? c.label, c.tint)}
              />
            ))}
          </View>
        );
      })}

      <View style={[st.card, st.noThanks]}>
        <CardTitle emoji="🙅" label="Thanks, but no thanks!" tint="coral" onTint />
        <Text style={st.helper} maxFontSizeMultiplier={1.4}>
          I have enough of:
        </Text>
        <ListEditor {...listProps("noThanks", "Thanks, but no thanks", "coral")} onWhite optional />
      </View>

      <View style={st.card}>
        <CardTitle emoji="💛" label="Would make my day" tint="butter" />
        <Text style={st.helper} maxFontSizeMultiplier={1.4}>
          Anything you've been wanting lately, or something that would make your day?
        </Text>
        <GardenField
          boxed
          multiline
          value={draft.wish}
          onChangeText={e.setWish}
          placeholder="A kind note, a favorite snack…"
          maxLength={FAVORITE_LIMITS.wishLength}
          accessibilityLabel="Would make my day"
          containerStyle={{ minHeight: 96, alignItems: "flex-start" }}
        />
        {!draft.wish.trim() ? <BlankHint /> : null}
      </View>
    </>
  );
}

function ListEditor({
  subLabel,
  items,
  text,
  placeholder,
  tint,
  label,
  onWhite,
  optional,
  onText,
  onAdd,
  onRemove,
}: {
  subLabel?: string;
  items: string[];
  text: string;
  placeholder: string;
  tint: GardenTint;
  label: string;
  onWhite?: boolean;
  /** "No thanks" is fine to leave empty, so it gets no blank hint. */
  optional?: boolean;
  onText: (t: string) => void;
  /** `text` is the field's own value when it comes from the keyboard's Return. */
  onAdd: (text?: string) => void;
  onRemove: (item: string) => void;
}) {
  const c = GardenTints[tint];
  return (
    <View style={{ gap: 8 }}>
      {subLabel ? (
        <Text style={st.subLabel} maxFontSizeMultiplier={1.3}>
          {subLabel}
        </Text>
      ) : null}
      {items.length > 0 ? (
        <View style={st.chips}>
          {items.map((item) => (
            <View key={item} style={[st.chip, { backgroundColor: onWhite ? Garden.white : c.bg }]}>
              <Text style={[st.chipText, { color: c.fg }]} maxFontSizeMultiplier={1.4}>
                {item}
              </Text>
              <Pressable
                onPress={() => onRemove(item)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item}`}
                style={({ pressed }) => [st.remove, pressed && { opacity: 0.5 }]}
              >
                <Ionicons name="close" size={15} color={c.fg} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : optional ? null : (
        <BlankHint />
      )}
      <GardenField
        value={text}
        onChangeText={onText}
        placeholder={placeholder}
        maxLength={FAVORITE_LIMITS.itemLength}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={(ev) => onAdd(ev.nativeEvent.text)}
        accessibilityLabel={`Add to ${label}`}
        containerStyle={onWhite ? { backgroundColor: Garden.white } : undefined}
        right={
          text.trim() ? (
            <GardenIconButton icon="add" label={`Add to ${label}`} tone="sage" size={34} iconSize={18} onPress={() => onAdd()} />
          ) : null
        }
      />
    </View>
  );
}

function BlankHint() {
  return (
    <GardenHintBox icon="sparkles-outline">
      Not answered yet. Families won't see this until you add something.
    </GardenHintBox>
  );
}

function EditorSkeleton() {
  return (
    <View style={{ gap: 12 }} accessible accessibilityLabel="Loading favorites">
      {[0, 1, 2].map((i) => (
        <View key={i} style={[st.card, { gap: 12 }]}>
          <GardenSkeleton width="45%" height={18} />
          <GardenSkeleton width="70%" height={32} radius={16} />
          <GardenSkeleton width="100%" height={46} radius={23} />
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Garden.cream },
  nav: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: GUTTER, paddingVertical: 10 },
  footer: {
    paddingHorizontal: GUTTER,
    paddingTop: 10,
    backgroundColor: Garden.cream,
    borderTopWidth: 1,
    borderTopColor: Garden.line,
  },
  card: { ...gardenCard, padding: 16, gap: 12 },
  noThanks: { backgroundColor: GardenTints.coral.bg, borderColor: "transparent" },
  helper: { fontFamily: GardenFonts.body, fontSize: 13.5, lineHeight: 19, color: Garden.soft, marginTop: -4 },
  subLabel: { fontFamily: GardenFonts.bodyBold, fontSize: 12.5, color: Garden.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: GardenRadii.pill,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    maxWidth: "100%",
  },
  chipText: { fontFamily: GardenFonts.bodyBold, fontSize: 14, lineHeight: 19, flexShrink: 1 },
  remove: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
