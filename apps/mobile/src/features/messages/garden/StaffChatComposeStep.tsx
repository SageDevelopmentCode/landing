// "New Message" → Staff: pick one colleague to chat, or several to make a group.
// Logic in useStaffChatCompose(); this file only renders and gives feedback.
import {
  Display,
  Garden,
  GardenButton,
  GardenEmpty,
  GardenErrorCard,
  GardenField,
  GardenFonts,
  GardenIconButton,
  GardenSkeleton,
  HandNote,
  haptic,
  useToast,
} from "@/components/garden";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { FlatList, KeyboardAvoidingView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MAX_GROUP_NAME } from "../staffChatApi";
import { useStaffChatCompose } from "../useStaffChatCompose";
import { StaffPersonRow } from "./StaffPersonRow";

const GUTTER = 18;

export function StaffChatComposeStep({ audienceToggle }: { audienceToggle: ReactNode }) {
  const c = useStaffChatCompose();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const startRef = useRef<(() => Promise<void>) | null>(null);

  const start = useCallback(async () => {
    haptic.press();
    const r = await c.start();
    if (r.canceled) return;
    if (r.ok) {
      haptic.success();
      if (c.isGroup) toast.show({ tone: "success", title: `${c.groupName.trim()} created`, duration: 2200 });
      return;
    }
    toast.show({
      tone: "error",
      title: c.isGroup ? "Couldn't create the group" : "Couldn't open the chat",
      message: "Check your connection and try again.",
      action: { label: "Retry", onPress: () => void startRef.current?.() },
    });
  }, [c, toast]);
  useEffect(() => {
    startRef.current = start;
  }, [start]);

  return (
    <SafeAreaView style={st.safe} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={st.hero}>
          <View style={{ flex: 1 }}>
            <Display size={28} numberOfLines={1}>
              New Message
            </Display>
            <HandNote size={17}>{c.isGroup ? `a group of ${c.selected.length + 1}` : "pick one, or a few for a group"}</HandNote>
          </View>
          <GardenIconButton icon="close" label="Close" onPress={() => c.router.back()} />
        </View>

        {audienceToggle}

        <View style={{ paddingHorizontal: GUTTER, gap: 8, marginBottom: 10 }}>
          <View style={st.privacy}>
            <Ionicons name="lock-closed" size={13} color={Garden.sageDeep} />
            <Text style={st.privacyText}>Only the staff you pick can see these chats. Parents never can.</Text>
          </View>
          <GardenField
            icon="search-outline"
            value={c.search}
            onChangeText={c.setSearch}
            placeholder="Search staff"
            clearable
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search staff"
          />
        </View>

        {c.loading ? (
          <View style={{ flex: 1, paddingHorizontal: GUTTER, gap: 8 }}>
            {[0, 1, 2, 3].map((i) => (
              <GardenSkeleton key={i} width="100%" height={66} radius={22} />
            ))}
          </View>
        ) : c.loadError ? (
          <View style={{ flex: 1, padding: GUTTER }}>
            <GardenErrorCard title="We couldn't load the staff list" onRetry={() => void c.load()} />
          </View>
        ) : (
          <FlatList
            data={c.filtered}
            keyExtractor={(p) => p.id}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 20, gap: 8 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => (
              <StaffPersonRow person={item} selected={c.selectedIds.includes(item.id)} onToggle={() => c.toggle(item.id)} />
            )}
            ListEmptyComponent={
              <GardenEmpty emoji="🔍" title={c.search.trim() ? "No staff found" : "No other staff yet"} tint="sky" />
            }
          />
        )}

        <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {c.isGroup ? (
            <Animated.View entering={FadeIn.duration(160)}>
              <GardenField
                icon="people-outline"
                value={c.groupName}
                onChangeText={c.setGroupName}
                placeholder="Name this group"
                maxLength={MAX_GROUP_NAME}
                returnKeyType="done"
                accessibilityLabel="Group name"
              />
            </Animated.View>
          ) : null}
          <GardenButton
            label={c.isGroup ? "Create group" : "Start chat"}
            tone="coral"
            icon={c.isGroup ? "people" : "chatbubble-ellipses"}
            loading={c.starting}
            loadingLabel={c.isGroup ? "Creating…" : "Opening…"}
            disabled={!c.canStart}
            onPress={() => void start()}
            accessibilityHint={
              c.selected.length === 0 ? "Pick at least one person first" : c.isGroup && !c.groupName.trim() ? "Name the group first" : undefined
            }
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Garden.cream },
  hero: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: GUTTER, paddingTop: 10, paddingBottom: 12 },
  privacy: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 },
  privacyText: { flex: 1, fontFamily: GardenFonts.bodySemi, fontSize: 13, color: Garden.soft },
  bar: {
    gap: 10,
    paddingHorizontal: GUTTER,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Garden.line,
    backgroundColor: Garden.cream,
  },
});
