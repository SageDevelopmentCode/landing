// Data hook for the Teacher Favorites screen (parent + staff). The answers come
// from the shared store (teacherFavoritesStore.ts); this tracks the selected
// teacher, refreshes on focus, marks the Home "New!" badge as seen and, in the
// staff app, says who can edit (your own entry; a super admin, anyone's).
import { useAuth } from "@/contexts/AuthContext";
import { useStaffRole } from "@/features/staff-shared/useStaffRole";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { findTeacherFavorites, markTeacherFavoritesSeen, type TeacherFavorites } from "./teacherFavorites";
import { useTeacherFavoritesData } from "./teacherFavoritesStore";

export type TeacherFavoritesMode = "parent" | "staff";

export function useTeacherFavorites(mode: TeacherFavoritesMode) {
  const { teacher } = useLocalSearchParams<{ teacher?: string }>();
  const { isReadOnlyPreview } = useAuth();
  const { userId, isSuperAdmin } = useStaffRole();
  const router = useRouter();
  const data = useTeacherFavoritesData();
  const { teachers, reload } = data;

  const [selectedName, setSelectedName] = useState<string | null>(teacher ?? null);

  // Deep link (?teacher=Full Name) can change while the screen stays mounted.
  useEffect(() => {
    if (teacher) setSelectedName(teacher);
  }, [teacher]);

  // Pick up edits made elsewhere (another teacher, the web) when coming back.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    if (!isReadOnlyPreview) void markTeacherFavoritesSeen();
  }, [isReadOnlyPreview]);

  // Staff without a deep link land on their own entry first.
  const own = mode === "staff" ? teachers.find((t) => t.userId === userId) : undefined;
  const selected: TeacherFavorites | undefined =
    findTeacherFavorites(teachers, selectedName) ?? own ?? teachers[0];

  const canEdit = useCallback(
    (t: TeacherFavorites) => mode === "staff" && !!userId && (t.userId === userId || isSuperAdmin),
    [mode, userId, isSuperAdmin],
  );

  const openEditor = useCallback(
    (t: TeacherFavorites) => {
      router.push({ pathname: "/(staff)/teacher-favorites/edit", params: { userId: t.userId } } as never);
    },
    [router],
  );

  return {
    ...data,
    selected,
    isOwn: (t: TeacherFavorites) => !!userId && t.userId === userId,
    select: setSelectedName,
    canEdit,
    openEditor,
  };
}

export type TeacherFavoritesState = ReturnType<typeof useTeacherFavorites>;
