// Teacher Favorites screen body, shared by the parent route
// ((tabs)/teacher-favorites.tsx) and the staff route ((staff)/teacher-favorites.tsx).
// In the staff app it also offers Edit (see useTeacherFavorites().canEdit).
import { Garden, GardenEmpty, GardenErrorCard, GardenScreenHero, GardenSpace, HandNote } from "@/components/garden";
import { BottomTabInset } from "@/constants/theme";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTeacherFavorites, type TeacherFavoritesMode } from "../useTeacherFavorites";
import { FavoritesBoard, FavoritesSkeleton, TeacherPicker } from "./TeacherFavoritesParts";

export function TeacherFavoritesScreen({
  fallbackHref,
  mode,
}: {
  fallbackHref: string;
  mode: TeacherFavoritesMode;
}) {
  const f = useTeacherFavorites(mode);
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    await f.reload();
    setRetrying(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Garden.cream }} edges={["top"]}>
      <GardenScreenHero title="Teacher Favorites" fallbackHref={fallbackHref} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: BottomTabInset + 32 }}
      >
        <HandNote
          size={17}
          style={{ paddingHorizontal: GardenSpace.gutter, marginTop: -4, marginBottom: 12 }}
        >
          a little gift guide 🎁
        </HandNote>
        {f.loading ? (
          <FavoritesSkeleton />
        ) : f.error ? (
          <View style={{ paddingHorizontal: GardenSpace.gutter }}>
            <GardenErrorCard
              title="We couldn't load Teacher Favorites"
              body="Check your connection and try again."
              onRetry={() => void retry()}
              retrying={retrying}
            />
          </View>
        ) : f.selected ? (
          <>
            <TeacherPicker f={f} selected={f.selected} />
            <FavoritesBoard f={f} t={f.selected} />
          </>
        ) : (
          <View style={{ paddingHorizontal: GardenSpace.gutter }}>
            <GardenEmpty emoji="🎁" title="No teacher favorites yet" />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
