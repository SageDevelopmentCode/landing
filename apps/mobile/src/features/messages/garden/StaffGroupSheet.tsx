// Staff group details: who is in it, and (for people who can manage it) rename,
// add and remove. Anyone can leave. Writes live in useStaffChatDetails().
import {
  Display,
  Garden,
  GardenButton,
  GardenErrorCard,
  GardenField,
  GardenFonts,
  GardenIconButton,
  GardenSkeleton,
  gardenSheetChrome,
  haptic,
  useToast,
} from "@/components/garden";
import {
  BottomSheetFooter,
  type BottomSheetFooterProps,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { forwardRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Result } from "../messagingApi";
import { MAX_GROUP_NAME, fetchStaffDirectory, type StaffChatMember, type StaffPerson } from "../staffChatApi";
import type { StaffChatDetailsState } from "../useStaffChatDetails";
import { StaffOnlyTag } from "./InboxBits";
import { StaffPersonRow } from "./StaffPersonRow";

type Mode = "members" | "rename" | "add";

export const StaffGroupSheet = forwardRef<
  BottomSheetModal,
  { chat: StaffChatDetailsState; myId: string | null; onLeft: () => void }
>(function StaffGroupSheet({ chat, myId, onLeft }, ref) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("members");
  const [name, setName] = useState("");
  const [directory, setDirectory] = useState<StaffPerson[] | null>(null);
  const [directoryError, setDirectoryError] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  const d = chat.details;
  const dismiss = () => (ref as React.RefObject<BottomSheetModal | null>)?.current?.dismiss();

  /** Runs a write with loading → success / error-with-Retry toasts. */
  const save = async (
    write: () => Promise<Result & { canceled?: boolean }>,
    text: { loading: string; done: string; failed: string },
    onDone?: () => void,
  ): Promise<void> => {
    const id = toast.show({ tone: "loading", title: text.loading });
    const r = await write();
    if (r.canceled) return toast.dismiss(id);
    if (r.ok) {
      haptic.success();
      toast.update(id, { tone: "success", title: text.done, duration: 2200 });
      onDone?.();
    } else {
      haptic.error();
      toast.update(id, {
        tone: "error",
        title: text.failed,
        message: "Check your connection and try again.",
        duration: 6000,
        action: { label: "Retry", onPress: () => void save(write, text, onDone) },
      });
    }
  };

  const loadDirectory = async () => {
    setDirectory(null);
    setDirectoryError(false);
    const r = await fetchStaffDirectory();
    if (r.ok) setDirectory(r.people);
    else setDirectoryError(true);
  };

  const confirmRemove = (m: StaffChatMember) =>
    Alert.alert(`Remove ${m.name}?`, "They'll lose access to this group and its messages.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void save(() => chat.remove(m.id), {
            loading: `Removing ${m.name}…`,
            done: `${m.name} removed`,
            failed: `Couldn't remove ${m.name}`,
          }),
      },
    ]);

  const confirmLeave = () =>
    Alert.alert("Leave this group?", "You'll lose access to its messages. Someone in the group would need to add you back.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () =>
          void save(chat.leave, { loading: "Leaving…", done: "You left the group", failed: "Couldn't leave the group" }, () => {
            dismiss();
            onLeft();
          }),
      },
    ]);

  const addable = (directory ?? []).filter((p) => !d?.members.some((m) => m.id === p.id));

  // Pinned, so "Add" stays in reach however long the staff list is.
  const addFooter = (props: BottomSheetFooterProps) => (
    <BottomSheetFooter {...props}>
      <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <GardenButton label="Cancel" tone="outline" onPress={() => setMode("members")} style={{ flex: 1 }} fullWidth />
        <GardenButton
          label={picked.length > 1 ? `Add ${picked.length} people` : "Add"}
          tone="coral"
          loading={chat.saving}
          loadingLabel="Adding…"
          disabled={picked.length === 0}
          onPress={() => {
            const names = addable.filter((p) => picked.includes(p.id)).map((p) => p.name);
            const who = names.length === 1 ? names[0] : `${names.length} people`;
            void save(
              () => chat.add(picked),
              { loading: "Adding…", done: `${who} added`, failed: `Couldn't add ${who}` },
              () => {
                setPicked([]);
                setMode("members");
              },
            );
          }}
          style={{ flex: 1.4 }}
          fullWidth
        />
      </View>
    </BottomSheetFooter>
  );

  return (
    <BottomSheetModal
      ref={ref}
      {...gardenSheetChrome}
      // Otherwise VoiceOver reads the sheet as one control and can't reach its buttons.
      accessible={false}
      snapPoints={["65%", "90%"]}
      enableDynamicSizing={false}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      footerComponent={d && mode === "add" ? addFooter : undefined}
      onDismiss={() => {
        setMode("members");
        setPicked([]);
      }}
    >
      <BottomSheetScrollView
        contentContainerStyle={[st.body, { paddingBottom: Math.max(insets.bottom, 16) + (mode === "add" ? 84 : 12) }]}
        keyboardShouldPersistTaps="handled"
      >
        {!d ? (
          chat.loadError ? (
            <GardenErrorCard title="We couldn't load this group" onRetry={() => void chat.reload()} />
          ) : chat.noAccess ? (
            <Text style={st.note}>You&apos;re no longer in this group.</Text>
          ) : (
            <GardenSkeleton width="100%" height={66} radius={22} />
          )
        ) : mode === "rename" ? (
          <>
            <Display size={26}>Rename group</Display>
            <GardenField
              InputComponent={BottomSheetTextInput as never}
              icon="people-outline"
              value={name}
              onChangeText={setName}
              maxLength={MAX_GROUP_NAME}
              autoFocus
              accessibilityLabel="Group name"
            />
            <View style={st.actions}>
              <GardenButton label="Cancel" tone="outline" onPress={() => setMode("members")} style={{ flex: 1 }} fullWidth />
              <GardenButton
                label="Save"
                tone="coral"
                loading={chat.saving}
                loadingLabel="Saving…"
                disabled={!name.trim() || name.trim() === d.name}
                onPress={() =>
                  void save(
                    () => chat.rename(name),
                    { loading: "Saving…", done: "Group renamed", failed: "Couldn't rename the group" },
                    () => setMode("members"),
                  )
                }
                style={{ flex: 1.4 }}
                fullWidth
              />
            </View>
          </>
        ) : mode === "add" ? (
          <>
            <Display size={26}>Add people</Display>
            <Text style={st.note}>They&apos;ll see messages from now on, not earlier ones.</Text>
            {directoryError ? (
              <GardenErrorCard title="We couldn't load the staff list" onRetry={() => void loadDirectory()} />
            ) : !directory ? (
              <GardenSkeleton width="100%" height={66} radius={22} />
            ) : addable.length === 0 ? (
              <Text style={st.note}>Everyone on staff is already here.</Text>
            ) : (
              addable.map((p) => (
                <StaffPersonRow
                  key={p.id}
                  person={p}
                  selected={picked.includes(p.id)}
                  onToggle={() => setPicked((x) => (x.includes(p.id) ? x.filter((i) => i !== p.id) : [...x, p.id]))}
                />
              ))
            )}
          </>
        ) : (
          <>
            <View style={st.titleRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Display size={26} numberOfLines={2}>
                  {d.name ?? "Staff group"}
                </Display>
                <StaffOnlyTag members={d.members.length} />
              </View>
              {d.canManage ? (
                <GardenIconButton
                  icon="pencil"
                  label="Rename group"
                  onPress={() => {
                    setName(d.name ?? "");
                    setMode("rename");
                  }}
                />
              ) : null}
            </View>
            {d.members.map((m) => (
              <StaffPersonRow
                key={m.id}
                person={m}
                note={[m.id === myId && "You", m.isOwner && "Group owner"].filter(Boolean).join(" · ")}
                right={
                  d.canManage && m.id !== myId ? (
                    <GardenIconButton
                      icon="close"
                      tone="ghost"
                      label={`Remove ${m.name}`}
                      disabled={chat.saving}
                      onPress={() => confirmRemove(m)}
                    />
                  ) : undefined
                }
              />
            ))}
            {d.canManage ? (
              <GardenButton
                label="Add people"
                tone="sage"
                icon="person-add"
                onPress={() => {
                  setPicked([]);
                  setMode("add");
                  void loadDirectory();
                }}
                fullWidth
              />
            ) : null}
            <GardenButton label="Leave group" tone="outline" icon="exit-outline" disabled={chat.saving} onPress={confirmLeave} fullWidth />
          </>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const st = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 6, gap: 10 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 4 },
  note: { fontFamily: GardenFonts.bodySemi, fontSize: 14, color: Garden.soft, lineHeight: 20 },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Garden.line,
    backgroundColor: Garden.cream,
  },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
});
